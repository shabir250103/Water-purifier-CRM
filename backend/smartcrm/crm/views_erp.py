from decimal import Decimal
from django.utils import timezone
from django.db.models import Sum, Count, Q, F
from django.core.exceptions import ValidationError, PermissionDenied
from rest_framework import viewsets, status, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django_filters.rest_framework import DjangoFilterBackend

from .models import (
    Customer, Product, Quotation, SalesOrder, Invoice, Payment,
    Supplier, Warehouse, PurchaseOrder, PurchaseOrderLine,
    Stock, TechnicianStock, StockMovement, StockTransfer, StockAdjustment,
    Installation, InstallationChecklist, InstallationMedia,
    Equipment, EquipmentWarranty, EquipmentReading,
    ServiceCall, ServiceVisit, ServicePartUsage, ServiceMedia, CustomerFeedback,
    FilterType, EquipmentFilter, FilterReplacement, MaintenancePlan, ServiceReminder,
    AMCPlan, AMCPlanBenefit, AMCContract, AMCVisit, WarrantyClaim,
    CreditNote, Expense, Technician, Notification
)
from .serializers_erp import (
    SupplierSerializer, WarehouseSerializer, PurchaseOrderSerializer, PurchaseOrderLineSerializer,
    StockSerializer, TechnicianStockSerializer, StockMovementSerializer, StockTransferSerializer, StockAdjustmentSerializer,
    InstallationSerializer, InstallationChecklistSerializer, InstallationMediaSerializer,
    EquipmentDetailSerializer, EquipmentWarrantySerializer, EquipmentReadingSerializer,
    ServiceVisitSerializer, ServicePartUsageSerializer, ServiceMediaSerializer, CustomerFeedbackSerializer,
    FilterTypeSerializer, EquipmentFilterSerializer, FilterReplacementSerializer, MaintenancePlanSerializer, ServiceReminderSerializer,
    AMCPlanSerializer, AMCPlanBenefitSerializer, AMCVisitSerializer, WarrantyClaimSerializer,
    CreditNoteSerializer, ExpenseSerializer
)
from .serializers import (
    SalesOrderSerializer, PaymentSerializer, ServiceCallDetailSerializer,
    ServiceCallListSerializer, AMCContractSerializer
)
from .permissions import (
    IsAdmin, IsSalesUser, IsServiceManager, IsTechnicianUser,
    IsInventoryManager, IsAccountantUser, RoleBasedAccessPermission,
    TechnicianObjectPermission,
)
from .services.sales_service import convert_quotation_to_sales_order, record_payment_allocation
from .services.amc_service import renew_amc_contract, decide_warranty_claim, find_warranty_by_card
from .services.inventory_service import (
    receive_purchase_order, reserve_stock, release_stock_reservation,
    transfer_stock, adjust_stock
)
from .services.installation_service import complete_installation
from .services.service_management import (
    assign_service_call, start_service_visit, consume_part_in_service,
    resolve_service_call, close_service_call
)


# ============================================================
# 📦 INVENTORY & PURCHASE VIEWSETS
# ============================================================

class SupplierViewSet(viewsets.ModelViewSet):
    queryset = Supplier.objects.filter(is_active=True).order_by("-id")
    serializer_class = SupplierSerializer
    permission_classes = [IsInventoryManager]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["code", "name", "contact_person", "phone", "city", "gstin"]


class WarehouseViewSet(viewsets.ModelViewSet):
    queryset = Warehouse.objects.filter(is_active=True).order_by("name")
    serializer_class = WarehouseSerializer
    permission_classes = [RoleBasedAccessPermission]
    allowed_roles = ["inventory_manager", "service_manager"]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ["branch", "is_main"]
    search_fields = ["name", "code", "city"]


class PurchaseOrderViewSet(viewsets.ModelViewSet):
    queryset = PurchaseOrder.objects.filter(is_active=True).select_related("supplier", "warehouse").order_by("-id")
    serializer_class = PurchaseOrderSerializer
    permission_classes = [IsInventoryManager]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ["status", "supplier", "warehouse"]
    search_fields = ["po_number", "supplier__name"]

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=True, methods=["post"], url_path="add-line")
    def add_line(self, request, pk=None):
        po = self.get_object()
        data = request.data.copy()
        data["purchase_order"] = po.id
        serializer = PurchaseOrderLineSerializer(data=data)
        if serializer.is_valid():
            serializer.save()
            po.recalculate_totals()
            return Response(PurchaseOrderSerializer(po).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=["post"], url_path="receive")
    def receive(self, request, pk=None):
        po = self.get_object()
        try:
            updated_po = receive_purchase_order(po, user=request.user)
            return Response(PurchaseOrderSerializer(updated_po).data, status=status.HTTP_200_OK)
        except ValidationError as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)


class StockViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Stock.objects.all().select_related("warehouse", "product").order_by("warehouse", "product")
    serializer_class = StockSerializer
    permission_classes = [RoleBasedAccessPermission]
    allowed_roles = ["inventory_manager"]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ["warehouse", "product"]
    search_fields = ["product__product_code", "product__name", "warehouse__name"]

    @action(detail=False, methods=["get"], url_path="low-stock")
    def low_stock(self, request):
        low_items = [s for s in self.get_queryset() if s.is_low_stock]
        return Response(StockSerializer(low_items, many=True).data, status=status.HTTP_200_OK)

    @action(detail=False, methods=["post"], url_path="reserve")
    def reserve(self, request, pk=None):
        try:
            warehouse = Warehouse.objects.get(pk=request.data["warehouse_id"])
            product = Product.objects.get(pk=request.data["product_id"])
            qty = Decimal(request.data["quantity"])
            stock = reserve_stock(
                warehouse, product, qty,
                reference_type=request.data.get("reference_type", ""),
                reference_id=request.data.get("reference_id", ""),
                user=request.user
            )
            return Response(StockSerializer(stock).data, status=status.HTTP_200_OK)
        except (ValidationError, KeyError, Warehouse.DoesNotExist, Product.DoesNotExist) as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=False, methods=["post"], url_path="release")
    def release(self, request, pk=None):
        try:
            warehouse = Warehouse.objects.get(pk=request.data["warehouse_id"])
            product = Product.objects.get(pk=request.data["product_id"])
            qty = Decimal(request.data["quantity"])
            stock = release_stock_reservation(
                warehouse, product, qty,
                reference_type=request.data.get("reference_type", ""),
                reference_id=request.data.get("reference_id", ""),
                user=request.user
            )
            return Response(StockSerializer(stock).data, status=status.HTTP_200_OK)
        except (ValidationError, KeyError, Warehouse.DoesNotExist, Product.DoesNotExist) as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)


class TechnicianStockViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = TechnicianStockSerializer
    permission_classes = [RoleBasedAccessPermission]
    allowed_roles = ["inventory_manager", "service_manager", "technician"]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ["technician", "product"]
    search_fields = ["product__product_code", "product__name", "technician__name"]

    def get_queryset(self):
        user = self.request.user
        qs = TechnicianStock.objects.all().select_related("technician", "product")
        if user.role == "technician" or user.is_technician:
            tech = getattr(user, "technician_profile", None)
            if tech:
                return qs.filter(technician=tech)
            return qs.none()
        return qs


class StockMovementViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = StockMovement.objects.all().select_related("product", "warehouse", "technician", "performed_by")
    serializer_class = StockMovementSerializer
    permission_classes = [IsInventoryManager]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ["product", "warehouse", "technician", "movement_type"]
    search_fields = ["product__product_code", "reference_id", "notes"]


class StockTransferViewSet(viewsets.ModelViewSet):
    queryset = StockTransfer.objects.filter(is_active=True).select_related("from_warehouse", "to_warehouse", "to_technician", "product").order_by("-id")
    serializer_class = StockTransferSerializer
    permission_classes = [IsInventoryManager]

    def create(self, request, *args, **kwargs):
        try:
            from_wh = Warehouse.objects.get(pk=request.data["from_warehouse"])
            product = Product.objects.get(pk=request.data["product"])
            qty = Decimal(request.data["quantity"])
            to_wh = Warehouse.objects.get(pk=request.data["to_warehouse"]) if request.data.get("to_warehouse") else None
            to_tech = Technician.objects.get(pk=request.data["to_technician"]) if request.data.get("to_technician") else None
            notes = request.data.get("notes", "")

            transfer = transfer_stock(
                from_warehouse=from_wh,
                product=product,
                quantity=qty,
                to_warehouse=to_wh,
                to_technician=to_tech,
                user=request.user,
                notes=notes
            )
            return Response(StockTransferSerializer(transfer).data, status=status.HTTP_201_CREATED)
        except (ValidationError, KeyError, Warehouse.DoesNotExist, Product.DoesNotExist, Technician.DoesNotExist) as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)


