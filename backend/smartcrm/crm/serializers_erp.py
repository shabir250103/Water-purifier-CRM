from django.utils import timezone
from rest_framework import serializers
from .models import (
    Supplier, Warehouse, PurchaseOrder, PurchaseOrderLine,
    Stock, TechnicianStock, StockMovement, StockTransfer, StockAdjustment,
    Installation, InstallationChecklist, InstallationMedia,
    Equipment, EquipmentWarranty, EquipmentReading,
    ServiceVisit, ServicePartUsage, ServiceMedia, CustomerFeedback,
    FilterType, EquipmentFilter, FilterReplacement, MaintenancePlan, ServiceReminder,
    AMCPlan, AMCPlanBenefit, AMCVisit, WarrantyClaim,
    CreditNote, Expense, NotificationTemplate, NotificationLog
)


# ============================================================
# 📦 INVENTORY & PURCHASE SERIALIZERS
# ============================================================

class SupplierSerializer(serializers.ModelSerializer):
    class Meta:
        model = Supplier
        fields = "__all__"
        read_only_fields = ["id", "code", "is_active", "created_at", "updated_at"]


class WarehouseSerializer(serializers.ModelSerializer):
    branch_name = serializers.CharField(source="branch.name", read_only=True)
    manager_name = serializers.CharField(source="manager.get_full_name", read_only=True)

    class Meta:
        model = Warehouse
        fields = "__all__"
        read_only_fields = ["id", "is_active", "created_at"]


class PurchaseOrderLineSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True)
    product_code = serializers.CharField(source="product.product_code", read_only=True)

    class Meta:
        model = PurchaseOrderLine
        fields = [
            "id", "purchase_order", "product", "product_name", "product_code",
            "quantity", "received_qty", "unit_price", "tax_rate", "line_total"
        ]
        read_only_fields = ["id", "line_total"]


class PurchaseOrderSerializer(serializers.ModelSerializer):
    supplier_name = serializers.CharField(source="supplier.name", read_only=True)
    warehouse_name = serializers.CharField(source="warehouse.name", read_only=True)
    lines = PurchaseOrderLineSerializer(many=True, read_only=True)

    class Meta:
        model = PurchaseOrder
        fields = "__all__"
        read_only_fields = ["id", "po_number", "subtotal", "total_tax", "grand_total", "is_active", "created_at", "updated_at"]


