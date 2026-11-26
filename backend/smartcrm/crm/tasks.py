from datetime import timedelta
from django.utils import timezone

try:
    from celery import shared_task
except ImportError:
    def shared_task(func):
        return func

from .models import (
    EquipmentFilter, AMCContract, EquipmentWarranty, Stock,
    ServiceReminder, Notification, NotificationLog, User
)


@shared_task
def run_daily_erp_reminders():
    """
    Scheduled task (Celery Beat) to scan:
    1. Filter replacements due within 7 days -> create ServiceReminder & Notification.
    2. AMC contracts expiring within 30 days.
    3. Equipment warranties expiring within 30 days.
    4. Low stock items in warehouses.
    """
    today = timezone.now().date()
    next_7_days = today + timedelta(days=7)
    next_30_days = today + timedelta(days=30)

    admin_users = User.objects.filter(role__in=[User.ROLE_SUPER_ADMIN, User.ROLE_ADMIN], is_active=True)
    created_count = 0

    # 1. Filter Replacement Due
    due_filters = EquipmentFilter.objects.filter(
        status__in=["ACTIVE", "DUE_SOON"],
        next_due_date__lte=next_7_days
    ).select_related("equipment", "equipment__customer", "product")

    for ef in due_filters:
        if ef.next_due_date < today:
            ef.status = "OVERDUE"
        else:
            ef.status = "DUE_SOON"
        ef.save(update_fields=["status"])

        if ef.equipment and ef.equipment.customer:
            reminder, created = ServiceReminder.objects.get_or_create(
                equipment=ef.equipment,
                customer=ef.equipment.customer,
                reminder_type="FILTER_DUE",
                due_date=ef.next_due_date,
                defaults={"status": "PENDING", "notes": f"Filter due for {ef.equipment.serial}"}
            )
            if created:
                created_count += 1

    # 2. AMC Expiry Approaching
    expiring_amcs = AMCContract.objects.filter(
        is_active=True,
        contract_status="ACTIVE",
        end_date__range=[today, next_30_days]
    ).select_related("customer")

    for amc in expiring_amcs:
        if amc.customer:
            _, created = ServiceReminder.objects.get_or_create(
                customer=amc.customer,
                reminder_type="AMC_EXPIRY",
                due_date=amc.end_date,
                defaults={"status": "PENDING", "notes": f"AMC {amc.contract_id} expiring on {amc.end_date}"}
            )
            if created:
                created_count += 1

    # 3. Warranty Expiry Approaching
    expiring_warranties = EquipmentWarranty.objects.filter(
        status="ACTIVE",
        end_date__range=[today, next_30_days]
    ).select_related("equipment", "equipment__customer")

    for w in expiring_warranties:
        if w.equipment and w.equipment.customer:
            _, created = ServiceReminder.objects.get_or_create(
                equipment=w.equipment,
                customer=w.equipment.customer,
                reminder_type="WARRANTY_EXPIRY",
                due_date=w.end_date,
                defaults={"status": "PENDING", "notes": f"Warranty for {w.equipment.serial} expiring on {w.end_date}"}
            )
            if created:
                created_count += 1

    # 4. Low Stock Alerts
    low_stocks = [s for s in Stock.objects.select_related("warehouse", "product").all() if s.is_low_stock]
    for s in low_stocks:
        for admin in admin_users:
            Notification.objects.get_or_create(
                recipient=admin,
                title=f"Low Stock Alert: {s.product.product_code}",
                notification_type="stock",
                related_id=s.product.id,
                related_model="Product",
                defaults={"message": f"{s.product.name or s.product.product_code} at {s.warehouse.name} has only {s.available_quantity} units available."}
            )

    return {"reminders_created": created_count, "low_stock_alerts": len(low_stocks)}
