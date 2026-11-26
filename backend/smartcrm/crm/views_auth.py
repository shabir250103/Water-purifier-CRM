from django.contrib.auth import authenticate, get_user_model
from rest_framework import generics, permissions, status, viewsets, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework.exceptions import PermissionDenied
from django_filters.rest_framework import DjangoFilterBackend

from .models import Company, Branch, AuditLog
from .serializers import (
    LoginSerializer, CreateUserSerializer, CompanySerializer,
    BranchSerializer, AuditLogSerializer, UserProfileSerializer,
    UserManagementSerializer, PasswordChangeSerializer
)
from .permissions import IsAdmin, IsSuperAdmin

User = get_user_model()


def get_client_ip(request):
    """Utility to safely retrieve client IP address."""
    x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded_for:
        return x_forwarded_for.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR')


# ============================================================
# 🔐 AUTHENTICATION AND TOKEN MANAGEMENT
# ============================================================

class LoginView(generics.GenericAPIView):
    """
    User Login (JWT)
    - Accepts username & password
    - Returns access and refresh tokens, user role and permissions
    - Logs audit trail
    """
    serializer_class = LoginSerializer
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response(
            {"detail": "Use POST with username and password to log in."},
            status=status.HTTP_200_OK
        )

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        username = serializer.validated_data["username"]
        password = serializer.validated_data["password"]
        user = authenticate(username=username, password=password)

        if not user:
            return Response(
                {"error": "Invalid username or password."},
                status=status.HTTP_401_UNAUTHORIZED
            )

        if not user.is_active:
            return Response(
                {"error": "This account is inactive. Please contact your administrator."},
                status=status.HTTP_403_FORBIDDEN
            )

        # Audit Log
        AuditLog.objects.create(
            user=user,
            action="LOGIN",
            model_name="User",
            object_id=str(user.id),
            ip_address=get_client_ip(request),
            details={"method": "jwt_login", "role": user.role}
        )

        refresh = RefreshToken.for_user(user)
        tech_profile = getattr(user, 'technician_profile', None)

        return Response({
            "message": "Login successful",
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "user": {
                "id": user.id,
                "username": user.username,
                "email": user.email,
                "first_name": user.first_name,
                "last_name": user.last_name,
                "role": user.role,
                "role_display": user.get_role_display(),
                "phone": user.phone,
                "branch_id": user.branch_id,
                "branch_name": user.branch.name if user.branch else None,
                "is_technician": user.is_technician or user.role == User.ROLE_TECHNICIAN,
                "technician_id": tech_profile.id if tech_profile else None,
            }
        }, status=status.HTTP_200_OK)


class AdminSigninView(generics.GenericAPIView):
    """
    Admin-only Login
    - Checks if the authenticated user is an admin or super admin
    - Returns JWT tokens
    """
    serializer_class = LoginSerializer
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        username = request.data.get("username")
        password = request.data.get("password")
        user = authenticate(username=username, password=password)

        if not user:
            return Response(
                {"error": "Invalid username or password."},
                status=status.HTTP_401_UNAUTHORIZED
            )

        if not user.is_active:
            return Response(
                {"error": "This account is inactive."},
                status=status.HTTP_403_FORBIDDEN
            )

        if not (user.is_superuser or user.role in [User.ROLE_SUPER_ADMIN, User.ROLE_ADMIN]):
            return Response(
                {"error": "Access denied. Only administrators can sign in here."},
                status=status.HTTP_403_FORBIDDEN
            )

        AuditLog.objects.create(
            user=user,
            action="LOGIN",
            model_name="User",
            object_id=str(user.id),
            ip_address=get_client_ip(request),
            details={"method": "admin_signin", "role": user.role}
        )

        refresh = RefreshToken.for_user(user)
        return Response({
            "message": "Admin login successful",
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "user": {
                "id": user.id,
                "username": user.username,
                "email": user.email,
                "first_name": user.first_name,
                "last_name": user.last_name,
                "role": user.role,
                "role_display": user.get_role_display(),
            }
        }, status=status.HTTP_200_OK)


