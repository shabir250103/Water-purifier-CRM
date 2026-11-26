from rest_framework import routers
from django.urls import path, include
from rest_framework_simplejwt.views import TokenRefreshView

from .views import *
from .views_auth import (
    LoginView, AdminSigninView, AdminSignupView, CreateUserView,
    CompanyViewSet, UserProfileView, ChangePasswordView,
    UserViewSet, BranchViewSet, AuditLogViewSet
)
from .views_import import CustomerBulkImportView

router = routers.DefaultRouter()
router.register(r'users', UserViewSet, basename='users')
router.register(r'branches', BranchViewSet, basename='branches')
router.register(r'audit-logs', AuditLogViewSet, basename='audit-logs')
router.register(r'customers', CustomerViewSet)
router.register(r'customer-sites', CustomerSiteViewSet, basename='customer-sites')
router.register(r'water-tests', WaterQualityTestViewSet, basename='water-tests')
router.register(r'products', ProductViewSet)
router.register(r'product-specifications', PurifierSpecificationViewSet, basename='product-specifications')
router.register(r'product-components', ProductComponentViewSet, basename='product-components')
router.register(r'enquiries', InquiryViewSet)
router.register(r'leads', LeadViewSet)
router.register(r'quotations', QuotationViewSet)
router.register(r'sales-orders', SalesOrderViewSet)
router.register(r'invoices', InvoiceViewSet)
router.register(r'payments', PaymentViewSet)
router.register(r'servicecalls', ServiceCallViewSet)
router.register(r'technicians', TechnicianViewSet)
router.register(r'technician-schedules', TechnicianScheduleViewSet)
router.register(r'equipment', EquipmentViewSet)
router.register(r'amc-contracts', AMCContractViewSet)
router.register(r'company', CompanyViewSet)
router.register(r'notifications', NotificationViewSet, basename='notifications')
router.register(r'dashboard', DashboardViewSet, basename='dashboard')

urlpatterns = [
    # Auth v1 / standard endpoints
    path("auth/login/", LoginView.as_view(), name="auth_login"),
    path("auth/refresh/", TokenRefreshView.as_view(), name="auth_token_refresh"),
    path("auth/me/", UserProfileView.as_view(), name="auth_me"),
    path("auth/change-password/", ChangePasswordView.as_view(), name="auth_change_password"),

    # Legacy auth paths for backward compatibility
    path("login/", LoginView.as_view(), name="login"),
    path("token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("admin/signin/", AdminSigninView.as_view(), name="admin_signin"),
    path("admin/signup/", AdminSignupView.as_view(), name="admin_signup"),
    path("create-user/", CreateUserView.as_view(), name="create_user"),

    # Customer bulk import
    path("customers/import/", CustomerBulkImportView.as_view(), name="customer_bulk_import"),

    # Router endpoints
    path("", include(router.urls)),
]
