from django.contrib import admin
from django.conf import settings
from django.urls import path, include, re_path
from django.views.generic import TemplateView
from django.views.static import serve
from rest_framework.schemas import get_schema_view

FRONTEND_DIST_DIR = (
    settings.BASE_DIR / "frontend" / "dist"
    if getattr(settings, "FROZEN", False)
    else settings.BASE_DIR.parent.parent / "frontend" / "dist"
)

urlpatterns = [
    path('admin/', admin.site.urls),
    path("api/v1/", include("crm.urls")),
    path("api/", include("crm.urls")),
    path("api/v1/schema/", get_schema_view(
        title="Water Purifier ERP API",
        description="Complete Water Purifier Sales, Installation, Inventory & Service Management ERP API",
        version="1.0.0"
    ), name="openapi-schema"),
    # Serve Vite compiled assets directly
    re_path(r'^assets/(?P<path>.*)$', serve, {'document_root': FRONTEND_DIST_DIR / 'assets'}),
    re_path(r'^(?P<path>vite\.svg)$', serve, {'document_root': FRONTEND_DIST_DIR}),
    # Serve React Frontend for any other path (SPA support)
    re_path(r'^.*$', TemplateView.as_view(template_name='index.html')),
]