class StockAdjustmentViewSet(viewsets.ModelViewSet):
    queryset = StockAdjustment.objects.all().select_related("warehouse", "product").order_by("-id")
    serializer_class = StockAdjustmentSerializer
    permission_classes = [IsInventoryManager]

    def create(self, request, *args, **kwargs):
        try:
            wh = Warehouse.objects.get(pk=request.data["warehouse"])
            product = Product.objects.get(pk=request.data["product"])
            adj_type = request.data["adjustment_type"]
            qty = Decimal(request.data["quantity"])
            reason = request.data.get("reason", "Manual adjustment")

            adj = adjust_stock(wh, product, adj_type, qty, reason, user=request.user)
            return Response(StockAdjustmentSerializer(adj).data, status=status.HTTP_201_CREATED)
        except (ValidationError, KeyError, Warehouse.DoesNotExist, Product.DoesNotExist) as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)


# ============================================================
# 🔧 INSTALLATION & EQUIPMENT LIFECYCLE VIEWSETS
# ============================================================

class InstallationViewSet(viewsets.ModelViewSet):
    serializer_class = InstallationSerializer
    permission_classes = [RoleBasedAccessPermission, TechnicianObjectPermission]
    allowed_roles = ["office_staff", "service_manager", "technician"]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ["status", "customer", "assigned_technician"]
    search_fields = ["installation_num", "customer__name"]

    def get_queryset(self):
        user = self.request.user
        qs = Installation.objects.filter(is_active=True).select_related(
            "customer", "customer_site", "sales_order", "assigned_technician"
        ).order_by("-id")
        if user.role == "technician" or user.is_technician:
            tech = getattr(user, "technician_profile", None)
            if tech:
                return qs.filter(assigned_technician=tech)
            return qs.none()
        return qs

    @action(detail=True, methods=["post"], url_path="assign")
    def assign(self, request, pk=None):
        inst = self.get_object()
        try:
            tech = Technician.objects.get(pk=request.data["technician_id"])
            inst.assigned_technician = tech
            if request.data.get("scheduled_date"):
                inst.scheduled_date = request.data["scheduled_date"]
            inst.status = "assigned"
            inst.save()
            return Response(InstallationSerializer(inst).data, status=status.HTTP_200_OK)
        except (KeyError, Technician.DoesNotExist) as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=["post"], url_path="complete")
    def complete(self, request, pk=None):
        inst = self.get_object()
        try:
            equipment_items = request.data.get("equipment_items", [])
            checklist_data = request.data.get("checklist", {})
            acknowledged_by = request.data.get("acknowledged_by", "")
            created_eq = complete_installation(
                inst,
                equipment_items=equipment_items,
                checklist_data=checklist_data,
                acknowledged_by=acknowledged_by,
                user=request.user
            )
            return Response({
                "message": "Installation completed and equipment registered.",
                "installation": InstallationSerializer(inst).data,
                "equipment": EquipmentDetailSerializer(created_eq, many=True).data
            }, status=status.HTTP_200_OK)
        except (ValidationError, Product.DoesNotExist) as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)


class EquipmentLifecycleViewSet(viewsets.ModelViewSet):
    queryset = Equipment.objects.filter(is_active=True).select_related("customer", "customer_site", "product").prefetch_related("warranties").order_by("-id")
    serializer_class = EquipmentDetailSerializer
    permission_classes = [RoleBasedAccessPermission]
    allowed_roles = ["office_staff", "service_manager", "technician"]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ["status", "customer", "product"]
    search_fields = ["serial", "model", "customer__name"]

    @action(detail=False, methods=["get"], url_path=r"by-serial/(?P<serial>[^/.]+)")
    def by_serial(self, request, serial=None):
        eq = Equipment.objects.filter(serial=serial, is_active=True).first()
        if not eq:
            return Response({"error": f"No equipment found with serial '{serial}'."}, status=status.HTTP_404_NOT_FOUND)
        return Response(EquipmentDetailSerializer(eq).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["get"], url_path="history")
    def history(self, request, pk=None):
        eq = self.get_object()
        return Response({
            "equipment": EquipmentDetailSerializer(eq).data,
            "filters": EquipmentFilterSerializer(eq.filters.all(), many=True).data,
            "filter_replacements": FilterReplacementSerializer(eq.filter_replacements.all(), many=True).data,
            "service_calls": ServiceCallListSerializer(eq.service_calls.filter(is_active=True), many=True).data,
            "warranty_claims": WarrantyClaimSerializer(eq.warranty_claims.filter(is_active=True), many=True).data,
        }, status=status.HTTP_200_OK)


