from django.contrib import admin
from django.urls import path, include, re_path
from django.views.generic import TemplateView
from rest_framework.schemas import get_schema_view

urlpatterns = [
    path('admin/', admin.site.urls),
    path("api/v1/", include("crm.urls")),
    path("api/", include("crm.urls")),
    path("api/v1/schema/", get_schema_view(
        title="Water Purifier ERP API",
        description="Complete Water Purifier Sales, Installation, Inventory & Service Management ERP API",
        version="1.0.0"
    ), name="openapi-schema"),
    # Serve React Frontend for any other path (SPA support)
    re_path(r'^.*$', TemplateView.as_view(template_name='index.html')),
]
