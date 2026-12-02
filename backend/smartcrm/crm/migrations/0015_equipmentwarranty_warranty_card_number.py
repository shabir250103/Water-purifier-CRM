from django.db import migrations, models
from django.utils import timezone


def backfill_warranty_cards(apps, schema_editor):
    EquipmentWarranty = apps.get_model("crm", "EquipmentWarranty")
    year = timezone.now().year
    n = 1
    qs = EquipmentWarranty.objects.filter(
        models.Q(warranty_card_number__isnull=True) | models.Q(warranty_card_number="")
    ).order_by("id")
    for warranty in qs:
        warranty.warranty_card_number = f"WC-{year}-{n:04d}"
        warranty.save(update_fields=["warranty_card_number"])
        n += 1


class Migration(migrations.Migration):

    dependencies = [
        ("crm", "0014_amcplan_supplier_amccontract_auto_renew_and_more"),
    ]

    operations = [
        migrations.AddField(
            model_name="equipmentwarranty",
            name="warranty_card_number",
            field=models.CharField(blank=True, max_length=40, null=True, unique=True),
        ),
        migrations.RunPython(backfill_warranty_cards, migrations.RunPython.noop),
    ]
