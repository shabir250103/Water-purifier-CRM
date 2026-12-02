from decimal import Decimal
from django.db import transaction
from django.utils import timezone
from django.core.exceptions import ValidationError

from ..models import AMCContract, AMCContractEquipment, AuditLog, WarrantyClaim, EquipmentWarranty
from .installation_service import add_months


@transaction.atomic
def renew_amc_contract(
    old_contract: AMCContract,
    new_start_date=None,
    new_end_date=None,
    revised_value: Decimal = None,
    user=None
) -> AMCContract:
    """
    Atomically renew an AMCContract:
    1. Mark old contract as RENEWED.
    2. Create new AMCContract with linked `renewed_from`.
    3. Copy all covered equipment.
    4. Generate audit log.
    """
    locked_old = AMCContract.objects.select_for_update().get(pk=old_contract.pk)
    if locked_old.contract_status == "CANCELLED":
        raise ValidationError("Cannot renew a cancelled AMC contract.")

    start_date = new_start_date or (locked_old.end_date if locked_old.end_date >= timezone.now().date() else timezone.now().date())
    duration_months = locked_old.plan.duration_months if locked_old.plan else 12
    end_date = new_end_date or add_months(start_date, duration_months)
    value = revised_value if revised_value is not None else (locked_old.revised_value or locked_old.contract_value)

    last_count = AMCContract.objects.count() + 1
    new_contract_id = f"AMC-{10000 + last_count}"
    while AMCContract.objects.filter(contract_id=new_contract_id).exists():
        last_count += 1
        new_contract_id = f"AMC-{10000 + last_count}"

    new_contract = AMCContract.objects.create(
        contract_id=new_contract_id,
        customer=locked_old.customer,
        contract_type=locked_old.contract_type,
        plan=locked_old.plan,
        start_date=start_date,
        end_date=end_date,
        contract_value=value,
        response_time=locked_old.response_time,
        payment_terms=locked_old.payment_terms,
        coverage_details=locked_old.coverage_details,
        terms_conditions=locked_old.terms_conditions,
        auto_renew=locked_old.auto_renew,
        contract_status="ACTIVE",
        renewed_from=locked_old,
        payment_status="Pending"
    )

    for eq in locked_old.equipment_covered.all():
        AMCContractEquipment.objects.create(
            amc_contract=new_contract,
            product_model=eq.product_model,
            serial_number=eq.serial_number,
            part_number=eq.part_number,
            installation_date=eq.installation_date,
            warranty_end=end_date,
            status="Active"
        )

    locked_old.contract_status = "RENEWED"
    locked_old.renewal_date = timezone.now().date()
    locked_old.save(update_fields=["contract_status", "renewal_date"])

    AuditLog.objects.create(
        user=user,
        action="CREATE",
        model_name="AMCContract",
        object_id=str(new_contract.id),
        details={"renewed_from": locked_old.contract_id, "new_contract_id": new_contract.contract_id}
    )

    return new_contract


@transaction.atomic
def decide_warranty_claim(claim: WarrantyClaim, decision: str, resolution_notes: str = "", user=None) -> WarrantyClaim:
    """Approve or reject a pending warranty claim."""
    decision = (decision or "").lower()
    if decision not in ("approve", "reject"):
        raise ValidationError("Decision must be approve or reject.")

    locked = WarrantyClaim.objects.select_for_update().get(pk=claim.pk)
    if locked.status not in ("PENDING",):
        raise ValidationError(f"Claim is already {locked.status}.")

    locked.status = "APPROVED" if decision == "approve" else "REJECTED"
    locked.approved_by = user
    locked.resolution_notes = resolution_notes or locked.resolution_notes
    locked.save()
    AuditLog.objects.create(
        user=user,
        action="STATUS_CHANGE",
        model_name="WarrantyClaim",
        object_id=str(locked.id),
        details={"claim_number": locked.claim_number, "status": locked.status},
    )
    return locked


def find_warranty_by_card(card_number: str) -> EquipmentWarranty:
    card = (card_number or "").strip().upper()
    if not card:
        raise ValidationError("Warranty card number is required.")
    warranty = (
        EquipmentWarranty.objects.select_related("equipment", "equipment__customer", "equipment__product")
        .filter(warranty_card_number__iexact=card)
        .first()
    )
    if not warranty:
        raise ValidationError(f"No warranty card found for '{card_number}'.")
    return warranty
