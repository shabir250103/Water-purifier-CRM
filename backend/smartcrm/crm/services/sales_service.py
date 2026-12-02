from decimal import Decimal
from django.db import transaction
from django.utils import timezone
from django.core.exceptions import ValidationError

from ..models import (
    Quotation, QuotationLine, SalesOrder, SalesOrderLine, Invoice, InvoiceLine,
    Payment, AuditLog, Lead, Inquiry, InquiryLine, WaterQualityTest, Product,
    Installation,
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

    outstanding = Decimal(locked_inv.grand_total or 0) - Decimal(locked_inv.paid_amount or 0)
    if payment_type != "REFUND" and amount > outstanding:
        raise ValidationError(
            f"Payment exceeds outstanding balance. Outstanding: {outstanding}, Attempted: {amount}"
        )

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


def _matching_products_for_test(test: WaterQualityTest):
    matching = Product.objects.filter(is_active=True)
    tech = test.recommended_technology
    if tech in ["UV", "UF"]:
        matching = matching.filter(category__in=["UV_PURIFIER", "UF_PURIFIER"])
    elif tech == "RO_UV":
        matching = matching.filter(category__in=["RO_UV", "DOMESTIC_RO"])
    elif tech == "RO_UV_UF":
        matching = matching.filter(category__in=["RO_UV_UF", "DOMESTIC_RO", "COMMERCIAL_RO"])
    elif tech in ["WATER_SOFTENER", "RO_SOFTENER"]:
        matching = matching.filter(category__in=["WATER_SOFTENER", "COMMERCIAL_RO", "INDUSTRIAL_RO"])
    if test.recommended_product_id:
        preferred = matching.filter(pk=test.recommended_product_id).first()
        if preferred:
            return preferred
    return matching.first()


@transaction.atomic
def convert_lead_to_enquiry(lead: Lead, user=None) -> tuple[Inquiry, bool]:
    locked = Lead.objects.select_for_update().get(pk=lead.pk)
    if locked.stage in ("WON", "LOST"):
        raise ValidationError("Cannot convert a won or lost lead.")
    if not locked.customer_id:
        raise ValidationError("Lead has no customer.")

    marker = f"Lead #{locked.id}"
    existing = Inquiry.objects.filter(customer=locked.customer, remarks__icontains=marker).first()
    if existing:
        return existing, False

    inquiry = Inquiry.objects.create(
        customer=locked.customer,
        status="open",
        remarks=locked.notes or f"Converted from {marker} ({locked.source or 'Direct'})",
    )
    locked.stage = "CONTACTED"
    locked.save(update_fields=["stage", "updated_at"])
    AuditLog.objects.create(
        user=user, action="CREATE", model_name="Inquiry", object_id=str(inquiry.id),
        details={"source_lead": locked.id, "doc_num": inquiry.doc_num},
    )
    return inquiry, True


@transaction.atomic
def convert_lead_to_water_test(lead: Lead, user=None) -> tuple[WaterQualityTest, bool]:
    locked = Lead.objects.select_for_update().get(pk=lead.pk)
    if locked.stage in ("WON", "LOST"):
        raise ValidationError("Cannot convert a won or lost lead.")
    if not locked.customer_id:
        raise ValidationError("Lead has no customer.")

    if locked.water_test_id:
        return locked.water_test, False

    test = WaterQualityTest.objects.create(
        customer=locked.customer,
        customer_site=locked.customer_site,
        water_source="corporation",
        input_tds=Decimal("0"),
        test_date=timezone.now().date(),
        technician_name=user.get_full_name() if user else "",
        test_notes=f"Draft test created from Lead #{locked.id}",
    )
    locked.water_test = test
    locked.stage = "WATER_TEST_PENDING"
    locked.save(update_fields=["water_test", "stage", "updated_at"])
    AuditLog.objects.create(
        user=user, action="CREATE", model_name="WaterQualityTest", object_id=str(test.id),
        details={"source_lead": locked.id, "test_code": test.test_code},
    )
    return test, True


@transaction.atomic
def convert_enquiry_to_quotation(inquiry: Inquiry, user=None) -> tuple[Quotation, bool]:
    locked = Inquiry.objects.select_for_update().get(pk=inquiry.pk)
    if locked.status == "converted":
        existing = Quotation.objects.filter(
            items__base_doc_type="INQ", items__base_doc_entry=locked.id, is_active=True
        ).distinct().first()
        if existing:
            return existing, False
        if locked.canceled:
            raise ValidationError("Cannot convert a canceled enquiry.")

    if not locked.customer_id:
        raise ValidationError("Enquiry has no customer.")

    quotation = Quotation.objects.create(
        customer=locked.customer,
        status="Open",
        executivename=locked.executivename,
        installation_charges=Decimal("1500.00"),
        doc_date=timezone.now().date(),
    )
    for idx, line in enumerate(locked.items.all(), start=1):
        if not line.item_id:
            continue
        QuotationLine.objects.create(
            doc_entry=quotation,
            line_num=idx,
            item=line.item,
            quantity=line.quantity,
            open_qty=line.quantity,
            price=line.price,
            discount_percent=line.discount_percent,
            tax_percent=line.tax_percent,
            hsn_code=line.hsn_code,
            base_doc_type="INQ",
            base_doc_entry=locked.id,
            base_line=line.line_num,
        )
    quotation.recalculate_totals()
    locked.status = "converted"
    locked.save(update_fields=["status", "updated_at"])
    AuditLog.objects.create(
        user=user, action="CREATE", model_name="Quotation", object_id=str(quotation.id),
        details={"source_enquiry": locked.id, "quotation_num": quotation.quotation_num},
    )
    return quotation, True


@transaction.atomic
def convert_water_test_to_quotation(test: WaterQualityTest, user=None) -> tuple[Quotation, bool]:
    locked = WaterQualityTest.objects.select_for_update().get(pk=test.pk)
    existing = Quotation.objects.filter(water_test=locked, is_active=True).exclude(status="Canceled").first()
    if existing:
        return existing, False
    if not locked.customer_id:
        raise ValidationError("Water test has no customer.")

    product = _matching_products_for_test(locked)
    quotation = Quotation.objects.create(
        customer=locked.customer,
        customer_site=locked.customer_site,
        water_test=locked,
        status="Open",
        installation_charges=Decimal("1500.00"),
        doc_date=timezone.now().date(),
    )
    if product:
        QuotationLine.objects.create(
            doc_entry=quotation,
            line_num=1,
            item=product,
            quantity=Decimal("1"),
            open_qty=Decimal("1"),
            price=product.price or 0,
            tax_percent=product.gst_rate or 18,
        )
    quotation.recalculate_totals()
    Lead.objects.filter(water_test=locked).update(stage="QUOTATION_SENT")
    AuditLog.objects.create(
        user=user, action="CREATE", model_name="Quotation", object_id=str(quotation.id),
        details={"source_water_test": locked.test_code, "quotation_num": quotation.quotation_num},
    )
    return quotation, True


@transaction.atomic
def convert_sales_order_to_invoice(order: SalesOrder, user=None) -> tuple[Invoice, bool]:
    locked = SalesOrder.objects.select_for_update().get(pk=order.pk)
    if locked.canceled or locked.status == "Canceled":
        raise ValidationError("Cannot convert a canceled sales order.")
    if not locked.customer_id:
        raise ValidationError("Sales order has no customer assigned.")

    existing = Invoice.objects.filter(
        lines__base_doc_type="SOR", lines__base_doc_entry=locked.id, is_active=True
    ).distinct().first()
    if existing:
        return existing, False

    lines = list(locked.lines.all())
    if not lines:
        raise ValidationError("Sales order has no lines to invoice.")

    invoice = Invoice.objects.create(
        customer=locked.customer,
        customer_site=locked.customer_site,
        doc_date=timezone.now().date(),
        status="Open",
        invoice_type="PRODUCT_SALES",
        executivename=locked.executivename,
        overall_discount=locked.overall_discount,
    )
    for line in lines:
        qty = line.open_qty if line.open_qty and line.open_qty > 0 else line.quantity
        InvoiceLine.objects.create(
            doc_entry=invoice,
            line_num=line.line_num,
            item=line.item,
            quantity=qty,
            open_qty=qty,
            price=line.price,
            uom=line.uom,
            discount_percent=line.discount_percent,
            tax_percent=line.tax_percent,
            hsn_code=line.hsn_code,
            line_total=line.line_total,
            base_doc_type="SOR",
            base_doc_entry=locked.id,
            base_line=line.line_num,
        )
        line.open_qty = 0
        line.save(update_fields=["open_qty"])

    invoice.recalculate_totals()
    if not locked.lines.filter(open_qty__gt=0).exists():
        locked.status = "Closed"
        locked.save(update_fields=["status", "updated_at"])

    AuditLog.objects.create(
        user=user, action="CREATE", model_name="Invoice", object_id=str(invoice.id),
        details={"source_sales_order": locked.sales_order_num, "invoice_num": invoice.invoice_num},
    )
    return invoice, True


@transaction.atomic
def schedule_installation_from_sales_order(order: SalesOrder, user=None) -> tuple[Installation, bool]:
    locked = SalesOrder.objects.select_for_update().get(pk=order.pk)
    if locked.canceled or locked.status == "Canceled":
        raise ValidationError("Cannot schedule installation for a canceled sales order.")
    if not locked.customer_id:
        raise ValidationError("Sales order has no customer.")

    existing = Installation.objects.filter(sales_order=locked, is_active=True).exclude(status="cancelled").first()
    if existing:
        return existing, False

    inst = Installation.objects.create(
        customer=locked.customer,
        customer_site=locked.customer_site,
        sales_order=locked,
        status="scheduled",
        notes=f"Scheduled from Sales Order {locked.sales_order_num}",
    )
    locked.delivery_status = "SCHEDULED"
    locked.save(update_fields=["delivery_status", "updated_at"])
    AuditLog.objects.create(
        user=user, action="CREATE", model_name="Installation", object_id=str(inst.id),
        details={"source_sales_order": locked.sales_order_num, "installation_num": inst.installation_num},
    )
    return inst, True

