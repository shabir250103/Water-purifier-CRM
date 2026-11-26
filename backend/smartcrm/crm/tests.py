from django.test import TestCase
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework import status

from .models import (
    Branch, AuditLog, Technician, Customer, CustomerSite,
    WaterQualityTest, Product, PurifierSpecification, ProductComponent
)

User = get_user_model()


class Phase1FoundationTests(TestCase):
    """
    Automated test suite for Phase 1: Authentication, RBAC (8 roles), User Management,
    Branch restrictions, Audit logs, and Permissions.
    """

    def setUp(self):
        self.client = APIClient()

        # Create branches
        self.branch_hq = Branch.objects.create(name="Central Branch", code="HQ-001", city="Mumbai")
        self.branch_north = Branch.objects.create(name="North Hub", code="NORTH-001", city="Delhi")

        # Create users for all 8 roles
        self.super_admin = User.objects.create_superuser(
            username="superadmin", email="super@erp.com", password="password123",
            role=User.ROLE_SUPER_ADMIN, branch=self.branch_hq
        )
        self.admin = User.objects.create_user(
            username="adminuser", email="admin@erp.com", password="password123",
            role=User.ROLE_ADMIN, is_staff=True, branch=self.branch_hq
        )
        self.sales = User.objects.create_user(
            username="salesuser", email="sales@erp.com", password="password123",
            role=User.ROLE_SALES_EXECUTIVE, branch=self.branch_hq
        )
        self.office = User.objects.create_user(
            username="officeuser", email="office@erp.com", password="password123",
            role=User.ROLE_OFFICE_STAFF, branch=self.branch_hq
        )
        self.inventory = User.objects.create_user(
            username="inventoryuser", email="inv@erp.com", password="password123",
            role=User.ROLE_INVENTORY_MANAGER, branch=self.branch_hq
        )
        self.service_mgr = User.objects.create_user(
            username="servicemgr", email="sm@erp.com", password="password123",
            role=User.ROLE_SERVICE_MANAGER, branch=self.branch_hq
        )
        self.tech_user = User.objects.create_user(
            username="techuser", email="tech@erp.com", password="password123",
            role=User.ROLE_TECHNICIAN, is_technician=True, branch=self.branch_hq
        )
        self.tech_profile = Technician.objects.create(
            user=self.tech_user, branch=self.branch_hq, code="TECH-001",
            name="John Tech", phone="9876543210"
        )
        self.accountant = User.objects.create_user(
            username="accountantuser", email="acc@erp.com", password="password123",
            role=User.ROLE_ACCOUNTANT, branch=self.branch_hq
        )

    def test_all_8_roles_created_and_verified(self):
        """Verify that all 8 business roles are supported and correctly identified."""
        self.assertTrue(self.super_admin.is_admin_user)
        self.assertTrue(self.admin.is_admin_user)
        self.assertTrue(self.sales.is_sales_user)
        self.assertTrue(self.office.is_sales_user)
        self.assertTrue(self.inventory.is_inventory_user)
        self.assertTrue(self.service_mgr.is_service_manager_user)
        self.assertTrue(self.tech_user.is_service_user)
        self.assertTrue(self.accountant.is_accountant_user)

    def test_jwt_login_successful_and_audit_logged(self):
        """Verify JWT login returns access and refresh tokens, user info, and creates an AuditLog."""
        response = self.client.post("/api/auth/login/", {
            "username": "adminuser",
            "password": "password123"
        }, format="json")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)
        self.assertEqual(response.data["user"]["role"], User.ROLE_ADMIN)

        # Check AuditLog was generated
        log = AuditLog.objects.filter(user=self.admin, action="LOGIN").first()
        self.assertIsNotNone(log)
        self.assertEqual(log.model_name, "User")

    def test_auth_me_profile_endpoint(self):
        """Verify /api/auth/me/ returns authenticated user's profile and technician profile if linked."""
        self.client.force_authenticate(user=self.tech_user)
        response = self.client.get("/api/auth/me/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["username"], "techuser")
        self.assertEqual(response.data["role"], User.ROLE_TECHNICIAN)
        self.assertEqual(response.data["technician_id"], self.tech_profile.id)
        self.assertEqual(response.data["branch_name"], "Central Branch")

    def test_admin_user_management_crud(self):
        """Verify Admins can create and manage users, while non-admins are blocked."""
        # Authenticate as Admin
        self.client.force_authenticate(user=self.admin)
        create_res = self.client.post("/api/users/", {
            "username": "newstaff",
            "email": "newstaff@erp.com",
            "password": "securepassword123",
            "role": User.ROLE_OFFICE_STAFF,
            "branch": self.branch_hq.id
        }, format="json")
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        new_user_id = create_res.data["id"]

        # Toggle activation
        toggle_res = self.client.post(f"/api/users/{new_user_id}/toggle_active/")
        self.assertEqual(toggle_res.status_code, status.HTTP_200_OK)
        self.assertFalse(toggle_res.data["is_active"])

        # Non-admin attempt (Sales executive)
        self.client.force_authenticate(user=self.sales)
        forbidden_res = self.client.get("/api/users/")
        self.assertEqual(forbidden_res.status_code, status.HTTP_403_FORBIDDEN)

    def test_change_password(self):
        """Verify users can change their password with validation."""
        self.client.force_authenticate(user=self.sales)

        # Wrong old password
        bad_res = self.client.post("/api/auth/change-password/", {
            "old_password": "wrongpassword",
            "new_password": "brandnewpassword123"
        }, format="json")
        self.assertEqual(bad_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Correct old password
        good_res = self.client.post("/api/auth/change-password/", {
            "old_password": "password123",
            "new_password": "brandnewpassword123"
        }, format="json")
        self.assertEqual(good_res.status_code, status.HTTP_200_OK)

        # Verify new password allows login
        self.client.logout()
        login_res = self.client.post("/api/auth/login/", {
            "username": "salesuser",
            "password": "brandnewpassword123"
        }, format="json")
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)

    def test_branch_management(self):
        """Verify branch listing for authenticated users and admin-only creation."""
        self.client.force_authenticate(user=self.admin)
        res = self.client.post("/api/branches/", {
            "name": "South Regional Depot",
            "code": "SOUTH-001",
            "city": "Chennai"
        }, format="json")
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)

        # Sales user can read branches
        self.client.force_authenticate(user=self.sales)
        list_res = self.client.get("/api/branches/")
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(list_res.data), 3)

    def test_audit_logs_restricted_to_admin(self):
        """Verify audit log viewing is restricted to admin/super admin."""
        # Non-admin
        self.client.force_authenticate(user=self.tech_user)
        tech_res = self.client.get("/api/audit-logs/")
        self.assertEqual(tech_res.status_code, status.HTTP_403_FORBIDDEN)

        # Admin
        self.client.force_authenticate(user=self.admin)
        admin_res = self.client.get("/api/audit-logs/")
        self.assertEqual(admin_res.status_code, status.HTTP_200_OK)


