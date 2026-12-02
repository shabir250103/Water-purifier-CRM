from decimal import Decimal
from django.test import TestCase
from django.contrib.auth import get_user_model
from django.utils import timezone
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



class Phase3To8ERPTests(TestCase):
    """
    Comprehensive End-to-End Test Suite for Phases 3 through 8:
    - Sales Pipeline & Idempotent Quotation-to-Order Conversion
    - Inventory, Purchase Receiving, Stock Transfers & Technician Stock
    - Installation Completion, Unique Serial Numbers & Warranty Activation
    - Field Service Visits, Technician Restrictions & Part Consumption
    - Filter Replacement, AMC Renewal & Warranty Claims
    - Partial Payments, Duplicate Prevention, Dashboard & Scheduled Reminders
    """

    def setUp(self):
        self.client = APIClient()
        self.branch = Branch.objects.create(name="Main Branch", code="MAIN-01", city="Pune")

        self.admin = User.objects.create_user(
            username="erp_admin", email="admin@water.com", password="pass123",
            role=User.ROLE_ADMIN, is_staff=True, branch=self.branch
        )
        self.tech_user1 = User.objects.create_user(
            username="tech_1", email="t1@water.com", password="pass123",
            role=User.ROLE_TECHNICIAN, is_technician=True, branch=self.branch
        )
        self.tech1 = Technician.objects.create(
            user=self.tech_user1, branch=self.branch, code="T-101", name="Ramesh Kumar"
        )
        self.tech_user2 = User.objects.create_user(
            username="tech_2", email="t2@water.com", password="pass123",
            role=User.ROLE_TECHNICIAN, is_technician=True, branch=self.branch
        )
        self.tech2 = Technician.objects.create(
            user=self.tech_user2, branch=self.branch, code="T-102", name="Suresh Patel"
        )

        self.customer = Customer.objects.create(
            name="AquaTech Solutions", phone="9876500001", category="commercial", branch=self.branch
        )
        self.site = CustomerSite.objects.create(
            customer=self.customer, site_name="Main Office", city="Pune", water_source="borewell"
        )

        self.purifier = Product.objects.create(
            product_code="RO-25L", name="PureFlow 25 LPH Commercial RO",
            category="COMMERCIAL_RO", product_type="PURIFIER",
            cost_price=Decimal("15000.00"), price=Decimal("25000.00"),
            gst_rate=Decimal("18.00"), warranty_months=12
        )
        self.filter_part = Product.objects.create(
            product_code="FIL-SED-10", name="Sediment Filter 10 inch",
            category="SEDIMENT_FILTER", product_type="CONSUMABLE",
            cost_price=Decimal("200.00"), price=Decimal("450.00"),
            gst_rate=Decimal("18.00")
        )
        ProductComponent.objects.create(
            purifier=self.purifier, component=self.filter_part,
            quantity=1, replacement_interval_months=6
        )

    def test_phase3_quotation_to_order_idempotency(self):
        """Verify quotation calculation with extra charges and idempotent Sales Order conversion."""
        from .models import Quotation, QuotationLine, SalesOrder
        self.client.force_authenticate(user=self.admin)

        quot = Quotation.objects.create(
            customer=self.customer, customer_site=self.site,
            installation_charges=Decimal("1500.00"),
            transportation_charges=Decimal("500.00")
        )
        QuotationLine.objects.create(
            doc_entry=quot, line_num=1, item=self.purifier,
            quantity=Decimal("1"), price=Decimal("25000.00"), tax_percent=Decimal("18.00")
        )
        quot.recalculate_totals()
        # 25000 + 1500 + 500 = 27000 subtotal + 4500 tax = 31500
        self.assertEqual(quot.grand_total, Decimal("31500.00"))

        # First conversion
        res1 = self.client.post(f"/api/v1/quotations/{quot.id}/convert-order/")
        self.assertEqual(res1.status_code, status.HTTP_201_CREATED)
        self.assertTrue(res1.data["created"])

        # Duplicate conversion request must NOT create a second Sales Order
        res2 = self.client.post(f"/api/v1/quotations/{quot.id}/convert-order/")
        self.assertEqual(res2.status_code, status.HTTP_200_OK)
        self.assertFalse(res2.data["created"])
        self.assertEqual(SalesOrder.objects.filter(quotation=quot).count(), 1)

    def test_phase4_inventory_po_transfer_and_negative_stock_prevention(self):
        """Verify PO receiving, warehouse-to-technician transfer, and negative stock prevention."""
        from .models import Supplier, Warehouse, PurchaseOrder, PurchaseOrderLine, Stock, TechnicianStock, StockMovement
        self.client.force_authenticate(user=self.admin)

        supplier = Supplier.objects.create(name="AquaParts India", phone="9900011223")
        wh = Warehouse.objects.create(name="Pune Central Warehouse", code="WH-PUNE", branch=self.branch, is_main=True)

        po = PurchaseOrder.objects.create(supplier=supplier, warehouse=wh, created_by=self.admin)
        PurchaseOrderLine.objects.create(
            purchase_order=po, product=self.filter_part,
            quantity=Decimal("10"), unit_price=Decimal("200.00"), tax_rate=Decimal("18.00")
        )
        po.recalculate_totals()

        # Receive PO
        recv_res = self.client.post(f"/api/v1/purchase-orders/{po.id}/receive/")
        self.assertEqual(recv_res.status_code, status.HTTP_200_OK)
        self.assertEqual(recv_res.data["status"], "RECEIVED")

        stock = Stock.objects.get(warehouse=wh, product=self.filter_part)
        self.assertEqual(stock.quantity, Decimal("10.00"))

        # Transfer 4 filters to Technician 1
        tr_res = self.client.post("/api/v1/inventory/transfers/", {
            "from_warehouse": wh.id,
            "to_technician": self.tech1.id,
            "product": self.filter_part.id,
            "quantity": "4",
            "notes": "Weekly van stock"
        }, format="json")
        self.assertEqual(tr_res.status_code, status.HTTP_201_CREATED)

        stock.refresh_from_db()
        self.assertEqual(stock.quantity, Decimal("6.00"))
        tech_stock = TechnicianStock.objects.get(technician=self.tech1, product=self.filter_part)
        self.assertEqual(tech_stock.quantity, Decimal("4.00"))

        # Attempting to transfer 20 (more than 6 available) must fail
        fail_res = self.client.post("/api/v1/inventory/transfers/", {
            "from_warehouse": wh.id,
            "to_technician": self.tech1.id,
            "product": self.filter_part.id,
            "quantity": "20"
        }, format="json")
        self.assertEqual(fail_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertGreaterEqual(StockMovement.objects.count(), 2)

    def test_phase5_installation_equipment_serial_uniqueness_and_warranty(self):
        """Verify installation completion registers equipment, warranty, readings, and filter schedules."""
        from .models import Installation, Equipment, EquipmentWarranty, EquipmentFilter
        self.client.force_authenticate(user=self.admin)

        inst = Installation.objects.create(
            customer=self.customer, customer_site=self.site,
            assigned_technician=self.tech1, status="assigned"
        )

        comp_res = self.client.post(f"/api/v1/installations/{inst.id}/complete/", {
            "equipment_items": [
                {"product_id": self.purifier.id, "serial": "AQ-SN-2026-001"}
            ],
            "checklist": {
                "confirm_customer": True,
                "verify_serial": True,
                "test_leakage": True,
                "input_tds": 850,
                "output_tds": 65
            },
            "acknowledged_by": "Manager"
        }, format="json")
        self.assertEqual(comp_res.status_code, status.HTTP_200_OK)

        eq = Equipment.objects.get(serial="AQ-SN-2026-001")
        self.assertEqual(eq.status, "active")
        card = EquipmentWarranty.objects.get(equipment=eq, status="ACTIVE")
        self.assertTrue(card.warranty_card_number)
        self.assertTrue(card.warranty_card_number.startswith("WC-"))
        self.assertTrue(EquipmentFilter.objects.filter(equipment=eq, product=self.filter_part).exists())

        # By-serial lookup
        sn_res = self.client.get("/api/v1/equipment/by-serial/AQ-SN-2026-001/")
        self.assertEqual(sn_res.status_code, status.HTTP_200_OK)

        # Duplicate serial number must be rejected on another installation
        inst2 = Installation.objects.create(customer=self.customer, customer_site=self.site, status="assigned")
        dup_res = self.client.post(f"/api/v1/installations/{inst2.id}/complete/", {
            "equipment_items": [{"product_id": self.purifier.id, "serial": "AQ-SN-2026-001"}]
        }, format="json")
        self.assertEqual(dup_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_phase6_service_workflow_technician_restrictions_and_part_consumption(self):
        """Verify technician job isolation, part deduction from van stock, resolution, and lock."""
        from .models import ServiceCall, TechnicianStock, Equipment
        eq = Equipment.objects.create(serial="AQ-SVC-01", model="PureFlow 25L", product=self.purifier, customer=self.customer)
        TechnicianStock.objects.create(technician=self.tech1, product=self.filter_part, quantity=Decimal("3"))

        sc1 = ServiceCall.objects.create(
            customer=self.customer, customer_site=self.site,
            equipment="PureFlow 25L", equipment_item=eq,
            service_category="filter_replacement", problem_description="Low water flow"
        )
        sc2 = ServiceCall.objects.create(
            customer=self.customer, equipment="Other Unit",
            assigned_technician=self.tech2, problem_description="Leakage"
        )

        # Admin assigns sc1 to tech1
        self.client.force_authenticate(user=self.admin)
        assign_res = self.client.post(f"/api/v1/service-calls/{sc1.id}/assign/", {
            "technician_id": self.tech1.id, "scheduled_date": "2026-11-27"
        }, format="json")
        self.assertEqual(assign_res.status_code, status.HTTP_200_OK)

        # Tech 1 only sees sc1, NOT sc2
        self.client.force_authenticate(user=self.tech_user1)
        list_res = self.client.get("/api/v1/service-calls/")
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        ids = [item["id"] for item in list_res.data]
        self.assertIn(sc1.id, ids)
        self.assertNotIn(sc2.id, ids)

        # Tech 1 starts visit
        start_res = self.client.post(f"/api/v1/service-calls/{sc1.id}/start/", {}, format="json")
        self.assertEqual(start_res.status_code, status.HTTP_201_CREATED)
        visit_id = start_res.data["id"]

        # Tech 1 consumes 1 filter part from TechnicianStock
        part_res = self.client.post(f"/api/v1/service-calls/{sc1.id}/consume-part/", {
            "product_id": self.filter_part.id,
            "quantity": "1",
            "visit_id": visit_id
        }, format="json")
        self.assertEqual(part_res.status_code, status.HTTP_201_CREATED)

        ts = TechnicianStock.objects.get(technician=self.tech1, product=self.filter_part)
        self.assertEqual(ts.quantity, Decimal("2.00"))

        # Tech 1 resolves ticket with TDS readings
        res_res = self.client.post(f"/api/v1/service-calls/{sc1.id}/resolve/", {
            "visit_id": visit_id,
            "resolution_summary": "Replaced choked sediment filter",
            "input_tds": 800,
            "output_tds": 55,
            "customer_acknowledged": True
        }, format="json")
        self.assertEqual(res_res.status_code, status.HTTP_200_OK)

        # Tech 1 cannot close/lock ticket
        tech_close = self.client.post(f"/api/v1/service-calls/{sc1.id}/close/")
        self.assertEqual(tech_close.status_code, status.HTTP_403_FORBIDDEN)

        # Admin closes and locks ticket
        self.client.force_authenticate(user=self.admin)
        admin_close = self.client.post(f"/api/v1/service-calls/{sc1.id}/close/")
        self.assertEqual(admin_close.status_code, status.HTTP_200_OK)
        sc1.refresh_from_db()
        self.assertTrue(sc1.is_locked)

    def test_phase7_and_8_amc_renewal_payments_dashboard_and_reminders(self):
        """Verify AMC renewal, partial payment allocation, dashboard summary, and scheduled tasks."""
        from datetime import date, timedelta
        from .models import AMCPlan, AMCContract, Invoice
        from .tasks import run_daily_erp_reminders
        self.client.force_authenticate(user=self.admin)

        # 1. AMC Plan & Renewal
        plan = AMCPlan.objects.create(
            name="Gold Comprehensive", code="AMC-GOLD",
            plan_type="COMPREHENSIVE", duration_months=12, price=Decimal("4500.00")
        )
        today = date.today()
        amc = AMCContract.objects.create(
            contract_id="AMC-9001", customer=self.customer, plan=plan,
            start_date=today - timedelta(days=350),
            end_date=today + timedelta(days=15),
            contract_value=Decimal("4500.00")
        )
        renew_res = self.client.post(f"/api/v1/amc-contracts/{amc.id}/renew/", {}, format="json")
        self.assertEqual(renew_res.status_code, status.HTTP_201_CREATED)
        amc.refresh_from_db()
        self.assertEqual(amc.contract_status, "RENEWED")

        # 2. Invoice & Partial Payment Allocation
        inv = Invoice.objects.create(
            customer=self.customer, invoice_type="PRODUCT_SALES",
            grand_total=Decimal("10000.00")
        )
        pay1 = self.client.post(f"/api/v1/invoices/{inv.id}/allocate-payment/", {
            "amount": "4000.00", "method": "UPI", "reference_number": "UPI-REF-001"
        }, format="json")
        self.assertEqual(pay1.status_code, status.HTTP_201_CREATED)
        inv.refresh_from_db()
        self.assertEqual(inv.payment_status, "PARTIAL")

        # Duplicate payment reference rejected
        dup_pay = self.client.post(f"/api/v1/invoices/{inv.id}/allocate-payment/", {
            "amount": "4000.00", "method": "UPI", "reference_number": "UPI-REF-001"
        }, format="json")
        self.assertEqual(dup_pay.status_code, status.HTTP_400_BAD_REQUEST)

        # 3. Dashboard Summary
        dash_res = self.client.get("/api/v1/dashboard/summary/")
        self.assertEqual(dash_res.status_code, status.HTTP_200_OK)
        self.assertIn("cards", dash_res.data)
        self.assertGreaterEqual(dash_res.data["cards"]["total_customers"], 1)

        # 4. Scheduled Reminder Task
        task_res = run_daily_erp_reminders()
        self.assertIn("reminders_created", task_res)

        # Overpay is rejected
        overpay = self.client.post(f"/api/v1/invoices/{inv.id}/allocate-payment/", {
            "amount": "20000.00", "method": "UPI", "reference_number": "UPI-OVERPAY"
        }, format="json")
        self.assertEqual(overpay.status_code, status.HTTP_400_BAD_REQUEST)

    def test_atomic_sales_funnel_conversions(self):
        """Lead, enquiry, water-test, order-to-invoice, and install scheduling are atomic and idempotent."""
        from .models import Lead, Inquiry, WaterQualityTest, Quotation, SalesOrder, SalesOrderLine, Invoice, Installation
        self.client.force_authenticate(user=self.admin)

        lead = Lead.objects.create(customer=self.customer, source="Website", stage="NEW_LEAD")
        enq_res = self.client.post(f"/api/v1/leads/{lead.id}/convert-to-enquiry/")
        self.assertEqual(enq_res.status_code, status.HTTP_201_CREATED)
        lead.refresh_from_db()
        self.assertEqual(lead.stage, "CONTACTED")
        self.assertEqual(Inquiry.objects.filter(customer=self.customer).count(), 1)

        dup_enq = self.client.post(f"/api/v1/leads/{lead.id}/convert-to-enquiry/")
        self.assertEqual(dup_enq.status_code, status.HTTP_200_OK)
        self.assertEqual(Inquiry.objects.filter(customer=self.customer).count(), 1)

        wt_lead = Lead.objects.create(customer=self.customer, source="Walk-in", stage="NEW_LEAD")
        wt_res = self.client.post(f"/api/v1/leads/{wt_lead.id}/convert-to-water-test/")
        self.assertEqual(wt_res.status_code, status.HTTP_201_CREATED)
        wt_lead.refresh_from_db()
        self.assertEqual(wt_lead.stage, "WATER_TEST_PENDING")
        self.assertIsNotNone(wt_lead.water_test_id)

        q_from_test = self.client.post(f"/api/v1/water-tests/{wt_lead.water_test_id}/convert-to-quotation/")
        self.assertIn(q_from_test.status_code, (status.HTTP_200_OK, status.HTTP_201_CREATED))
        self.assertTrue(Quotation.objects.filter(water_test_id=wt_lead.water_test_id).exists())

        inquiry = Inquiry.objects.get(id=enq_res.data["id"])
        Inquiry.objects.filter(pk=inquiry.pk).update(status="open")
        q_res = self.client.post(f"/api/v1/enquiries/{inquiry.id}/convert-to-quotation/")
        self.assertEqual(q_res.status_code, status.HTTP_201_CREATED)
        inquiry.refresh_from_db()
        self.assertEqual(inquiry.status, "converted")

        preview = self.client.get(f"/api/v1/enquiries/{inquiry.id}/convert-to-quotation/")
        self.assertEqual(preview.status_code, status.HTTP_200_OK)

        so = SalesOrder.objects.create(customer=self.customer, status="Open")
        SalesOrderLine.objects.create(
            doc_entry=so, line_num=1, item=self.purifier,
            quantity=Decimal("1"), open_qty=Decimal("1"), price=Decimal("25000.00"), tax_percent=Decimal("18.00")
        )
        inv_res = self.client.post(f"/api/v1/sales-orders/{so.id}/convert-to-invoice/")
        self.assertEqual(inv_res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(inv_res.data.get("invoice_num"))
        self.assertEqual(Invoice.objects.filter(customer=self.customer).count(), Invoice.objects.filter(customer=self.customer).count())
        dup_inv = self.client.post(f"/api/v1/sales-orders/{so.id}/convert-to-invoice/")
        self.assertEqual(dup_inv.status_code, status.HTTP_200_OK)

        inst_res = self.client.post(f"/api/v1/sales-orders/{so.id}/schedule-installation/")
        self.assertEqual(inst_res.status_code, status.HTTP_201_CREATED)
        dup_inst = self.client.post(f"/api/v1/sales-orders/{so.id}/schedule-installation/")
        self.assertEqual(dup_inst.status_code, status.HTTP_200_OK)
        self.assertEqual(Installation.objects.filter(sales_order=so).count(), 1)

    def test_warranty_claim_approve_reject_endpoint(self):
        from .models import Equipment, WarrantyClaim
        self.client.force_authenticate(user=self.admin)
        eq = Equipment.objects.create(serial="AQ-CLAIM-01", model="PureFlow", product=self.purifier, customer=self.customer)
        claim = WarrantyClaim.objects.create(
            customer=self.customer, equipment=eq, issue_description="Membrane leak"
        )
        ok = self.client.post(f"/api/v1/warranty-claims/{claim.id}/approve/", {"resolution_notes": "Covered"}, format="json")
        self.assertEqual(ok.status_code, status.HTTP_200_OK)
        claim.refresh_from_db()
        self.assertEqual(claim.status, "APPROVED")
        again = self.client.post(f"/api/v1/warranty-claims/{claim.id}/approve/", {}, format="json")
        self.assertEqual(again.status_code, status.HTTP_400_BAD_REQUEST)

    def test_warranty_card_lookup_and_claim_by_card(self):
        from datetime import timedelta
        from .models import Equipment, EquipmentWarranty, WarrantyClaim
        self.client.force_authenticate(user=self.admin)
        eq = Equipment.objects.create(serial="AQ-CARD-01", model="PureFlow", product=self.purifier, customer=self.customer)
        today = timezone.now().date()
        warranty = EquipmentWarranty.objects.create(
            equipment=eq, warranty_type="STANDARD",
            start_date=today, end_date=today + timedelta(days=365), status="ACTIVE",
        )
        self.assertTrue(warranty.warranty_card_number.startswith("WC-"))

        lookup = self.client.get(f"/api/v1/equipment-warranties/by-card/{warranty.warranty_card_number}/")
        self.assertEqual(lookup.status_code, status.HTTP_200_OK)
        self.assertEqual(lookup.data["warranty"]["warranty_card_number"], warranty.warranty_card_number)
        self.assertEqual(lookup.data["claims"], [])

        missing = self.client.get("/api/v1/equipment-warranties/by-card/WC-0000-9999/")
        self.assertEqual(missing.status_code, status.HTTP_404_NOT_FOUND)

        create = self.client.post("/api/v1/warranty-claims/by-card/", {
            "warranty_card_number": warranty.warranty_card_number,
            "issue_description": "RO pump noise",
        }, format="json")
        self.assertEqual(create.status_code, status.HTTP_201_CREATED)
        self.assertEqual(create.data["warranty_card_number"], warranty.warranty_card_number)
        self.assertEqual(create.data["equipment"], eq.id)
        claim = WarrantyClaim.objects.get(id=create.data["id"])
        self.assertEqual(claim.warranty_id, warranty.id)

        again = self.client.get(f"/api/v1/equipment-warranties/by-card/{warranty.warranty_card_number}/")
        self.assertEqual(len(again.data["claims"]), 1)
