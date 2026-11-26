from decimal import Decimal
from django.db import transaction
from django.utils import timezone
from django.core.exceptions import ValidationError

from ..models import (
    Stock, TechnicianStock, StockMovement, StockTransfer, StockAdjustment,
    PurchaseOrder, Warehouse, Product, Technician, AuditLog
)


@transaction.atomic
def receive_purchase_order(po: PurchaseOrder, user=None) -> PurchaseOrder:
    """
    Atomically receive all pending items in a PurchaseOrder into the target warehouse.
    Updates Stock and creates IN StockMovements.
    """
    locked_po = PurchaseOrder.objects.select_for_update().get(pk=po.pk)
    if locked_po.status in ["RECEIVED", "CANCELLED"]:
        raise ValidationError(f"Purchase Order is already {locked_po.status}.")

    for line in locked_po.lines.select_related("product").all():
        pending_qty = Decimal(line.quantity) - Decimal(line.received_qty)
        if pending_qty <= 0:
            continue

        stock, _ = Stock.objects.select_for_update().get_or_create(
            warehouse=locked_po.warehouse,
            product=line.product,
            defaults={"quantity": Decimal(0), "reserved_quantity": Decimal(0)}
        )
        stock.quantity += pending_qty
        stock.save()

        line.received_qty = line.quantity
        line.save()

        StockMovement.objects.create(
            product=line.product,
            warehouse=locked_po.warehouse,
            movement_type="IN",
            quantity=pending_qty,
            reference_type="PurchaseOrder",
            reference_id=str(locked_po.po_number or locked_po.id),
            notes=f"Received from PO {locked_po.po_number}",
            performed_by=user
        )

    locked_po.status = "RECEIVED"
    locked_po.save(update_fields=["status", "updated_at"])
    return locked_po


@transaction.atomic
def reserve_stock(warehouse: Warehouse, product: Product, quantity: Decimal, reference_type: str = "", reference_id: str = "", user=None) -> Stock:
    """Atomically reserve available stock in a warehouse."""
    quantity = Decimal(quantity)
    if quantity <= 0:
        raise ValidationError("Quantity to reserve must be positive.")

    stock = Stock.objects.select_for_update().filter(warehouse=warehouse, product=product).first()
    if not stock or stock.available_quantity < quantity:
        avail = stock.available_quantity if stock else Decimal(0)
        raise ValidationError(f"Insufficient available stock for {product.product_code}. Available: {avail}, Requested: {quantity}")

    stock.reserved_quantity += quantity
    stock.save()

    StockMovement.objects.create(
        product=product,
        warehouse=warehouse,
        movement_type="RESERVE",
        quantity=quantity,
        reference_type=reference_type,
        reference_id=reference_id,
        performed_by=user
    )
    return stock


@transaction.atomic
def release_stock_reservation(warehouse: Warehouse, product: Product, quantity: Decimal, reference_type: str = "", reference_id: str = "", user=None) -> Stock:
    """Atomically release previously reserved stock."""
    quantity = Decimal(quantity)
    stock = Stock.objects.select_for_update().filter(warehouse=warehouse, product=product).first()
    if not stock:
        raise ValidationError("Stock record not found.")

    release_qty = min(quantity, stock.reserved_quantity)
    stock.reserved_quantity -= release_qty
    stock.save()

    StockMovement.objects.create(
        product=product,
        warehouse=warehouse,
        movement_type="RELEASE",
        quantity=release_qty,
        reference_type=reference_type,
        reference_id=reference_id,
        performed_by=user
    )
    return stock


