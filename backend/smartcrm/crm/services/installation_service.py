from datetime import timedelta
from django.db import transaction
from django.utils import timezone
from django.core.exceptions import ValidationError

from ..models import (
    Installation, InstallationChecklist, Equipment, EquipmentWarranty,
    EquipmentReading, EquipmentFilter, Product, FilterType, ServiceReminder, AuditLog
)


def add_months(source_date, months):
    """Safely add calendar months to a date."""
    month = source_date.month - 1 + months
    year = source_date.year + month // 12
    month = month % 12 + 1
    import calendar
    day = min(source_date.day, calendar.monthrange(year, month)[1])
    return source_date.replace(year=year, month=month, day=day)


@transaction.atomic
def complete_installation(
    installation: Installation,
    equipment_items: list,
    checklist_data: dict = None,
    acknowledged_by: str = "",
    user=None
) -> list[Equipment]:
    """
    Atomically complete an Installation:
    1. Validate unique serial numbers.
    2. Register/activate Equipment records linked to customer, site, and sales order.
    3. Activate EquipmentWarranty according to product warranty_months.
    4. Record initial EquipmentReading (Input/Output TDS).
    5. Create EquipmentFilter maintenance schedules from ProductComponent BOM.
    6. Mark Installation as completed.

    `equipment_items`: list of dicts e.g. [{"product_id": 1, "serial": "SN-1001", "notes": ""}]
    """
    locked_inst = Installation.objects.select_for_update().get(pk=installation.pk)
    if locked_inst.status == "completed":
        raise ValidationError("Installation is already completed.")
    if locked_inst.status == "cancelled":
        raise ValidationError("Cannot complete a cancelled installation.")
    if not equipment_items:
        raise ValidationError("At least one equipment serial number must be provided to complete installation.")

    inst_date = locked_inst.installation_date or timezone.now().date()
    checklist_data = checklist_data or {}

    # Save or update checklist
    checklist, _ = InstallationChecklist.objects.get_or_create(installation=locked_inst)
    for field, val in checklist_data.items():
        if hasattr(checklist, field):
            setattr(checklist, field, val)
    checklist.completed_at = timezone.now()
    checklist.save()

    created_equipment = []
    seen_serials = set()

    for item in equipment_items:
        serial = str(item.get("serial", "")).strip()
        product_id = item.get("product_id")
        if not serial:
            raise ValidationError("Equipment serial number cannot be empty.")
        if serial in seen_serials:
            raise ValidationError(f"Duplicate serial number in request: {serial}")
        seen_serials.add(serial)

        if Equipment.objects.filter(serial=serial).exists():
            raise ValidationError(f"Equipment with serial number '{serial}' already exists.")

        product = Product.objects.get(pk=product_id) if product_id else None
        model_name = (product.name or f"{product.brand} {product.model_number}".strip()) if product else item.get("model", "Water Purifier")
        warranty_months = product.warranty_months if product else 12

        warranty_start = inst_date
        warranty_end = add_months(inst_date, warranty_months) if warranty_months > 0 else None

        eq = Equipment.objects.create(
            serial=serial,
            model=model_name,
            product=product,
            customer=locked_inst.customer,
            customer_site=locked_inst.customer_site,
            sales_order=locked_inst.sales_order,
            installation=locked_inst,
            purchase_date=locked_inst.sales_order.doc_date if locked_inst.sales_order else inst_date,
            installation_date=inst_date,
            warranty_start_date=warranty_start,
            warranty_end_date=warranty_end,
            status="active",
            last_service_date=inst_date,
            next_service_date=add_months(inst_date, 3),
            notes=item.get("notes", "")
        )
        created_equipment.append(eq)

        # Activate EquipmentWarranty
        if warranty_end:
            EquipmentWarranty.objects.create(
                equipment=eq,
                warranty_type="STANDARD",
                start_date=warranty_start,
                end_date=warranty_end,
                status="ACTIVE",
                terms=f"Standard {warranty_months}-month manufacturer warranty."
            )

        # Record initial EquipmentReading if TDS provided
        if checklist.input_tds is not None or checklist.output_tds is not None:
            EquipmentReading.objects.create(
                equipment=eq,
                input_tds=checklist.input_tds,
                output_tds=checklist.output_tds,
                recorded_by=user,
                source_type="INSTALLATION",
                notes="Initial reading recorded at installation."
            )

        # Create filter replacement schedules from ProductComponent BOM
        if product:
            for bom in product.components.select_related("component").all():
                comp = bom.component
                interval = bom.replacement_interval_months or 6
                next_due = add_months(inst_date, interval)
                f_type = FilterType.objects.filter(product=comp).first()

                EquipmentFilter.objects.create(
                    equipment=eq,
                    filter_type=f_type,
                    product=comp,
                    installed_date=inst_date,
                    interval_months=interval,
                    next_due_date=next_due,
                    status="ACTIVE"
                )

                ServiceReminder.objects.create(
                    equipment=eq,
                    customer=locked_inst.customer,
                    reminder_type="FILTER_DUE",
                    due_date=next_due,
                    status="PENDING",
                    notes=f"Scheduled replacement for {comp.name or comp.product_code}"
                )

    locked_inst.status = "completed"
    locked_inst.installation_date = inst_date
    locked_inst.customer_acknowledgement = True
    locked_inst.acknowledged_by = acknowledged_by or locked_inst.customer.name
    locked_inst.acknowledged_at = timezone.now()
    locked_inst.save()

    AuditLog.objects.create(
        user=user,
        action="STATUS_CHANGE",
        model_name="Installation",
        object_id=str(locked_inst.id),
        details={"installation_num": locked_inst.installation_num, "status": "completed", "equipment_count": len(created_equipment)}
    )

    return created_equipment