class EquipmentWarrantyViewSet(viewsets.ModelViewSet):
    queryset = EquipmentWarranty.objects.all().select_related("equipment", "equipment__customer", "equipment__product").order_by("-end_date")
    serializer_class = EquipmentWarrantySerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ["status", "warranty_type", "equipment"]
    search_fields = ["warranty_card_number", "equipment__serial", "equipment__customer__name"]

    @action(detail=False, methods=["get"], url_path=r"by-card/(?P<card_number>[^/]+)")
    def by_card(self, request, card_number=None):
        try:
            warranty = find_warranty_by_card(card_number)
        except ValidationError as e:
            return Response({"error": str(e)}, status=status.HTTP_404_NOT_FOUND)
        claims = WarrantyClaim.objects.filter(
            Q(warranty=warranty) | Q(equipment=warranty.equipment),
            is_active=True,
        ).select_related("equipment", "customer", "warranty").order_by("-created_at")
        return Response({
            "warranty": EquipmentWarrantySerializer(warranty).data,
            "claims": WarrantyClaimSerializer(claims, many=True).data,
        }, status=status.HTTP_200_OK)


class EquipmentReadingViewSet(viewsets.ModelViewSet):
    queryset = EquipmentReading.objects.all().select_related("equipment", "recorded_by").order_by("-reading_date")
    serializer_class = EquipmentReadingSerializer
    permission_classes = [IsAuthenticated]


# ============================================================
# 🚚 FIELD SERVICE MANAGEMENT VIEWSETS
# ============================================================

class ServiceVisitViewSet(viewsets.ModelViewSet):
    serializer_class = ServiceVisitSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = ServiceVisit.objects.all().select_related("service_call", "technician").order_by("-scheduled_date")
        if user.role == "technician" or user.is_technician:
            tech = getattr(user, "technician_profile", None)
            if tech:
                return qs.filter(technician=tech)
            return qs.none()
        return qs


