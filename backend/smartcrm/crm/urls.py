from rest_framework import routers
from django.urls import path, include
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    CustomerViewSet, CustomerSiteViewSet, ProductViewSet,
    PurifierSpecificationViewSet, ProductComponentViewSet,
    WaterQualityTestViewSet, InquiryViewSet, LeadViewSet,
    QuotationViewSet, SalesOrderViewSet, InvoiceViewSet, PaymentViewSet,
    TechnicianViewSet, TechnicianScheduleViewSet,
    AMCContractViewSet, NotificationViewSet, DashboardViewSet
)
from .views_auth import (
    LoginView, AdminSigninView, AdminSignupView, CreateUserView,
    CompanyViewSet, UserProfileView, ChangePasswordView,
    UserViewSet, BranchViewSet, AuditLogViewSet
)
from .views_import import CustomerBulkImportView
from .views_erp import (
    SupplierViewSet, WarehouseViewSet, PurchaseOrderViewSet,
    StockViewSet, TechnicianStockViewSet, StockMovementViewSet,
    StockTransferViewSet, StockAdjustmentViewSet,
    InstallationViewSet, EquipmentLifecycleViewSet,
    EquipmentWarrantyViewSet, EquipmentReadingViewSet,
    ServiceVisitViewSet, ServiceTicketActionViewSet,
    FilterTypeViewSet, EquipmentFilterViewSet, FilterReplacementViewSet,
    MaintenancePlanViewSet, ServiceReminderViewSet,
    AMCPlanViewSet, AMCVisitViewSet, WarrantyClaimViewSet,
    CreditNoteViewSet, ExpenseViewSet,
    QuotationConversionActionView, InvoicePaymentAllocationView,
    AMCRenewalViewSet, ReportsViewSet, ERPDashboardViewSet
)

router = routers.DefaultRouter()

# Auth & System
router.register(r'users', UserViewSet, basename='users')
router.register(r'branches', BranchViewSet, basename='branches')
router.register(r'audit-logs', AuditLogViewSet, basename='audit-logs')
router.register(r'company', CompanyViewSet)
router.register(r'notifications', NotificationViewSet, basename='notifications')

# Customer, Site, Water Quality & Product
router.register(r'customers', CustomerViewSet)
router.register(r'customer-sites', CustomerSiteViewSet, basename='customer-sites')
router.register(r'water-tests', WaterQualityTestViewSet, basename='water-tests')
router.register(r'products', ProductViewSet)
router.register(r'product-specifications', PurifierSpecificationViewSet, basename='product-specifications')
router.register(r'product-components', ProductComponentViewSet, basename='product-components')

# Sales Pipeline
router.register(r'leads', LeadViewSet)
router.register(r'enquiries', InquiryViewSet)
router.register(r'quotations', QuotationViewSet)
router.register(r'sales-orders', SalesOrderViewSet)

# Inventory & Purchasing
router.register(r'suppliers', SupplierViewSet, basename='suppliers')
router.register(r'warehouses', WarehouseViewSet, basename='warehouses')
router.register(r'purchase-orders', PurchaseOrderViewSet, basename='purchase-orders')
router.register(r'inventory/stock', StockViewSet, basename='inventory-stock')
router.register(r'inventory/movements', StockMovementViewSet, basename='inventory-movements')
router.register(r'inventory/transfers', StockTransferViewSet, basename='inventory-transfers')
router.register(r'inventory/adjustments', StockAdjustmentViewSet, basename='inventory-adjustments')
router.register(r'technician-stock', TechnicianStockViewSet, basename='technician-stock')

# Delivery, Installation & Equipment
router.register(r'installations', InstallationViewSet, basename='installations')
router.register(r'equipment', EquipmentLifecycleViewSet, basename='equipment')
router.register(r'equipment-warranties', EquipmentWarrantyViewSet, basename='equipment-warranties')
router.register(r'equipment-readings', EquipmentReadingViewSet, basename='equipment-readings')

# Field Service Management
router.register(r'service-calls', ServiceTicketActionViewSet, basename='service-calls')
router.register(r'servicecalls', ServiceTicketActionViewSet, basename='servicecalls-legacy')
router.register(r'service-visits', ServiceVisitViewSet, basename='service-visits')
router.register(r'technicians', TechnicianViewSet)
router.register(r'technician-schedules', TechnicianScheduleViewSet)

# Maintenance, Filters & AMC
router.register(r'filter-types', FilterTypeViewSet, basename='filter-types')
router.register(r'equipment-filters', EquipmentFilterViewSet, basename='equipment-filters')
router.register(r'filter-replacements', FilterReplacementViewSet, basename='filter-replacements')
router.register(r'maintenance-plans', MaintenancePlanViewSet, basename='maintenance-plans')
router.register(r'service-reminders', ServiceReminderViewSet, basename='service-reminders')
router.register(r'amc-plans', AMCPlanViewSet, basename='amc-plans')
router.register(r'amc-contracts', AMCContractViewSet)
router.register(r'amc-visits', AMCVisitViewSet, basename='amc-visits')
router.register(r'warranty-claims', WarrantyClaimViewSet, basename='warranty-claims')

# Finance, Reports & Dashboard
router.register(r'invoices', InvoiceViewSet)
router.register(r'payments', PaymentViewSet)
router.register(r'credit-notes', CreditNoteViewSet, basename='credit-notes')
router.register(r'expenses', ExpenseViewSet, basename='expenses')
router.register(r'reports', ReportsViewSet, basename='reports')
router.register(r'dashboard', ERPDashboardViewSet, basename='erp-dashboard')
router.register(r'dashboard-legacy', DashboardViewSet, basename='dashboard-legacy')

urlpatterns = [
    # Auth endpoints
    path("auth/login/", LoginView.as_view(), name="auth_login"),
    path("auth/refresh/", TokenRefreshView.as_view(), name="auth_token_refresh"),
    path("auth/me/", UserProfileView.as_view(), name="auth_me"),
    path("auth/change-password/", ChangePasswordView.as_view(), name="auth_change_password"),

    # Legacy auth paths
    path("login/", LoginView.as_view(), name="login"),
    path("token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("admin/signin/", AdminSigninView.as_view(), name="admin_signin"),
    path("admin/signup/", AdminSignupView.as_view(), name="admin_signup"),
    path("create-user/", CreateUserView.as_view(), name="create_user"),

    # Explicit Service Layer Business Actions
    path("quotations/<int:pk>/convert-order/", QuotationConversionActionView.as_view({"post": "convert_order"}), name="quotation_convert_order"),
    path("invoices/<int:pk>/allocate-payment/", InvoicePaymentAllocationView.as_view({"post": "allocate_payment"}), name="invoice_allocate_payment"),
    path("amc-contracts/<int:pk>/renew/", AMCRenewalViewSet.as_view({"post": "renew"}), name="amc_renew"),

    # Customer bulk import
    path("customers/import/", CustomerBulkImportView.as_view(), name="customer_bulk_import"),

    # Router endpoints
    path("", include(router.urls)),
]