@transaction.atomic
def transfer_stock(
    from_warehouse: Warehouse,
    product: Product,
    quantity: Decimal,
    to_warehouse: Warehouse = None,
    to_technician: Technician = None,
    user=None,
    notes: str = ""
) -> StockTransfer:
    """
    Atomically transfer stock from a warehouse either to another warehouse
    or to a Technician's allocated van stock.
    """
    quantity = Decimal(quantity)
    if quantity <= 0:
        raise ValidationError("Transfer quantity must be greater than zero.")
    if not to_warehouse and not to_technician:
        raise ValidationError("Destination warehouse or technician is required.")

    src_stock = Stock.objects.select_for_update().filter(warehouse=from_warehouse, product=product).first()
    if not src_stock or src_stock.available_quantity < quantity:
        avail = src_stock.available_quantity if src_stock else Decimal(0)
        raise ValidationError(f"Insufficient stock in {from_warehouse.name}. Available: {avail}, Requested: {quantity}")

    src_stock.quantity -= quantity
    src_stock.save()

    transfer = StockTransfer.objects.create(
        from_warehouse=from_warehouse,
        to_warehouse=to_warehouse,
        to_technician=to_technician,
        product=product,
        quantity=quantity,
        status="COMPLETED",
        transfer_date=timezone.now().date(),
        notes=notes,
        created_by=user
    )

    if to_warehouse:
        dest_stock, _ = Stock.objects.select_for_update().get_or_create(
            warehouse=to_warehouse,
            product=product,
            defaults={"quantity": Decimal(0), "reserved_quantity": Decimal(0)}
        )
        dest_stock.quantity += quantity
        dest_stock.save()

        StockMovement.objects.create(
            product=product, warehouse=from_warehouse, movement_type="TRANSFER",
            quantity=-quantity, reference_type="StockTransfer", reference_id=transfer.transfer_number,
            notes=f"Transferred to {to_warehouse.name}", performed_by=user
        )
        StockMovement.objects.create(
            product=product, warehouse=to_warehouse, movement_type="TRANSFER",
            quantity=quantity, reference_type="StockTransfer", reference_id=transfer.transfer_number,
            notes=f"Received from {from_warehouse.name}", performed_by=user
        )

    if to_technician:
        tech_stock, _ = TechnicianStock.objects.select_for_update().get_or_create(
            technician=to_technician,
            product=product,
            defaults={"quantity": Decimal(0)}
        )
        tech_stock.quantity += quantity
        tech_stock.save()

        StockMovement.objects.create(
            product=product, warehouse=from_warehouse, technician=to_technician,
            movement_type="TECH_ISSUE", quantity=quantity,
            reference_type="StockTransfer", reference_id=transfer.transfer_number,
            notes=f"Issued to technician {to_technician.name}", performed_by=user
        )

    return transfer


@transaction.atomic
def adjust_stock(warehouse: Warehouse, product: Product, adjustment_type: str, quantity: Decimal, reason: str, user=None) -> StockAdjustment:
    """Atomically adjust stock (ADD, SUBTRACT, or DAMAGED) with full audit trail."""
    quantity = Decimal(quantity)
    if quantity <= 0:
        raise ValidationError("Adjustment quantity must be positive.")

    stock, _ = Stock.objects.select_for_update().get_or_create(
        warehouse=warehouse,
        product=product,
        defaults={"quantity": Decimal(0), "reserved_quantity": Decimal(0)}
    )

    if adjustment_type == "ADD":
        stock.quantity += quantity
        mv_type = "ADJUSTMENT"
    else:
        if stock.available_quantity < quantity:
            raise ValidationError(f"Cannot deduct {quantity}; available stock is only {stock.available_quantity}.")
        stock.quantity -= quantity
        mv_type = "DAMAGED" if adjustment_type == "DAMAGED" else "ADJUSTMENT"

    stock.save()

    adj = StockAdjustment.objects.create(
        warehouse=warehouse,
        product=product,
        adjustment_type=adjustment_type,
        quantity=quantity,
        reason=reason,
        adjusted_by=user
    )

    StockMovement.objects.create(
        product=product,
        warehouse=warehouse,
        movement_type=mv_type,
        quantity=quantity if adjustment_type == "ADD" else -quantity,
        reference_type="StockAdjustment",
        reference_id=adj.adjustment_number,
        notes=reason,
        performed_by=user
    )

    return adj


@transaction.atomic
def consume_technician_stock(technician: Technician, product: Product, quantity: Decimal, service_call_ref: str = "", user=None) -> TechnicianStock:
    """
    Validate and deduct spare part / filter quantity from a technician's allocated stock
    during a service visit, creating a StockMovement audit entry.
    """
    quantity = Decimal(quantity)
    if quantity <= 0:
        raise ValidationError("Consumed quantity must be positive.")

    tech_stock = TechnicianStock.objects.select_for_update().filter(technician=technician, product=product).first()
    if not tech_stock or tech_stock.quantity < quantity:
        avail = tech_stock.quantity if tech_stock else Decimal(0)
        raise ValidationError(
            f"Insufficient technician stock for {product.product_code}. Available: {avail}, Required: {quantity}"
        )

    tech_stock.quantity -= quantity
    tech_stock.save()

    StockMovement.objects.create(
        product=product,
        technician=technician,
        movement_type="SERVICE_CONSUME",
        quantity=-quantity,
        reference_type="ServiceCall",
        reference_id=service_call_ref,
        notes=f"Consumed by {technician.name} on {service_call_ref}",
        performed_by=user
    )

    return tech_stock
