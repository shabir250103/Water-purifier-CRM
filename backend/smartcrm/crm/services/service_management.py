from decimal import Decimal
from django.db import transaction
from django.utils import timezone
from django.core.exceptions import ValidationError, PermissionDenied

from ..models import (
    ServiceCall, ServiceVisit, ServicePartUsage, ServiceCallActivity,
    ServiceCallResolution, EquipmentReading, FilterReplacement, EquipmentFilter,
    Technician, Product, AuditLog
)
from .inventory_service import consume_technician_stock
from .installation_service import add_months


@transaction.atomic
def assign_service_call(service_call: ServiceCall, technician: Technician, scheduled_date=None, user=None) -> ServiceCall:
    """Assign a technician to a service call and update workflow status."""
    if service_call.is_locked:
        raise ValidationError("Cannot modify a closed and locked service ticket.")

    service_call.assigned_technician = technician
    if scheduled_date:
        service_call.scheduled_date = scheduled_date
        service_call.workflow_status = "SCHEDULED"
    else:
        service_call.workflow_status = "ASSIGNED"
    service_call.save()

    ServiceCallActivity.objects.create(
        service_call=service_call,
        activity_type="FU",
        activity_date=timezone.now().date(),
        performed_by=user.username if user else "System",
        notes=f"Assigned to technician {technician.name}"
    )

    return service_call


@transaction.atomic
def start_service_visit(service_call: ServiceCall, technician: Technician, latitude=None, longitude=None, user=None) -> ServiceVisit:
    """Start a field service visit for a service call."""
    if service_call.is_locked:
        raise ValidationError("Cannot start a visit on a closed service ticket.")

    service_call.status = "IP"
    service_call.workflow_status = "IN_PROGRESS"
    service_call.save(update_fields=["status", "workflow_status", "updated_at"])

    visit = ServiceVisit.objects.create(
        service_call=service_call,
        technician=technician,
        scheduled_date=service_call.scheduled_date or timezone.now().date(),
        start_time=timezone.now(),
        status="IN_PROGRESS",
        latitude=latitude,
        longitude=longitude
    )

    ServiceCallActivity.objects.create(
        service_call=service_call,
        activity_type="SV",
        activity_date=timezone.now().date(),
        performed_by=technician.name,
        notes="Technician started site visit."
    )

    return visit


@transaction.atomic
def consume_part_in_service(
    service_call: ServiceCall,
    product: Product,
    technician: Technician,
    quantity: Decimal,
    visit: ServiceVisit = None,
    is_covered: bool = False,
    user=None
) -> ServicePartUsage:
    """
    Record spare part / filter consumption during a service call:
    1. Deducts from TechnicianStock atomically (prevents negative stock).
    2. Creates StockMovement audit trail.
    3. Records ServicePartUsage linked to service call.
    4. Updates FilterReplacement if equipment has matching filter.
    """
    if service_call.is_locked:
        raise ValidationError("Cannot add parts to a closed service ticket.")
    if service_call.workflow_status != "IN_PROGRESS":
        raise ValidationError("Parts can only be consumed while the ticket is in progress.")

    consume_technician_stock(
        technician=technician,
        product=product,
        quantity=quantity,
        service_call_ref=service_call.call_num or str(service_call.id),
        user=user
    )

    part_usage = ServicePartUsage.objects.create(
        service_call=service_call,
        service_visit=visit,
        product=product,
        technician=technician,
        quantity=quantity,
        unit_price=product.price,
        is_covered_under_amc_or_warranty=is_covered
    )

    if not is_covered:
        service_call.charges = Decimal(service_call.charges or 0) + part_usage.total_price
        service_call.save(update_fields=["charges", "updated_at"])

    # Update EquipmentFilter if applicable
    if service_call.equipment_item:
        eq_filter = EquipmentFilter.objects.filter(
            equipment=service_call.equipment_item,
            product=product
        ).first()
        today = timezone.now().date()
        if eq_filter:
            eq_filter.last_replaced_date = today
            eq_filter.next_due_date = add_months(today, eq_filter.interval_months)
            eq_filter.status = "ACTIVE"
            eq_filter.save()

        if product.product_type in ["CONSUMABLE", "SPARE_PART"]:
            FilterReplacement.objects.create(
                equipment=service_call.equipment_item,
                equipment_filter=eq_filter,
                service_call=service_call,
                technician=technician,
                replacement_date=today,
                part_used=product,
                quantity=quantity,
                charges=part_usage.total_price,
                notes=f"Replaced during service {service_call.call_num}"
            )

    ServiceCallActivity.objects.create(
        service_call=service_call,
        activity_type="PR",
        activity_date=timezone.now().date(),
        performed_by=technician.name,
        notes=f"Consumed {quantity} x {product.name or product.product_code}"
    )

    return part_usage


@transaction.atomic
def resolve_service_call(
    service_call: ServiceCall,
    resolution_summary: str,
    input_tds: Decimal = None,
    output_tds: Decimal = None,
    ph_value: Decimal = None,
    visit: ServiceVisit = None,
    customer_acknowledged: bool = False,
    user=None
) -> ServiceCall:
    """Resolve a service call, record water readings, and complete the active visit."""
    if service_call.is_locked:
        raise ValidationError("Cannot modify a closed and locked service ticket.")

    service_call.status = "R"
    service_call.workflow_status = "RESOLVED"
    service_call.resolution_summary = resolution_summary
    service_call.save(update_fields=["status", "workflow_status", "resolution_summary", "updated_at"])

    if visit:
        visit.status = "COMPLETED"
        visit.end_time = timezone.now()
        visit.diagnosis = resolution_summary
        visit.input_tds = input_tds
        visit.output_tds = output_tds
        visit.ph_value = ph_value
        visit.customer_acknowledged = customer_acknowledged
        visit.save()

    ServiceCallResolution.objects.create(
        service_call=service_call,
        resolution_date=timezone.now().date(),
        technician=service_call.assigned_technician.name if service_call.assigned_technician else (user.username if user else ""),
        solution_description=resolution_summary,
        status="F"
    )

    if service_call.equipment_item and (input_tds is not None or output_tds is not None):
        EquipmentReading.objects.create(
            equipment=service_call.equipment_item,
            input_tds=input_tds,
            output_tds=output_tds,
            ph_value=ph_value,
            recorded_by=user,
            source_type="SERVICE",
            notes=f"Service call {service_call.call_num}"
        )
        service_call.equipment_item.last_service_date = timezone.now().date()
        service_call.equipment_item.save(update_fields=["last_service_date", "updated_at"])

    return service_call


@transaction.atomic
def close_service_call(service_call: ServiceCall, user=None) -> ServiceCall:
    """Close and lock a service call so historical records cannot be altered by technicians."""
    if user and getattr(user, "role", None) == "technician":
        raise PermissionDenied("Technicians cannot close/lock service calls directly; Service Manager or Office Staff approval required.")
    if service_call.workflow_status != "RESOLVED":
        raise ValidationError("Only resolved tickets can be closed.")

    service_call.status = "CL"
    service_call.workflow_status = "CLOSED"
    service_call.closed_at = timezone.now()
    service_call.is_locked = True
    service_call.save()

    AuditLog.objects.create(
        user=user,
        action="STATUS_CHANGE",
        model_name="ServiceCall",
        object_id=str(service_call.id),
        details={"call_num": service_call.call_num, "status": "CLOSED", "is_locked": True}
    )

    return service_call