class ServiceTicketActionViewSet(viewsets.ModelViewSet):
    """
    Water Purifier Field Service Tickets (/api/service-calls/)
    Enforces technician object-level restrictions and workflow state machine.
    """
    serializer_class = ServiceCallDetailSerializer
    permission_classes = [RoleBasedAccessPermission, TechnicianObjectPermission]
    allowed_roles = ["office_staff", "service_manager", "technician"]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ["status", "workflow_status", "service_category", "priority", "assigned_technician", "customer"]
    search_fields = ["call_num", "customer__name", "equipment", "problem_description"]

    def get_queryset(self):
        user = self.request.user
        qs = ServiceCall.objects.filter(is_active=True).select_related(
            "customer", "customer_site", "equipment_item", "assigned_technician"
        ).order_by("-created_at")

        if user.role == "technician" or user.is_technician:
            tech = getattr(user, "technician_profile", None)
            if tech:
                return qs.filter(assigned_technician=tech)
            return qs.none()
        return qs

    def update(self, request, *args, **kwargs):
        sc = self.get_object()
        if sc.is_locked:
            return Response({"error": "Ticket is closed and locked."}, status=status.HTTP_400_BAD_REQUEST)
        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        sc = self.get_object()
        if sc.is_locked:
            return Response({"error": "Ticket is closed and locked."}, status=status.HTTP_400_BAD_REQUEST)
        return super().partial_update(request, *args, **kwargs)

    @action(detail=True, methods=["post"], url_path="assign")
    def assign(self, request, pk=None):
        sc = self.get_object()
        try:
            tech = Technician.objects.get(pk=request.data["technician_id"])
            scheduled_date = request.data.get("scheduled_date")
            updated = assign_service_call(sc, tech, scheduled_date, user=request.user)
            return Response(ServiceCallDetailSerializer(updated).data, status=status.HTTP_200_OK)
        except (ValidationError, KeyError, Technician.DoesNotExist) as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=["post"], url_path="schedule")
    def schedule(self, request, pk=None):
        sc = self.get_object()
        if sc.is_locked:
            return Response({"error": "Ticket is closed and locked."}, status=status.HTTP_400_BAD_REQUEST)
        sc.scheduled_date = request.data.get("scheduled_date")
        sc.workflow_status = "SCHEDULED"
        sc.save()
        return Response(ServiceCallDetailSerializer(sc).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"], url_path="start")
    def start(self, request, pk=None):
        sc = self.get_object()
        tech = getattr(request.user, "technician_profile", None) or sc.assigned_technician
        if not tech:
            return Response({"error": "No technician assigned to this ticket."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            visit = start_service_visit(
                sc, tech,
                latitude=request.data.get("latitude"),
                longitude=request.data.get("longitude"),
                user=request.user
            )
            return Response(ServiceVisitSerializer(visit).data, status=status.HTTP_201_CREATED)
        except ValidationError as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=["post"], url_path="consume-part")
    def consume_part(self, request, pk=None):
        sc = self.get_object()
        try:
            product = Product.objects.get(pk=request.data["product_id"])
            tech = getattr(request.user, "technician_profile", None) or (
                Technician.objects.get(pk=request.data["technician_id"]) if request.data.get("technician_id") else sc.assigned_technician
            )
            qty = Decimal(request.data.get("quantity", 1))
            visit = ServiceVisit.objects.get(pk=request.data["visit_id"]) if request.data.get("visit_id") else None
            is_covered = bool(request.data.get("is_covered", False))

            usage = consume_part_in_service(
                sc, product, tech, qty, visit=visit, is_covered=is_covered, user=request.user
            )
            return Response(ServicePartUsageSerializer(usage).data, status=status.HTTP_201_CREATED)
        except (ValidationError, KeyError, Product.DoesNotExist, Technician.DoesNotExist) as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=["post"], url_path="resolve")
    def resolve(self, request, pk=None):
        sc = self.get_object()
        try:
            visit = ServiceVisit.objects.get(pk=request.data["visit_id"]) if request.data.get("visit_id") else sc.visits.filter(status="IN_PROGRESS").first()
            updated = resolve_service_call(
                sc,
                resolution_summary=request.data.get("resolution_summary", "Resolved"),
                input_tds=request.data.get("input_tds"),
                output_tds=request.data.get("output_tds"),
                ph_value=request.data.get("ph_value"),
                visit=visit,
                customer_acknowledged=bool(request.data.get("customer_acknowledged", False)),
                user=request.user
            )
            return Response(ServiceCallDetailSerializer(updated).data, status=status.HTTP_200_OK)
        except ValidationError as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=["post"], url_path="close")
    def close(self, request, pk=None):
        sc = self.get_object()
        try:
            closed = close_service_call(sc, user=request.user)
            return Response(ServiceCallDetailSerializer(closed).data, status=status.HTTP_200_OK)
        except PermissionDenied as e:
            return Response({"error": str(e)}, status=status.HTTP_403_FORBIDDEN)
        except ValidationError as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=["post"], url_path="feedback")
    def feedback(self, request, pk=None):
        sc = self.get_object()
        fb, _ = CustomerFeedback.objects.update_or_create(
            service_call=sc,
            defaults={
                "rating": request.data.get("rating", 5),
                "comments": request.data.get("comments", "")
            }
        )
        return Response(CustomerFeedbackSerializer(fb).data, status=status.HTTP_201_CREATED)


# ============================================================
# 🔄 MAINTENANCE, FILTER & AMC VIEWSETS
# ============================================================

class FilterTypeViewSet(viewsets.ModelViewSet):
    queryset = FilterType.objects.all().order_by("name")
    serializer_class = FilterTypeSerializer
    permission_classes = [IsAuthenticated]


class EquipmentFilterViewSet(viewsets.ModelViewSet):
    queryset = EquipmentFilter.objects.all().select_related("equipment", "filter_type", "product").order_by("next_due_date")
    serializer_class = EquipmentFilterSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ["equipment", "status"]


class FilterReplacementViewSet(viewsets.ModelViewSet):
    queryset = FilterReplacement.objects.all().select_related("equipment", "part_used", "technician").order_by("-replacement_date")
    serializer_class = FilterReplacementSerializer
    permission_classes = [IsAuthenticated]


class MaintenancePlanViewSet(viewsets.ModelViewSet):
    queryset = MaintenancePlan.objects.all().select_related("product")
    serializer_class = MaintenancePlanSerializer
    permission_classes = [IsAuthenticated]