class Phase2CustomerAndProductTests(TestCase):
    """
    Automated test suite for Phase 2:
    - Customer management with categories & multi-site support
    - Water quality testing & recommendation engine
    - Water purifier product catalogue & specifications
    - Bill of Materials / spare parts components
    - Customer 360 history
    """

    def setUp(self):
        self.client = APIClient()
        self.branch = Branch.objects.create(name="Bangalore Hub", code="BLR-001", city="Bangalore")

        self.admin = User.objects.create_user(
            username="admin2", email="admin2@erp.com", password="password123",
            role=User.ROLE_ADMIN, is_staff=True, branch=self.branch
        )
        self.sales = User.objects.create_user(
            username="sales2", email="sales2@erp.com", password="password123",
            role=User.ROLE_SALES_EXECUTIVE, branch=self.branch
        )
        self.client.force_authenticate(user=self.sales)

    def test_customer_creation_with_category_and_site(self):
        """Verify customer creation with category and multiple installation sites."""
        # 1. Create customer
        res = self.client.post("/api/customers/", {
            "name": "Manipal Hospital",
            "contact_person": "Dr. Rajesh Sharma",
            "phone": "9845012345",
            "alt_phone": "080-23456789",
            "email": "procurement@manipal.org",
            "gstin": "29ABCDE1234F1Z5",
            "category": "hospital",
            "source": "Referral",
            "city": "Bangalore",
            "state": "Karnataka",
            "branch": self.branch.id
        }, format="json")

        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        customer_id = res.data["id"]
        self.assertEqual(res.data["category"], "hospital")

        # 2. Add multiple sites to customer
        site1_res = self.client.post(f"/api/customers/{customer_id}/sites/", {
            "site_name": "Dialysis Ward - Block B",
            "contact_person": "Sister Philomena",
            "contact_number": "9845012346",
            "address": "Floor 2, Dialysis Department",
            "city": "Bangalore",
            "state": "Karnataka",
            "pincode": "560001",
            "water_source": "borewell",
            "is_primary": True
        }, format="json")
        self.assertEqual(site1_res.status_code, status.HTTP_201_CREATED)

        site2_res = self.client.post(f"/api/customers/{customer_id}/sites/", {
            "site_name": "Main Canteen Kitchen",
            "contact_person": "Ramesh Chef",
            "contact_number": "9845012347",
            "address": "Basement Kitchen Area",
            "city": "Bangalore",
            "state": "Karnataka",
            "pincode": "560001",
            "water_source": "corporation",
            "is_primary": False
        }, format="json")
        self.assertEqual(site2_res.status_code, status.HTTP_201_CREATED)

        # 3. Retrieve customer sites
        sites_res = self.client.get(f"/api/customers/{customer_id}/sites/")
        self.assertEqual(sites_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(sites_res.data), 2)

        # 4. Check customer detail shows sites count
        detail_res = self.client.get(f"/api/customers/{customer_id}/")
        self.assertEqual(detail_res.status_code, status.HTTP_200_OK)
        self.assertEqual(detail_res.data["sites_count"], 2)

    def test_water_quality_test_and_recommendation_engine(self):
        """Verify water testing readings and automated technical recommendations."""
        customer = Customer.objects.create(
            name="Apex Tech Park", phone="9123456789", category="office"
        )
        site = CustomerSite.objects.create(
            customer=customer, site_name="Cafeteria", water_source="borewell"
        )

        # Test Case A: High TDS (1200 ppm) -> should recommend RO_UV_UF
        test_high = WaterQualityTest.objects.create(
            customer=customer,
            customer_site=site,
            water_source="borewell",
            input_tds=1200,
            ph_value=7.4,
            hardness=280,
            tested_by=self.sales
        )
        self.assertEqual(test_high.recommended_technology, "RO_UV_UF")
        self.assertIn("WQT-", test_high.test_code)

        # Test Case B: Low TDS (120 ppm) -> should recommend UV
        test_low = WaterQualityTest.objects.create(
            customer=customer,
            customer_site=site,
            water_source="corporation",
            input_tds=120,
            ph_value=7.1,
            hardness=60,
            tested_by=self.sales
        )
        self.assertEqual(test_low.recommended_technology, "UV")

        # Test Case C: Recommendation API endpoint
        rec_res = self.client.get(f"/api/water-tests/{test_high.id}/recommendation/")
        self.assertEqual(rec_res.status_code, status.HTTP_200_OK)
        self.assertEqual(rec_res.data["recommended_technology"], "RO_UV_UF")
        self.assertIn("matching_products", rec_res.data)

    def test_product_catalogue_specifications_and_bom(self):
        """Verify purifier product creation, technical specifications, and Bill of Materials (BOM)."""
        # 1. Create Purifier Product
        purifier_res = self.client.post("/api/products/", {
            "product_code": "PROD-RO-50LPH",
            "name": "Aquamax Commercial 50 LPH RO",
            "brand": "Aquamax",
            "category": "COMMERCIAL_RO",
            "product_type": "PURIFIER",
            "cost_price": "22000.00",
            "price": "35000.00",
            "gst_rate": "18.00",
            "warranty_months": 12,
            "hsn_code": "84212190"
        }, format="json")
        self.assertEqual(purifier_res.status_code, status.HTTP_201_CREATED)
        purifier_id = purifier_res.data["id"]

        # 2. Attach Technical Specifications
        spec_res = self.client.post(f"/api/products/{purifier_id}/specifications/", {
            "purification_technology": "RO + UV + TDS Controller",
            "storage_capacity_litres": "25.00",
            "purification_rate_lph": "50.00",
            "membrane_type": "2x 100 GPD Dow Filmtec",
            "filter_stages": 6,
            "max_input_tds_ppm": 2500,
            "power_consumption_watts": "120W",
            "installation_type": "Wall / Floor Stand"
        }, format="json")
        self.assertEqual(spec_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(spec_res.data["purification_rate_lph"], "50.00")

        # 3. Create Spare Part / Consumable Component
        filter_res = self.client.post("/api/products/", {
            "product_code": "PART-SED-20",
            "name": "20-inch Jumbo Sediment Filter 5 Micron",
            "brand": "Aquamax Spares",
            "category": "SEDIMENT_FILTER",
            "product_type": "CONSUMABLE",
            "cost_price": "450.00",
            "price": "850.00",
            "gst_rate": "18.00",
            "hsn_code": "84219900"
        }, format="json")
        self.assertEqual(filter_res.status_code, status.HTTP_201_CREATED)
        filter_id = filter_res.data["id"]

        # 4. Associate Spare Part to Purifier BOM
        bom_res = self.client.post(f"/api/products/{purifier_id}/components/", {
            "component": filter_id,
            "quantity": 2,
            "replacement_interval_months": 6,
            "is_mandatory": True,
            "notes": "Replace every 6 months or when input pressure drops"
        }, format="json")
        self.assertEqual(bom_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(bom_res.data["component_code"], "PART-SED-20")

        # 5. Retrieve product detail with specs and components
        prod_get = self.client.get(f"/api/products/{purifier_id}/")
        self.assertEqual(prod_get.status_code, status.HTTP_200_OK)
        self.assertIsNotNone(prod_get.data["specifications"])
        self.assertEqual(len(prod_get.data["components"]), 1)

    def test_customer_360_history_view(self):
        """Verify /api/customers/{id}/history/ returns full 360-degree overview."""
        customer = Customer.objects.create(
            name="Green Valley Villas", phone="9988776655", category="residential"
        )
        CustomerSite.objects.create(
            customer=customer, site_name="Villa 101", water_source="corporation"
        )
        WaterQualityTest.objects.create(
            customer=customer, water_source="corporation", input_tds=180
        )

        hist_res = self.client.get(f"/api/customers/{customer.id}/history/")
        self.assertEqual(hist_res.status_code, status.HTTP_200_OK)
        self.assertEqual(hist_res.data["name"], "Green Valley Villas")
        self.assertEqual(len(hist_res.data["sites"]), 1)
        self.assertEqual(len(hist_res.data["water_tests"]), 1)

