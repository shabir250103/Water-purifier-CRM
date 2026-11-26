from datetime import date, timedelta
from decimal import Decimal
from django.core.management.base import BaseCommand
from django.utils import timezone

from crm.models import (
    Branch, User, Technician, Customer, CustomerSite,
    Product, PurifierSpecification, ProductComponent, WaterQualityTest,
    Lead, Quotation, QuotationLine, SalesOrder, SalesOrderLine,
    Supplier, Warehouse, PurchaseOrder, PurchaseOrderLine,
    Stock, TechnicianStock, StockMovement,
    Installation, InstallationChecklist, Equipment, EquipmentWarranty, EquipmentReading,
    ServiceCall, ServiceVisit, ServicePartUsage,
    FilterType, EquipmentFilter, ServiceReminder,
    AMCPlan, AMCContract, AMCContractEquipment, WarrantyClaim,
    Invoice, InvoiceLine, Payment, Expense
)


class Command(BaseCommand):
    help = "Seed realistic Water Purifier Business ERP test data across all modules."

    def handle(self, *args, **options):
        today = timezone.now().date()
        self.stdout.write("Seeding Water Purifier ERP test data...")

        # 1. Branches
        hq, _ = Branch.objects.get_or_create(code="HQ-001", defaults={"name": "Head Office", "city": "Mumbai", "state": "Maharashtra"})
        blr, _ = Branch.objects.get_or_create(code="BLR-001", defaults={"name": "Bangalore Hub", "city": "Bangalore", "state": "Karnataka"})
        pune, _ = Branch.objects.get_or_create(code="PUN-001", defaults={"name": "Pune Depot", "city": "Pune", "state": "Maharashtra"})

        # 2. Users (All 8 roles)
        def ensure_user(username, role, email, first, last, branch=hq, is_tech=False, superuser=False):
            u = User.objects.filter(username=username).first()
            if not u:
                if superuser:
                    u = User.objects.create_superuser(username, email, "admin123", role=role, first_name=first, last_name=last, branch=branch)
                else:
                    u = User.objects.create_user(username, email, "pass123", role=role, first_name=first, last_name=last, branch=branch, is_technician=is_tech)
            return u

        admin = ensure_user("admin", User.ROLE_SUPER_ADMIN, "admin@avrinacrm.com", "System", "Admin", hq, superuser=True)
        sales_user = ensure_user("sales1", User.ROLE_SALES_EXECUTIVE, "sales1@avrinacrm.com", "Aarav", "Mehta", hq)
        office_user = ensure_user("office1", User.ROLE_OFFICE_STAFF, "office1@avrinacrm.com", "Priya", "Nair", hq)
        inv_user = ensure_user("inv1", User.ROLE_INVENTORY_MANAGER, "inv1@avrinacrm.com", "Vikram", "Rao", hq)
        sm_user = ensure_user("sm1", User.ROLE_SERVICE_MANAGER, "sm1@avrinacrm.com", "Karthik", "Iyer", hq)
        acc_user = ensure_user("acc1", User.ROLE_ACCOUNTANT, "acc1@avrinacrm.com", "Sneha", "Desai", hq)
        tech_u1 = ensure_user("tech1", User.ROLE_TECHNICIAN, "tech1@avrinacrm.com", "Ramesh", "Kumar", hq, is_tech=True)
        tech_u2 = ensure_user("tech2", User.ROLE_TECHNICIAN, "tech2@avrinacrm.com", "Suresh", "Patel", blr, is_tech=True)

        # 3. Technicians
        t1, _ = Technician.objects.get_or_create(code="TECH-101", defaults={"user": tech_u1, "branch": hq, "name": "Ramesh Kumar", "phone": "9876543210", "skills": "RO, UV, Commercial Plants", "status": "Available"})
        t2, _ = Technician.objects.get_or_create(code="TECH-102", defaults={"user": tech_u2, "branch": blr, "name": "Suresh Patel", "phone": "9876543211", "skills": "Industrial RO, Water Softeners", "status": "Busy"})

        # 4. Customers & Sites
        c1, _ = Customer.objects.get_or_create(code="CUST-1001", defaults={"name": "Manipal Multi-Specialty Hospital", "contact_person": "Dr. Rajesh Sharma", "phone": "9845012345", "email": "procurement@manipal.org", "category": "hospital", "city": "Bangalore", "state": "Karnataka", "branch": blr, "assigned_sales_exec": sales_user})
        c2, _ = Customer.objects.get_or_create(code="CUST-1002", defaults={"name": "Apex Tech Park", "contact_person": "Ananya Verma", "phone": "9820011223", "email": "facilities@apextech.in", "category": "office", "city": "Mumbai", "state": "Maharashtra", "branch": hq, "assigned_sales_exec": sales_user})
        c3, _ = Customer.objects.get_or_create(code="CUST-1003", defaults={"name": "St. Xavier High School", "contact_person": "Fr. Thomas", "phone": "9811122334", "email": "admin@stxavier.edu", "category": "school", "city": "Pune", "state": "Maharashtra", "branch": pune, "assigned_sales_exec": sales_user})
        c4, _ = Customer.objects.get_or_create(code="CUST-1004", defaults={"name": "Rohan Kulkarni", "contact_person": "Rohan Kulkarni", "phone": "9765432100", "email": "rohan.k@gmail.com", "category": "individual", "city": "Pune", "state": "Maharashtra", "branch": pune, "assigned_sales_exec": sales_user})
        c5, _ = Customer.objects.get_or_create(code="CUST-1005", defaults={"name": "Bharat Precision Industries", "contact_person": "Manoj Joshi", "phone": "9900887766", "email": "ops@bharatprecision.com", "category": "industrial", "city": "Mumbai", "state": "Maharashtra", "branch": hq, "assigned_sales_exec": sales_user})

        s1, _ = CustomerSite.objects.get_or_create(customer=c1, site_name="Dialysis Ward - Block B", defaults={"city": "Bangalore", "water_source": "borewell", "contact_person": "Sister Philomena", "contact_number": "9845012346", "is_primary": True})
        s1b, _ = CustomerSite.objects.get_or_create(customer=c1, site_name="Main Canteen", defaults={"city": "Bangalore", "water_source": "corporation", "contact_person": "Chef Ramesh", "contact_number": "9845012347"})
        s2, _ = CustomerSite.objects.get_or_create(customer=c2, site_name="Tower A - 4th Floor Pantry", defaults={"city": "Mumbai", "water_source": "corporation", "is_primary": True})
        s3, _ = CustomerSite.objects.get_or_create(customer=c3, site_name="Main Academic Block", defaults={"city": "Pune", "water_source": "borewell", "is_primary": True})
        s4, _ = CustomerSite.objects.get_or_create(customer=c4, site_name="Home Kitchen", defaults={"city": "Pune", "water_source": "tanker", "is_primary": True})
        s5, _ = CustomerSite.objects.get_or_create(customer=c5, site_name="Plant 1 Drinking Station", defaults={"city": "Mumbai", "water_source": "borewell", "is_primary": True})

        # 5. Products, Specifications & BOM Components
        p_dom, _ = Product.objects.get_or_create(product_code="PUR-DOM-ROUV", defaults={"name": "Avrina PureHome RO+UV+UF 12L", "brand": "Avrina", "model_number": "PH-12", "category": "RO_UV_UF", "product_type": "PURIFIER", "cost_price": Decimal("9500"), "price": Decimal("16500"), "gst_rate": Decimal("18"), "warranty_months": 12, "hsn_code": "84212190"})
        p_com, _ = Product.objects.get_or_create(product_code="PUR-COM-50L", defaults={"name": "Avrina ProFlow 50 LPH Commercial RO", "brand": "Avrina", "model_number": "PF-50", "category": "COMMERCIAL_RO", "product_type": "PURIFIER", "cost_price": Decimal("24000"), "price": Decimal("38000"), "gst_rate": Decimal("18"), "warranty_months": 12, "hsn_code": "84212190"})
        p_ind, _ = Product.objects.get_or_create(product_code="PUR-IND-250L", defaults={"name": "Avrina HydroMax 250 LPH Industrial RO", "brand": "Avrina", "model_number": "HM-250", "category": "INDUSTRIAL_RO", "product_type": "PURIFIER", "cost_price": Decimal("68000"), "price": Decimal("95000"), "gst_rate": Decimal("18"), "warranty_months": 24, "hsn_code": "84212190"})
        p_uv, _ = Product.objects.get_or_create(product_code="PUR-UV-8L", defaults={"name": "Avrina Crystal UV+UF Purifier", "brand": "Avrina", "model_number": "CR-UV8", "category": "UV_PURIFIER", "product_type": "PURIFIER", "cost_price": Decimal("5200"), "price": Decimal("9500"), "gst_rate": Decimal("18"), "warranty_months": 12, "hsn_code": "84212190"})
        p_sed, _ = Product.objects.get_or_create(product_code="PART-SED-10", defaults={"name": "10-inch Spun Sediment Filter 5 Micron", "brand": "Avrina Spares", "category": "SEDIMENT_FILTER", "product_type": "CONSUMABLE", "cost_price": Decimal("180"), "price": Decimal("450"), "gst_rate": Decimal("18"), "hsn_code": "84219900"})
        p_carb, _ = Product.objects.get_or_create(product_code="PART-CARB-10", defaults={"name": "Pre-Carbon Activated Block Filter", "brand": "Avrina Spares", "category": "CARBON_FILTER", "product_type": "CONSUMABLE", "cost_price": Decimal("250"), "price": Decimal("600"), "gst_rate": Decimal("18"), "hsn_code": "84219900"})
        p_mem, _ = Product.objects.get_or_create(product_code="PART-MEM-75", defaults={"name": "75 GPD Thin Film RO Membrane", "brand": "Dow Filmtec", "category": "RO_MEMBRANE", "product_type": "CONSUMABLE", "cost_price": Decimal("950"), "price": Decimal("1950"), "gst_rate": Decimal("18"), "hsn_code": "84219900"})
        p_pump, _ = Product.objects.get_or_create(product_code="PART-PUMP-100", defaults={"name": "100 GPD 24V DC Booster Pump", "brand": "Kemflo", "category": "PUMP", "product_type": "SPARE_PART", "cost_price": Decimal("1400"), "price": Decimal("2600"), "gst_rate": Decimal("18"), "hsn_code": "84137099"})

        PurifierSpecification.objects.get_or_create(product=p_dom, defaults={"purification_technology": "RO + UV + UF + TDS Controller", "storage_capacity_litres": Decimal("12.0"), "purification_rate_lph": Decimal("15.0"), "filter_stages": 7, "max_input_tds_ppm": 2000})
        PurifierSpecification.objects.get_or_create(product=p_com, defaults={"purification_technology": "Dual Membrane Commercial RO + UV", "storage_capacity_litres": Decimal("50.0"), "purification_rate_lph": Decimal("50.0"), "filter_stages": 6, "max_input_tds_ppm": 2500})
        ProductComponent.objects.get_or_create(purifier=p_dom, component=p_sed, defaults={"quantity": 1, "replacement_interval_months": 6})
        ProductComponent.objects.get_or_create(purifier=p_dom, component=p_mem, defaults={"quantity": 1, "replacement_interval_months": 12})
        ProductComponent.objects.get_or_create(purifier=p_com, component=p_sed, defaults={"quantity": 2, "replacement_interval_months": 6})

        # 6. Water Quality Tests
        if not WaterQualityTest.objects.exists():
            WaterQualityTest.objects.create(customer=c1, customer_site=s1, water_source="borewell", input_tds=Decimal("1150"), ph_value=Decimal("7.5"), hardness=Decimal("290"), tested_by=tech_u2, technician_name="Suresh Patel", test_date=today - timedelta(days=10))
            WaterQualityTest.objects.create(customer=c2, customer_site=s2, water_source="corporation", input_tds=Decimal("140"), ph_value=Decimal("7.1"), hardness=Decimal("70"), tested_by=tech_u1, technician_name="Ramesh Kumar", test_date=today - timedelta(days=5))
            WaterQualityTest.objects.create(customer=c4, customer_site=s4, water_source="tanker", input_tds=Decimal("420"), ph_value=Decimal("7.3"), hardness=Decimal("160"), tested_by=tech_u1, technician_name="Ramesh Kumar", test_date=today - timedelta(days=3))
            WaterQualityTest.objects.create(customer=c5, customer_site=s5, water_source="borewell", input_tds=Decimal("2350"), ph_value=Decimal("7.8"), hardness=Decimal("480"), tested_by=tech_u1, technician_name="Ramesh Kumar", test_date=today - timedelta(days=1))

        # 7. Leads, Quotations & Sales Orders
        if not Lead.objects.exists():
            Lead.objects.create(customer=c1, customer_site=s1, assigned_to=sales_user, source="Referral", stage="WON")
            Lead.objects.create(customer=c3, customer_site=s3, assigned_to=sales_user, source="Website", stage="QUOTATION_SENT", follow_up_date=today + timedelta(days=2))
            Lead.objects.create(customer=c5, customer_site=s5, assigned_to=sales_user, source="Direct", stage="WATER_TEST_COMPLETED", follow_up_date=today + timedelta(days=1))

        if not Quotation.objects.exists():
            q1 = Quotation.objects.create(customer=c1, customer_site=s1, doc_date=today - timedelta(days=20), status="Closed", installation_charges=Decimal("2000"))
            QuotationLine.objects.create(doc_entry=q1, line_num=1, item=p_com, quantity=Decimal("1"), price=Decimal("38000"), tax_percent=Decimal("18"))
            q1.recalculate_totals()

            q2 = Quotation.objects.create(customer=c3, customer_site=s3, doc_date=today - timedelta(days=2), status="Open", installation_charges=Decimal("2500"))
            QuotationLine.objects.create(doc_entry=q2, line_num=1, item=p_com, quantity=Decimal("2"), price=Decimal("38000"), tax_percent=Decimal("18"))
            q2.recalculate_totals()

        so1 = SalesOrder.objects.first()
        if not so1:
            so1 = SalesOrder.objects.create(customer=c1, customer_site=s1, doc_date=today - timedelta(days=18), status="Open", payment_status="PAID", grand_total=Decimal("46840"))
            SalesOrderLine.objects.create(doc_entry=so1, line_num=1, item=p_com, quantity=Decimal("1"), price=Decimal("38000"), tax_percent=Decimal("18"))
            so2 = SalesOrder.objects.create(customer=c4, customer_site=s4, doc_date=today - timedelta(days=4), status="Open", payment_status="PARTIAL", grand_total=Decimal("19470"))
            SalesOrderLine.objects.create(doc_entry=so2, line_num=1, item=p_dom, quantity=Decimal("1"), price=Decimal("16500"), tax_percent=Decimal("18"))

        # 8. Inventory: Suppliers, Warehouses, Stock, TechnicianStock
        sup1, _ = Supplier.objects.get_or_create(name="AquaTech Components Pvt Ltd", defaults={"contact_person": "Sandeep Jain", "phone": "9820998877", "city": "Mumbai"})
        wh_main, _ = Warehouse.objects.get_or_create(code="WH-MUM", defaults={"name": "Mumbai Central Warehouse", "branch": hq, "city": "Mumbai", "is_main": True, "manager": inv_user})
        wh_blr, _ = Warehouse.objects.get_or_create(code="WH-BLR", defaults={"name": "Bangalore Regional Depot", "branch": blr, "city": "Bangalore", "manager": inv_user})

        if not Stock.objects.exists():
            Stock.objects.create(warehouse=wh_main, product=p_dom, quantity=Decimal("24"), reserved_quantity=Decimal("2"), min_stock_level=Decimal("5"))
            Stock.objects.create(warehouse=wh_main, product=p_com, quantity=Decimal("8"), reserved_quantity=Decimal("1"), min_stock_level=Decimal("3"))
            Stock.objects.create(warehouse=wh_main, product=p_sed, quantity=Decimal("65"), reserved_quantity=Decimal("0"), min_stock_level=Decimal("15"))
            Stock.objects.create(warehouse=wh_main, product=p_mem, quantity=Decimal("4"), reserved_quantity=Decimal("0"), min_stock_level=Decimal("6"))  # Low stock!
            Stock.objects.create(warehouse=wh_blr, product=p_pump, quantity=Decimal("3"), reserved_quantity=Decimal("0"), min_stock_level=Decimal("5"))  # Low stock!

            TechnicianStock.objects.create(technician=t1, product=p_sed, quantity=Decimal("8"))
            TechnicianStock.objects.create(technician=t1, product=p_carb, quantity=Decimal("5"))
            TechnicianStock.objects.create(technician=t2, product=p_mem, quantity=Decimal("4"))

            StockMovement.objects.create(product=p_sed, warehouse=wh_main, movement_type="IN", quantity=Decimal("65"), reference_type="PurchaseOrder", reference_id="PO-1001", notes="Opening stock", performed_by=inv_user)
            StockMovement.objects.create(product=p_sed, warehouse=wh_main, technician=t1, movement_type="TECH_ISSUE", quantity=Decimal("8"), reference_type="StockTransfer", reference_id="STR-1001", notes="Issued to Ramesh", performed_by=inv_user)

        # 9. Installations & Equipment
        if not Equipment.objects.exists():
            inst1 = Installation.objects.create(customer=c1, customer_site=s1, sales_order=so1, assigned_technician=t2, scheduled_date=today - timedelta(days=15), installation_date=today - timedelta(days=15), status="completed", customer_acknowledgement=True, acknowledged_by="Dr. Rajesh Sharma")
            Installation.objects.create(customer=c4, customer_site=s4, assigned_technician=t1, scheduled_date=today + timedelta(days=1), status="assigned")

            eq1 = Equipment.objects.create(serial="AQ-COM-2026-001", model="Avrina ProFlow 50 LPH", product=p_com, customer=c1, customer_site=s1, installation=inst1, installation_date=today - timedelta(days=15), warranty_start_date=today - timedelta(days=15), warranty_end_date=today + timedelta(days=350), status="active", last_service_date=today - timedelta(days=15), next_service_date=today + timedelta(days=75))
            eq2 = Equipment.objects.create(serial="AQ-DOM-2025-088", model="Avrina PureHome RO+UV+UF", product=p_dom, customer=c2, customer_site=s2, installation_date=today - timedelta(days=200), warranty_start_date=today - timedelta(days=200), warranty_end_date=today + timedelta(days=165), status="active", last_service_date=today - timedelta(days=30), next_service_date=today + timedelta(days=60))
            eq3 = Equipment.objects.create(serial="AQ-IND-2025-012", model="Avrina HydroMax 250 LPH", product=p_ind, customer=c5, customer_site=s5, installation_date=today - timedelta(days=340), warranty_start_date=today - timedelta(days=340), warranty_end_date=today + timedelta(days=25), status="under_repair", last_service_date=today - timedelta(days=90), next_service_date=today)

            EquipmentWarranty.objects.create(equipment=eq1, warranty_type="STANDARD", start_date=eq1.warranty_start_date, end_date=eq1.warranty_end_date, status="ACTIVE")
            EquipmentWarranty.objects.create(equipment=eq3, warranty_type="STANDARD", start_date=eq3.warranty_start_date, end_date=eq3.warranty_end_date, status="ACTIVE")
            EquipmentReading.objects.create(equipment=eq1, input_tds=Decimal("1150"), output_tds=Decimal("68"), ph_value=Decimal("7.3"), recorded_by=tech_u2, source_type="INSTALLATION")

            ft_sed, _ = FilterType.objects.get_or_create(code="FT-SED", defaults={"name": "Sediment Filter", "product": p_sed, "default_interval_months": 6})
            EquipmentFilter.objects.create(equipment=eq1, filter_type=ft_sed, product=p_sed, installed_date=eq1.installation_date, interval_months=6, next_due_date=today + timedelta(days=165), status="ACTIVE")
            EquipmentFilter.objects.create(equipment=eq2, filter_type=ft_sed, product=p_sed, installed_date=eq2.installation_date, interval_months=6, next_due_date=today + timedelta(days=3), status="DUE_SOON")

            ServiceReminder.objects.create(equipment=eq2, customer=c2, reminder_type="FILTER_DUE", due_date=today + timedelta(days=3), status="PENDING", notes="6-month sediment filter due soon")

        # 10. Service Calls
        if not ServiceCall.objects.exists():
            eq1 = Equipment.objects.first()
            eq2 = Equipment.objects.last()
            sc1 = ServiceCall.objects.create(customer=c2, customer_site=s2, equipment="Avrina PureHome", equipment_item=eq1, assigned_technician=t1, service_category="filter_replacement", call_date=today - timedelta(days=1), scheduled_date=today, priority="M", status="IP", workflow_status="IN_PROGRESS", problem_description="6-month preventive filter replacement & TDS check")
            ServiceVisit.objects.create(service_call=sc1, technician=t1, scheduled_date=today, status="IN_PROGRESS")

            ServiceCall.objects.create(customer=c5, customer_site=s5, equipment="Avrina HydroMax 250L", equipment_item=eq2, assigned_technician=t1, service_category="low_water_flow", call_date=today, scheduled_date=today, priority="H", status="O", workflow_status="ASSIGNED", problem_description="Pressure drop across RO membrane housing")
            sc3 = ServiceCall.objects.create(customer=c1, customer_site=s1, equipment="Avrina ProFlow 50L", assigned_technician=t2, service_category="water_leakage", call_date=today - timedelta(days=7), scheduled_date=today - timedelta(days=6), priority="H", status="CL", workflow_status="CLOSED", charges=Decimal("600"), resolution_summary="Replaced elbow connector and O-ring", is_locked=True)
            ServiceCall.objects.create(customer=c4, customer_site=s4, equipment="Avrina PureHome", assigned_technician=t2, service_category="general_maintenance", call_date=today - timedelta(days=3), scheduled_date=today - timedelta(days=2), priority="L", status="R", workflow_status="RESOLVED", charges=Decimal("450"), resolution_summary="Cleaned storage tank and sanitized UV chamber")

        # 11. AMC Plans & Contracts
        plan_std, _ = AMCPlan.objects.get_or_create(code="AMC-STD", defaults={"name": "Standard Annual Care", "plan_type": "STANDARD", "duration_months": 12, "price": Decimal("3500"), "free_visits": 3, "labour_covered": True})
        plan_comp, _ = AMCPlan.objects.get_or_create(code="AMC-COMP", defaults={"name": "Comprehensive Platinum Care", "plan_type": "COMPREHENSIVE", "duration_months": 12, "price": Decimal("6500"), "free_visits": 4, "labour_covered": True, "filters_covered": True, "membrane_covered": True})

        if not AMCContract.objects.exists():
            AMCContract.objects.create(contract_id="AMC-10001", customer=c1, contract_type="Comprehensive Coverage", plan=plan_comp, start_date=today - timedelta(days=345), end_date=today + timedelta(days=20), contract_value=Decimal("6500"), contract_status="ACTIVE", payment_status="Paid")
            AMCContract.objects.create(contract_id="AMC-10002", customer=c2, contract_type="AMC Contract", plan=plan_std, start_date=today - timedelta(days=60), end_date=today + timedelta(days=305), contract_value=Decimal("3500"), contract_status="ACTIVE", payment_status="Paid")

        # 12. Invoices & Payments (spread across recent months for Revenue Trend Chart!)
        if not Invoice.objects.exists():
            for idx, (months_ago, cust, amt, paid, pstat) in enumerate([
                (3, c1, Decimal("46840"), Decimal("46840"), "PAID"),
                (2, c5, Decimal("95000"), Decimal("95000"), "PAID"),
                (1, c2, Decimal("32500"), Decimal("32500"), "PAID"),
                (0, c4, Decimal("19470"), Decimal("10000"), "PARTIAL"),
                (0, c3, Decimal("76000"), Decimal("0"), "UNPAID"),
            ], start=1):
                inv_date = today - timedelta(days=30 * months_ago)
                inv = Invoice.objects.create(
                    customer=cust,
                    invoice_type="PRODUCT_SALES",
                    doc_date=inv_date,
                    status="Closed" if pstat == "PAID" else "Open",
                    subtotal=amt,
                    grand_total=amt,
                    paid_amount=paid,
                    payment_status=pstat
                )
                if paid > 0:
                    Payment.objects.create(
                        invoice=inv, customer=cust, amount=paid,
                        method="UPI" if idx % 2 == 0 else "Bank Transfer",
                        reference_number=f"UTR-SEED-2026-{idx:03d}",
                        status="SUCCESS"
                    )

            Expense.objects.create(category="TRAVEL", amount=Decimal("1850"), expense_date=today - timedelta(days=2), branch=hq, description="Technician field fuel allowance", recorded_by=acc_user)

        self.stdout.write(self.style.SUCCESS("Successfully seeded complete Water Purifier ERP test data!"))