class StockSerializer(serializers.ModelSerializer):
    warehouse_name = serializers.CharField(source="warehouse.name", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    product_code = serializers.CharField(source="product.product_code", read_only=True)
    available_quantity = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    is_low_stock = serializers.BooleanField(read_only=True)

    class Meta:
        model = Stock
        fields = [
            "id", "warehouse", "warehouse_name", "product", "product_name", "product_code",
            "quantity", "reserved_quantity", "available_quantity", "min_stock_level",
            "is_low_stock", "updated_at"
        ]


class TechnicianStockSerializer(serializers.ModelSerializer):
    technician_name = serializers.CharField(source="technician.name", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    product_code = serializers.CharField(source="product.product_code", read_only=True)

    class Meta:
        model = TechnicianStock
        fields = ["id", "technician", "technician_name", "product", "product_name", "product_code", "quantity", "updated_at"]


class StockMovementSerializer(serializers.ModelSerializer):
    product_code = serializers.CharField(source="product.product_code", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    warehouse_name = serializers.CharField(source="warehouse.name", read_only=True)
    technician_name = serializers.CharField(source="technician.name", read_only=True)
    performed_by_name = serializers.CharField(source="performed_by.username", read_only=True)

    class Meta:
        model = StockMovement
        fields = "__all__"


class StockTransferSerializer(serializers.ModelSerializer):
    from_warehouse_name = serializers.CharField(source="from_warehouse.name", read_only=True)
    to_warehouse_name = serializers.CharField(source="to_warehouse.name", read_only=True)
    to_technician_name = serializers.CharField(source="to_technician.name", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)

    class Meta:
        model = StockTransfer
        fields = "__all__"
        read_only_fields = ["id", "transfer_number", "created_at"]


class StockAdjustmentSerializer(serializers.ModelSerializer):
    warehouse_name = serializers.CharField(source="warehouse.name", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)

    class Meta:
        model = StockAdjustment
        fields = "__all__"
        read_only_fields = ["id", "adjustment_number", "created_at"]


# ============================================================
# 🔧 INSTALLATION & EQUIPMENT SERIALIZERS
# ============================================================

class InstallationChecklistSerializer(serializers.ModelSerializer):
    class Meta:
        model = InstallationChecklist
        fields = "__all__"


class InstallationMediaSerializer(serializers.ModelSerializer):
    class Meta:
        model = InstallationMedia
        fields = "__all__"


class InstallationSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.name", read_only=True)
    site_name = serializers.CharField(source="customer_site.site_name", read_only=True)
    technician_name = serializers.CharField(source="assigned_technician.name", read_only=True)
    sales_order_num = serializers.CharField(source="sales_order.sales_order_num", read_only=True)
    checklist = InstallationChecklistSerializer(read_only=True)
    media = InstallationMediaSerializer(many=True, read_only=True)

    class Meta:
        model = Installation
        fields = "__all__"
        read_only_fields = ["id", "installation_num", "is_active", "created_at", "updated_at"]


class EquipmentWarrantySerializer(serializers.ModelSerializer):
    customer_id = serializers.IntegerField(source="equipment.customer_id", read_only=True)
    customer_name = serializers.CharField(source="equipment.customer.name", read_only=True)
    equipment_serial = serializers.CharField(source="equipment.serial", read_only=True)
    equipment_model = serializers.CharField(source="equipment.model", read_only=True)
    is_valid = serializers.SerializerMethodField()
    days_remaining = serializers.SerializerMethodField()

    class Meta:
        model = EquipmentWarranty
        fields = "__all__"
        read_only_fields = ["id", "warranty_card_number", "created_at"]

    def get_is_valid(self, obj):
        today = timezone.now().date()
        return obj.status == "ACTIVE" and obj.end_date >= today

    def get_days_remaining(self, obj):
        today = timezone.now().date()
        return (obj.end_date - today).days


class EquipmentReadingSerializer(serializers.ModelSerializer):
    recorded_by_name = serializers.CharField(source="recorded_by.username", read_only=True)

    class Meta:
        model = EquipmentReading
        fields = "__all__"


class EquipmentDetailSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.name", read_only=True)
    site_name = serializers.CharField(source="customer_site.site_name", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    warranties = EquipmentWarrantySerializer(many=True, read_only=True)
    readings = EquipmentReadingSerializer(many=True, read_only=True)
    warranty_card_number = serializers.SerializerMethodField()

    class Meta:
        model = Equipment
        fields = "__all__"

    def get_warranty_card_number(self, obj):
        warranties = list(obj.warranties.all())
        if not warranties:
            return None
        active = next((w for w in warranties if w.status == "ACTIVE"), None)
        chosen = active or warranties[0]
        return chosen.warranty_card_number


# ============================================================
# 🚚 FIELD SERVICE SERIALIZERS
# ============================================================

class ServiceVisitSerializer(serializers.ModelSerializer):
    technician_name = serializers.CharField(source="technician.name", read_only=True)
    call_num = serializers.CharField(source="service_call.call_num", read_only=True)

    class Meta:
        model = ServiceVisit
        fields = "__all__"


class ServicePartUsageSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True)
    product_code = serializers.CharField(source="product.product_code", read_only=True)
    technician_name = serializers.CharField(source="technician.name", read_only=True)

    class Meta:
        model = ServicePartUsage
        fields = "__all__"
        read_only_fields = ["id", "total_price", "created_at"]


class ServiceMediaSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceMedia
        fields = "__all__"


class CustomerFeedbackSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomerFeedback
        fields = "__all__"


# ============================================================
# 🔄 MAINTENANCE, FILTER & AMC SERIALIZERS
# ============================================================

class FilterTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = FilterType
        fields = "__all__"


class EquipmentFilterSerializer(serializers.ModelSerializer):
    filter_name = serializers.CharField(source="filter_type.name", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    equipment_serial = serializers.CharField(source="equipment.serial", read_only=True)

    class Meta:
        model = EquipmentFilter
        fields = "__all__"


class FilterReplacementSerializer(serializers.ModelSerializer):
    equipment_serial = serializers.CharField(source="equipment.serial", read_only=True)
    part_name = serializers.CharField(source="part_used.name", read_only=True)
    technician_name = serializers.CharField(source="technician.name", read_only=True)

    class Meta:
        model = FilterReplacement
        fields = "__all__"


class MaintenancePlanSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True)

    class Meta:
        model = MaintenancePlan
        fields = "__all__"


class ServiceReminderSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.name", read_only=True)
    equipment_serial = serializers.CharField(source="equipment.serial", read_only=True)

    class Meta:
        model = ServiceReminder
        fields = "__all__"


class AMCPlanBenefitSerializer(serializers.ModelSerializer):
    class Meta:
        model = AMCPlanBenefit
        fields = "__all__"


class AMCPlanSerializer(serializers.ModelSerializer):
    benefits = AMCPlanBenefitSerializer(many=True, read_only=True)

    class Meta:
        model = AMCPlan
        fields = "__all__"
        read_only_fields = ["id", "is_active"]


class AMCVisitSerializer(serializers.ModelSerializer):
    contract_id = serializers.CharField(source="amc_contract.contract_id", read_only=True)

    class Meta:
        model = AMCVisit
        fields = "__all__"


class WarrantyClaimSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.name", read_only=True)
    equipment_serial = serializers.CharField(source="equipment.serial", read_only=True)
    warranty_card_number = serializers.CharField(required=False, allow_blank=True)

    class Meta:
        model = WarrantyClaim
        fields = "__all__"
        read_only_fields = ["id", "claim_number", "is_active", "created_at"]
        extra_kwargs = {
            "equipment": {"required": False},
            "customer": {"required": False},
            "warranty": {"required": False},
        }

    def to_representation(self, instance):
        data = super().to_representation(instance)
        card = None
        if instance.warranty_id and instance.warranty:
            card = instance.warranty.warranty_card_number
        data["warranty_card_number"] = card
        return data

    def create(self, validated_data):
        card = (validated_data.pop("warranty_card_number", None) or "").strip()
        if card:
            from django.core.exceptions import ValidationError as DjangoValidationError
            from .services.amc_service import find_warranty_by_card
            try:
                warranty = find_warranty_by_card(card)
            except DjangoValidationError as exc:
                raise serializers.ValidationError({"warranty_card_number": list(exc.messages) if hasattr(exc, "messages") else [str(exc)]})
            validated_data["warranty"] = warranty
            validated_data["equipment"] = warranty.equipment
            validated_data["customer"] = warranty.equipment.customer
        elif not validated_data.get("warranty") and validated_data.get("equipment"):
            eq = validated_data["equipment"]
            warranty = (
                eq.warranties.filter(status="ACTIVE").order_by("-end_date").first()
                or eq.warranties.order_by("-end_date").first()
            )
            if warranty:
                validated_data["warranty"] = warranty
        if not validated_data.get("equipment") or not validated_data.get("customer"):
            raise serializers.ValidationError({
                "warranty_card_number": "Provide a valid warranty card number, or select customer and equipment."
            })
        return super().create(validated_data)

    def update(self, instance, validated_data):
        validated_data.pop("warranty_card_number", None)
        return super().update(instance, validated_data)


# ============================================================
# 💵 FINANCE & NOTIFICATIONS SERIALIZERS
# ============================================================

class CreditNoteSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.name", read_only=True)

    class Meta:
        model = CreditNote
        fields = "__all__"
        read_only_fields = ["id", "credit_note_num", "is_active", "created_at"]


class ExpenseSerializer(serializers.ModelSerializer):
    branch_name = serializers.CharField(source="branch.name", read_only=True)

    class Meta:
        model = Expense
        fields = "__all__"
        read_only_fields = ["id", "expense_num", "is_active", "created_at"]


class NotificationTemplateSerializer(serializers.ModelSerializer):
    class Meta:
        model = NotificationTemplate
        fields = "__all__"


class NotificationLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = NotificationLog
        fields = "__all__"