class AdminSignupView(generics.CreateAPIView):
    """
    Admin Signup
    - Creates an initial admin/superuser account
    """
    serializer_class = CreateUserSerializer
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        # Allow signup if no users exist or requester is super admin
        if User.objects.filter(is_superuser=True).exists() and not (
            request.user and request.user.is_authenticated and request.user.is_superuser
        ):
            return Response(
                {"error": "Admin account already exists. Please log in or ask an existing administrator."},
                status=status.HTTP_403_FORBIDDEN
            )

        data = request.data.copy()
        data["role"] = User.ROLE_ADMIN
        serializer = self.get_serializer(data=data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save(is_staff=True, is_superuser=True)

        return Response({
            "message": "Admin account created successfully!",
            "user": {
                "id": user.id,
                "username": user.username,
                "email": user.email,
                "role": user.role
            }
        }, status=status.HTTP_201_CREATED)


class CreateUserView(generics.CreateAPIView):
    """
    Legacy endpoint for admin creating normal users.
    """
    serializer_class = CreateUserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def perform_create(self, serializer):
        user = self.request.user
        if not user.is_superuser and user.role not in [User.ROLE_SUPER_ADMIN, User.ROLE_ADMIN]:
            raise PermissionDenied("Only administrators can create new users.")
        serializer.save()


class UserProfileView(generics.RetrieveUpdateAPIView):
    """
    Current Authenticated User Profile (`/api/auth/me/`)
    - GET: view user info
    - PATCH/PUT: update personal details
    """
    serializer_class = UserProfileSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user


class ChangePasswordView(generics.GenericAPIView):
    """
    Change password for logged-in user (`/api/auth/change-password/`)
    """
    serializer_class = PasswordChangeSerializer
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = self.get_serializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = request.user
        user.set_password(serializer.validated_data["new_password"])
        user.save()

        AuditLog.objects.create(
            user=user,
            action="UPDATE",
            model_name="User",
            object_id=str(user.id),
            ip_address=get_client_ip(request),
            details={"action": "password_changed"}
        )

        return Response({"message": "Password changed successfully."}, status=status.HTTP_200_OK)


# ============================================================
# 👥 USER MANAGEMENT VIEWSET (Admin / Super Admin Only)
# ============================================================

class UserViewSet(viewsets.ModelViewSet):
    """
    Complete User Management for Admins:
    - List, retrieve, create, update, soft-deactivate users
    - Assign roles and branches
    """
    queryset = User.objects.all().order_by("-date_joined")
    serializer_class = UserManagementSerializer
    permission_classes = [IsAdmin]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ["role", "is_active", "branch", "is_technician"]
    search_fields = ["username", "email", "first_name", "last_name", "phone"]
    ordering_fields = ["username", "date_joined", "role"]

    def perform_create(self, serializer):
        user = serializer.save()
        AuditLog.objects.create(
            user=self.request.user,
            action="CREATE",
            model_name="User",
            object_id=str(user.id),
            ip_address=get_client_ip(self.request),
            details={"username": user.username, "role": user.role}
        )

    def perform_update(self, serializer):
        user = serializer.save()
        AuditLog.objects.create(
            user=self.request.user,
            action="UPDATE",
            model_name="User",
            object_id=str(user.id),
            ip_address=get_client_ip(self.request),
            details={"username": user.username, "role": user.role, "is_active": user.is_active}
        )

    @action(detail=True, methods=["post"])
    def toggle_active(self, request, pk=None):
        """Quickly activate or deactivate a user account."""
        user = self.get_object()
        user.is_active = not user.is_active
        user.save()
        status_str = "activated" if user.is_active else "deactivated"

        AuditLog.objects.create(
            user=request.user,
            action="STATUS_CHANGE",
            model_name="User",
            object_id=str(user.id),
            ip_address=get_client_ip(request),
            details={"status": status_str}
        )

        return Response({
            "message": f"User {user.username} successfully {status_str}.",
            "is_active": user.is_active
        }, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"])
    def reset_password(self, request, pk=None):
        """Admin resets a user's password."""
        user = self.get_object()
        new_password = request.data.get("password")
        if not new_password or len(new_password) < 6:
            return Response(
                {"error": "Password must be at least 6 characters."},
                status=status.HTTP_400_BAD_REQUEST
            )
        user.set_password(new_password)
        user.save()

        AuditLog.objects.create(
            user=request.user,
            action="UPDATE",
            model_name="User",
            object_id=str(user.id),
            ip_address=get_client_ip(request),
            details={"action": "admin_password_reset"}
        )

        return Response({"message": f"Password for {user.username} reset successfully."}, status=status.HTTP_200_OK)


# ============================================================
# 🏢 BRANCH MANAGEMENT
# ============================================================

class BranchViewSet(viewsets.ModelViewSet):
    """
    CRUD operations for company branches.
    """
    queryset = Branch.objects.filter(is_active=True).order_by("name")
    serializer_class = BranchSerializer
    permission_classes = [permissions.IsAuthenticated]
    filter_backends = [filters.SearchFilter]
    search_fields = ["name", "code", "city", "state"]

    def perform_create(self, serializer):
        if not (self.request.user.is_superuser or self.request.user.role in [User.ROLE_SUPER_ADMIN, User.ROLE_ADMIN]):
            raise PermissionDenied("Only administrators can add branches.")
        serializer.save()

    def perform_update(self, serializer):
        if not (self.request.user.is_superuser or self.request.user.role in [User.ROLE_SUPER_ADMIN, User.ROLE_ADMIN]):
            raise PermissionDenied("Only administrators can edit branches.")
        serializer.save()

    def perform_destroy(self, instance):
        if not (self.request.user.is_superuser or self.request.user.role in [User.ROLE_SUPER_ADMIN, User.ROLE_ADMIN]):
            raise PermissionDenied("Only administrators can delete branches.")
        instance.is_active = False
        instance.save()


# ============================================================
# 📜 AUDIT LOGS (Admin Only)
# ============================================================

class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Read-only audit log viewer for administrators.
    """
    queryset = AuditLog.objects.all().select_related("user")
    serializer_class = AuditLogSerializer
    permission_classes = [IsAdmin]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ["action", "model_name", "user"]
    search_fields = ["model_name", "object_id", "user__username", "action"]
    ordering_fields = ["timestamp", "action"]


# ============================================================
# 🏢 COMPANY MANAGEMENT (Admin Only)
# ============================================================

class CompanyViewSet(viewsets.ModelViewSet):
    """
    CRUD operations for company details
    - Only admins can create or update
    - All authenticated users can read
    """
    queryset = Company.objects.all()
    serializer_class = CompanySerializer
    permission_classes = [permissions.IsAuthenticated]

    def perform_create(self, serializer):
        user = self.request.user
        if not (user.is_superuser or user.role in [User.ROLE_SUPER_ADMIN, User.ROLE_ADMIN]):
            raise PermissionDenied("Only admin can add company details.")
        serializer.save()

    def perform_update(self, serializer):
        user = self.request.user
        if not (user.is_superuser or user.role in [User.ROLE_SUPER_ADMIN, User.ROLE_ADMIN]):
            raise PermissionDenied("Only admin can update company details.")
        serializer.save()

    def perform_destroy(self, instance):
        user = self.request.user
        if not (user.is_superuser or user.role in [User.ROLE_SUPER_ADMIN, User.ROLE_ADMIN]):
            raise PermissionDenied("Only admin can delete company details.")
        instance.delete()
