from decimal import Decimal
from django.db import transaction
from django.utils import timezone
from django.core.exceptions import ValidationError

from ..models import (
    Quotation, SalesOrder, SalesOrderLine, Invoice, Payment, AuditLog
)


@transaction.atomic
def convert_quotation_to_sales_order(quotation: Quotation, user=None) -> tuple[SalesOrder, bool]:
    """
    Idempotently convert a Quotation into a SalesOrder.
    Returns (sales_order, created_bool).
    Prevents duplicate orders when submitted multiple times concurrently.
    """
    locked_quot = Quotation.objects.select_for_update().get(pk=quotation.pk)

    if locked_quot.canceled or locked_quot.status == "Canceled":
        raise ValidationError("Cannot convert a canceled quotation to a Sales Order.")

    # Check if already converted
    existing_so = SalesOrder.objects.filter(quotation=locked_quot, is_active=True, canceled=False).first()
    if existing_so:
        return existing_so, False

    so = SalesOrder.objects.create(
        customer=locked_quot.customer,
        customer_site=locked_quot.customer_site,
        quotation=locked_quot,
        doc_date=timezone.now().date(),
        status="Open",
        executivename=locked_quot.executivename,
        installation_charges=locked_quot.installation_charges,
        transportation_charges=locked_quot.transportation_charges,
        overall_discount=locked_quot.overall_discount,
        subtotal=locked_quot.subtotal,
        total_tax=locked_quot.total_tax,
        overall_total=locked_quot.overall_total,
        grand_total=locked_quot.grand_total,
    )

    for q_line in locked_quot.items.all():
        SalesOrderLine.objects.create(
            doc_entry=so,
            line_num=q_line.line_num,
            item=q_line.item,
            uom=q_line.uom,
            quantity=q_line.quantity,
            open_qty=q_line.quantity,
            price=q_line.price,
            discount_percent=q_line.discount_percent,
            tax_code=q_line.tax_code,
            tax_percent=q_line.tax_percent,
            line_total=q_line.line_total,
            hsn_code=q_line.hsn_code,
            base_doc_entry=locked_quot.id,
            base_line=q_line.line_num,
        )

    locked_quot.status = "Closed"
    locked_quot.save(update_fields=["status", "updated_at"])

    AuditLog.objects.create(
        user=user,
        action="CREATE",
        model_name="SalesOrder",
        object_id=str(so.id),
        details={"source_quotation": locked_quot.quotation_num, "sales_order_num": so.sales_order_num}
    )

    return so, True


@transaction.atomic
def record_payment_allocation(
    invoice: Invoice,
    amount: Decimal,
    method: str = "Cash",
    payment_type: str = "INVOICE_PAYMENT",
    reference_number: str = None,
    notes: str = "",
    user=None
) -> Payment:
    """
    Atomically record a payment against an Invoice, prevent duplicates,
    and recalculate invoice paid_amount & payment_status.
    """
    amount = Decimal(amount)
    if amount <= 0:
        raise ValidationError("Payment amount must be greater than zero.")

    if reference_number and Payment.objects.filter(reference_number=reference_number).exists():
        raise ValidationError(f"Duplicate payment reference number: {reference_number}")

    locked_inv = Invoice.objects.select_for_update().get(pk=invoice.pk)
    if locked_inv.canceled or locked_inv.status == "Canceled":
        raise ValidationError("Cannot record payment for a canceled invoice.")

    payment = Payment.objects.create(
        invoice=locked_inv,
        customer=locked_inv.customer,
        amount=amount,
        method=method,
        payment_type=payment_type,
        reference_number=reference_number,
        notes=notes,
        status="SUCCESS",
    )

    if payment_type == "REFUND":
        locked_inv.paid_amount = max(Decimal(0), Decimal(locked_inv.paid_amount) - amount)
    else:
        locked_inv.paid_amount = Decimal(locked_inv.paid_amount) + amount

    if locked_inv.paid_amount <= 0:
        locked_inv.payment_status = "REFUNDED" if payment_type == "REFUND" else "UNPAID"
    elif locked_inv.paid_amount >= locked_inv.grand_total:
        locked_inv.payment_status = "PAID"
        locked_inv.status = "Closed"
    else:
        locked_inv.payment_status = "PARTIAL"

    locked_inv.save(update_fields=["paid_amount", "payment_status", "status", "updated_at"])

    AuditLog.objects.create(
        user=user,
        action="PAYMENT",
        model_name="Payment",
        object_id=str(payment.id),
        details={"invoice_num": locked_inv.invoice_num, "amount": str(amount), "type": payment_type}
    )

    return payment
