from rest_framework import permissions


class IsSuperAdmin(permissions.BasePermission):
    """Allows access only to Super Admins or Django superusers."""

    def has_permission(self, request, view):
        return bool(
            request.user and request.user.is_authenticated and (
                request.user.is_superuser or request.user.role == 'super_admin'
            )
        )


class IsAdmin(permissions.BasePermission):
    """Allows access to Admins, Super Admins, and Django superusers."""

    def has_permission(self, request, view):
        return bool(
            request.user and request.user.is_authenticated and (
                request.user.is_superuser or request.user.role in ['super_admin', 'admin']
            )
        )


class IsSalesUser(permissions.BasePermission):
    """Allows access to Sales Executives, Office Staff, and Admins."""

    def has_permission(self, request, view):
        return bool(
            request.user and request.user.is_authenticated and (
                request.user.is_superuser or request.user.role in [
                    'super_admin', 'admin', 'sales_executive', 'office_staff'
                ]
            )
        )


class IsServiceManager(permissions.BasePermission):
    """Allows access to Service Managers, Admins, and Super Admins."""

    def has_permission(self, request, view):
        return bool(
            request.user and request.user.is_authenticated and (
                request.user.is_superuser or request.user.role in [
                    'super_admin', 'admin', 'service_manager'
                ]
            )
        )


class IsTechnicianUser(permissions.BasePermission):
    """Allows access to Technicians, Service Managers, and Admins."""

    def has_permission(self, request, view):
        return bool(
            request.user and request.user.is_authenticated and (
                request.user.is_superuser or request.user.role in [
                    'super_admin', 'admin', 'service_manager', 'technician'
                ] or request.user.is_technician
            )
        )


class IsInventoryManager(permissions.BasePermission):
    """Allows access to Inventory Managers and Admins."""

    def has_permission(self, request, view):
        return bool(
            request.user and request.user.is_authenticated and (
                request.user.is_superuser or request.user.role in [
                    'super_admin', 'admin', 'inventory_manager'
                ]
            )
        )


class IsAccountantUser(permissions.BasePermission):
    """Allows access to Accountants and Admins."""

    def has_permission(self, request, view):
        return bool(
            request.user and request.user.is_authenticated and (
                request.user.is_superuser or request.user.role in [
                    'super_admin', 'admin', 'accountant'
                ]
            )
        )


class RoleBasedAccessPermission(permissions.BasePermission):
    """
    General RBAC Permission class checking against `allowed_roles` on the view.
    """

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False

        if request.user.is_superuser or request.user.role in ['super_admin', 'admin']:
            return True

        allowed_roles = getattr(view, 'allowed_roles', None)
        if allowed_roles is None:
            return True

        return request.user.role in allowed_roles


class TechnicianObjectPermission(permissions.BasePermission):
    """
    Object-level permission: Technicians can only view and update their own assigned jobs.
    """

    def has_object_permission(self, request, view, obj):
        user = request.user
        if not user or not user.is_authenticated:
            return False

        if user.is_superuser or user.role in ['super_admin', 'admin', 'service_manager']:
            return True

        if user.role == 'technician' or user.is_technician:
            tech_profile = getattr(user, 'technician_profile', None)
            # Check if obj is directly linked to technician
            if hasattr(obj, 'technician'):
                if tech_profile and obj.technician == tech_profile:
                    return True
                if str(obj.technician) == user.username or str(obj.technician) == user.get_full_name():
                    return True

            if hasattr(obj, 'assigned_technician'):
                if tech_profile and obj.assigned_technician == tech_profile:
                    return True
                if obj.assigned_technician == user:
                    return True

            return False

        return True