class ServiceReminderViewSet(viewsets.ModelViewSet):
    queryset = ServiceReminder.objects.all().select_related("customer", "equipment").order_by("due_date")
    serializer_class = ServiceReminderSerializer
    permission_classes = [RoleBasedAccessPermission]
    allowed_roles = ["office_staff", "service_manager", "technician"]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ["reminder_type", "status", "customer"]


class AMCPlanViewSet(viewsets.ModelViewSet):
    queryset = AMCPlan.objects.filter(is_active=True).order_by("price")
    serializer_class = AMCPlanSerializer
    permission_classes = [IsAuthenticated]


class AMCVisitViewSet(viewsets.ModelViewSet):
    queryset = AMCVisit.objects.all().select_related("amc_contract", "equipment").order_by("scheduled_date")
    serializer_class = AMCVisitSerializer
    permission_classes = [IsAuthenticated]


class WarrantyClaimViewSet(viewsets.ModelViewSet):
    queryset = WarrantyClaim.objects.filter(is_active=True).select_related("equipment", "customer", "warranty").order_by("-created_at")
    serializer_class = WarrantyClaimSerializer
    permission_classes = [RoleBasedAccessPermission]
    allowed_roles = ["office_staff", "service_manager"]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ["status", "customer", "equipment"]
    search_fields = ["claim_number", "issue_description", "customer__name", "warranty__warranty_card_number", "equipment__serial"]

    @action(detail=False, methods=["post"], url_path="by-card")
    def create_by_card(self, request):
        card = request.data.get("warranty_card_number")
        try:
            warranty = find_warranty_by_card(card)
        except ValidationError as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)
        payload = {
            "warranty_card_number": warranty.warranty_card_number,
            "issue_description": request.data.get("issue_description", ""),
            "claim_date": request.data.get("claim_date") or timezone.now().date().isoformat(),
        }
        if request.data.get("faulty_part"):
            payload["faulty_part"] = request.data.get("faulty_part")
        if request.data.get("resolution_notes"):
            payload["resolution_notes"] = request.data.get("resolution_notes")
        serializer = WarrantyClaimSerializer(data=payload)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="approve")
    def approve(self, request, pk=None):
        claim = self.get_object()
        try:
            updated = decide_warranty_claim(
                claim, "approve", request.data.get("resolution_notes", "Approved under warranty"), user=request.user
            )
            return Response(WarrantyClaimSerializer(updated).data, status=status.HTTP_200_OK)
        except ValidationError as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=["post"], url_path="reject")
    def reject(self, request, pk=None):
        claim = self.get_object()
        try:
            updated = decide_warranty_claim(
                claim, "reject", request.data.get("resolution_notes", "Rejected"), user=request.user
            )
            return Response(WarrantyClaimSerializer(updated).data, status=status.HTTP_200_OK)
        except ValidationError as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)


# ============================================================
# 💵 FINANCE, CONVERSION, REPORTS & DASHBOARD
# ============================================================

class CreditNoteViewSet(viewsets.ModelViewSet):
    queryset = CreditNote.objects.filter(is_active=True).select_related("customer", "invoice").order_by("-id")
    serializer_class = CreditNoteSerializer
    permission_classes = [IsAccountantUser]

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class ExpenseViewSet(viewsets.ModelViewSet):
    queryset = Expense.objects.filter(is_active=True).select_related("branch", "service_call").order_by("-expense_date")
    serializer_class = ExpenseSerializer
    permission_classes = [IsAccountantUser]

    def perform_create(self, serializer):
        serializer.save(recorded_by=self.request.user)


class QuotationConversionActionView(viewsets.ViewSet):
    """Idempotent quotation to sales order conversion & renewal helpers."""
    permission_classes = [IsSalesUser]

    @action(detail=True, methods=["post"], url_path="convert-order")
    def convert_order(self, request, pk=None):
        try:
            quotation = Quotation.objects.get(pk=pk)
            so, created = convert_quotation_to_sales_order(quotation, user=request.user)
            return Response({
                "created": created,
                "message": "Sales Order created." if created else "Sales Order already exists for this quotation.",
                "sales_order": SalesOrderSerializer(so).data
            }, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)
        except (Quotation.DoesNotExist, ValidationError) as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)


class InvoicePaymentAllocationView(viewsets.ViewSet):
    permission_classes = [RoleBasedAccessPermission]
    allowed_roles = ["accountant", "office_staff"]

    @action(detail=True, methods=["post"], url_path="allocate-payment")
    def allocate_payment(self, request, pk=None):
        try:
            invoice = Invoice.objects.get(pk=pk)
            payment = record_payment_allocation(
                invoice=invoice,
                amount=Decimal(request.data["amount"]),
                method=request.data.get("method", "Cash"),
                payment_type=request.data.get("payment_type", "INVOICE_PAYMENT"),
                reference_number=request.data.get("reference_number"),
                notes=request.data.get("notes", ""),
                user=request.user
            )
            return Response(PaymentSerializer(payment).data, status=status.HTTP_201_CREATED)
        except (Invoice.DoesNotExist, ValidationError, KeyError) as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)


class AMCRenewalViewSet(viewsets.ViewSet):
    permission_classes = [IsSalesUser]

    @action(detail=True, methods=["post"], url_path="renew")
    def renew(self, request, pk=None):
        try:
            old_contract = AMCContract.objects.get(pk=pk)
            new_contract = renew_amc_contract(
                old_contract,
                new_start_date=request.data.get("start_date"),
                new_end_date=request.data.get("end_date"),
                revised_value=Decimal(request.data["revised_value"]) if request.data.get("revised_value") else None,
                user=request.user
            )
            return Response(AMCContractSerializer(new_contract).data, status=status.HTTP_201_CREATED)
        except (AMCContract.DoesNotExist, ValidationError) as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)


class ReportsViewSet(viewsets.ViewSet):
    """Real database-backed ERP reports."""
    permission_classes = [RoleBasedAccessPermission]
    allowed_roles = ["accountant", "service_manager", "inventory_manager"]

    @action(detail=False, methods=["get"], url_path="sales")
    def sales(self, request):
        orders = SalesOrder.objects.filter(is_active=True, canceled=False)
        total_revenue = orders.aggregate(total=Sum("grand_total"))["total"] or Decimal(0)
        return Response({
            "total_orders": orders.count(),
            "total_revenue": total_revenue,
            "orders": SalesOrderSerializer(orders.order_by("-doc_date")[:50], many=True).data
        })

    @action(detail=False, methods=["get"], url_path="service")
    def service(self, request):
        calls = ServiceCall.objects.filter(is_active=True)
        by_status = calls.values("workflow_status").annotate(count=Count("id"))
        by_category = calls.values("service_category").annotate(count=Count("id"))
        return Response({
            "total_tickets": calls.count(),
            "by_status": list(by_status),
            "by_category": list(by_category)
        })

    @action(detail=False, methods=["get"], url_path="inventory")
    def inventory(self, request):
        stocks = Stock.objects.all().select_related("warehouse", "product")
        low_stock_count = sum(1 for s in stocks if s.is_low_stock)
        return Response({
            "total_sku_locations": stocks.count(),
            "low_stock_count": low_stock_count,
            "items": StockSerializer(stocks, many=True).data
        })

    @action(detail=False, methods=["get"], url_path="technicians")
    def technicians(self, request):
        techs = Technician.objects.filter(is_active=True)
        data = []
        for t in techs:
            completed = ServiceCall.objects.filter(assigned_technician=t, workflow_status__in=["RESOLVED", "CLOSED"]).count()
            active = ServiceCall.objects.filter(assigned_technician=t).exclude(workflow_status__in=["RESOLVED", "CLOSED", "CANCELLED"]).count()
            data.append({
                "id": t.id,
                "code": t.code,
                "name": t.name,
                "completed_jobs": completed,
                "active_jobs": active
            })
        return Response({"technicians": data})

    @action(detail=False, methods=["get"], url_path="amc")
    def amc(self, request):
        today = timezone.now().date()
        contracts = AMCContract.objects.filter(is_active=True)
        active_count = contracts.filter(contract_status="ACTIVE", end_date__gte=today).count()
        expiring_soon = contracts.filter(contract_status="ACTIVE", end_date__range=[today, today + timezone.timedelta(days=30)]).count()
        total_value = contracts.aggregate(val=Sum("contract_value"))["val"] or Decimal(0)
        return Response({
            "total_contracts": contracts.count(),
            "active_contracts": active_count,
            "expiring_in_30_days": expiring_soon,
            "total_amc_value": total_value
        })


class ERPDashboardViewSet(viewsets.ViewSet):
    """Real database-backed ERP Dashboard Summary."""
    permission_classes = [IsAuthenticated]

    @action(detail=False, methods=["get"], url_path="summary")
    def summary(self, request):
        today = timezone.now().date()
        month_start = today.replace(day=1)

        total_customers = Customer.objects.filter(is_active=True).count()
        new_customers = Customer.objects.filter(is_active=True, created_at__date__gte=month_start).count()
        total_sales = SalesOrder.objects.filter(is_active=True, canceled=False).aggregate(total=Sum("grand_total"))["total"] or Decimal(0)
        monthly_revenue = Invoice.objects.filter(is_active=True, canceled=False, doc_date__gte=month_start).aggregate(total=Sum("grand_total"))["total"] or Decimal(0)

        pending_installations = Installation.objects.filter(is_active=True).exclude(status__in=["completed", "cancelled"]).count()
        active_equipment = Equipment.objects.filter(is_active=True, status="active").count()
        open_service_tickets = ServiceCall.objects.filter(is_active=True).exclude(workflow_status__in=["RESOLVED", "CLOSED", "CANCELLED"]).count()
        todays_visits = ServiceVisit.objects.filter(scheduled_date=today).count()

        amc_expiring_soon = AMCContract.objects.filter(
            is_active=True, contract_status="ACTIVE",
            end_date__range=[today, today + timezone.timedelta(days=30)]
        ).count()
        warranty_expiring_soon = EquipmentWarranty.objects.filter(
            status="ACTIVE",
            end_date__range=[today, today + timezone.timedelta(days=30)]
        ).count()

        stocks = Stock.objects.all()
        low_stock_items = sum(1 for s in stocks if s.is_low_stock)

        # Real Chart Data Aggregations
        from django.db.models.functions import TruncMonth
        monthly_invoices = (
            Invoice.objects.filter(is_active=True, canceled=False)
            .annotate(month=TruncMonth("doc_date"))
            .values("month")
            .annotate(revenue=Sum("grand_total"), count=Count("id"))
            .order_by("month")
        )[:6]
        monthly_revenue_chart = [
            {
                "month": item["month"].strftime("%b %Y") if item["month"] else "Unknown",
                "revenue": float(item["revenue"] or 0),
                "invoices": item["count"],
            }
            for item in monthly_invoices
        ]

        service_by_status = [
            {"status": row["workflow_status"] or "NEW", "count": row["count"]}
            for row in ServiceCall.objects.filter(is_active=True).values("workflow_status").annotate(count=Count("id"))
        ]

        service_by_category = [
            {"category": (row["service_category"] or "repair").replace("_", " ").title(), "count": row["count"]}
            for row in ServiceCall.objects.filter(is_active=True).values("service_category").annotate(count=Count("id"))
        ]

        customer_by_category = [
            {"category": (row["category"] or "individual").title(), "count": row["count"]}
            for row in Customer.objects.filter(is_active=True).values("category").annotate(count=Count("id"))
        ]

        product_by_category = [
            {"category": (row["category"] or "DOMESTIC_RO").replace("_", " ").title(), "count": row["count"]}
            for row in Product.objects.filter(is_active=True).values("category").annotate(count=Count("id"))
        ]

        technician_performance = []
        for t in Technician.objects.filter(is_active=True)[:8]:
            completed = ServiceCall.objects.filter(assigned_technician=t, workflow_status__in=["RESOLVED", "CLOSED"]).count()
            active = ServiceCall.objects.filter(assigned_technician=t).exclude(workflow_status__in=["RESOLVED", "CLOSED", "CANCELLED"]).count()
            technician_performance.append({
                "name": t.name,
                "completed": completed,
                "active": active,
            })

        return Response({
            "cards": {
                "total_customers": total_customers,
                "new_customers_this_month": new_customers,
                "total_sales": str(total_sales),
                "monthly_revenue": str(monthly_revenue),
                "pending_installations": pending_installations,
                "active_equipment": active_equipment,
                "open_service_tickets": open_service_tickets,
                "todays_service_visits": todays_visits,
                "amc_expiring_soon": amc_expiring_soon,
                "warranty_expiring_soon": warranty_expiring_soon,
                "low_stock_items": low_stock_items,
            },
            "charts": {
                "monthly_revenue": monthly_revenue_chart,
                "service_by_status": service_by_status,
                "service_by_category": service_by_category,
                "customer_by_category": customer_by_category,
                "product_by_category": product_by_category,
                "technician_performance": technician_performance,
            }
        }, status=status.HTTP_200_OK)
