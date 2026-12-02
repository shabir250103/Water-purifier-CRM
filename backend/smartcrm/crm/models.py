from django.db import models
from django.utils import timezone
from django.contrib.auth.models import AbstractUser
from decimal import Decimal


# ============================================================
# 🧱 Base Utilities
# ============================================================


class SoftDeleteModel(models.Model):
    """Base model with is_active and deleted_at fields (for reference only)."""
    is_active = models.BooleanField(default=True)
    deleted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        abstract = True


class Branch(SoftDeleteModel):
    name = models.CharField(max_length=100)
    code = models.CharField(max_length=30, unique=True)
    address = models.TextField(blank=True, null=True)
    city = models.CharField(max_length=100, blank=True, null=True)
    state = models.CharField(max_length=100, blank=True, null=True)
    pincode = models.CharField(max_length=20, blank=True, null=True)
    phone = models.CharField(max_length=30, blank=True, null=True)
    email = models.EmailField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = "Branches"

    def __str__(self):
        return f"{self.name} ({self.code})"


class User(AbstractUser):
    ROLE_SUPER_ADMIN = 'super_admin'
    ROLE_ADMIN = 'admin'
    ROLE_SALES_EXECUTIVE = 'sales_executive'
    ROLE_OFFICE_STAFF = 'office_staff'
    ROLE_INVENTORY_MANAGER = 'inventory_manager'
    ROLE_SERVICE_MANAGER = 'service_manager'
    ROLE_TECHNICIAN = 'technician'
    ROLE_ACCOUNTANT = 'accountant'
    ROLE_USER = 'user'

    ROLE_CHOICES = (
        (ROLE_SUPER_ADMIN, 'Super Admin'),
        (ROLE_ADMIN, 'Admin'),
        (ROLE_SALES_EXECUTIVE, 'Sales Executive'),
        (ROLE_OFFICE_STAFF, 'Office Staff'),
        (ROLE_INVENTORY_MANAGER, 'Inventory Manager'),
        (ROLE_SERVICE_MANAGER, 'Service Manager'),
        (ROLE_TECHNICIAN, 'Technician'),
        (ROLE_ACCOUNTANT, 'Accountant'),
        (ROLE_USER, 'User'),
    )

    role = models.CharField(max_length=30, choices=ROLE_CHOICES, default=ROLE_OFFICE_STAFF)
    phone = models.CharField(max_length=30, blank=True, null=True)
    branch = models.ForeignKey(Branch, on_delete=models.SET_NULL, null=True, blank=True, related_name='users')
    is_technician = models.BooleanField(default=False)

    @property
    def is_admin_user(self):
        return self.is_superuser or self.role in [self.ROLE_SUPER_ADMIN, self.ROLE_ADMIN]

    @property
    def is_sales_user(self):
        return self.is_admin_user or self.role in [self.ROLE_SALES_EXECUTIVE, self.ROLE_OFFICE_STAFF]

    @property
    def is_service_manager_user(self):
        return self.is_admin_user or self.role == self.ROLE_SERVICE_MANAGER

    @property
    def is_service_user(self):
        return self.is_service_manager_user or self.role == self.ROLE_TECHNICIAN or self.is_technician

    @property
    def is_inventory_user(self):
        return self.is_admin_user or self.role == self.ROLE_INVENTORY_MANAGER

    @property
    def is_accountant_user(self):
        return self.is_admin_user or self.role == self.ROLE_ACCOUNTANT

    def __str__(self):
        return f"{self.username} ({self.get_role_display()})"


class AuditLog(models.Model):
    ACTION_CHOICES = (
        ('LOGIN', 'User Login'),
        ('LOGOUT', 'User Logout'),
        ('CREATE', 'Record Created'),
        ('UPDATE', 'Record Updated'),
        ('DELETE', 'Record Deleted'),
        ('STATUS_CHANGE', 'Status Changed'),
        ('APPROVAL', 'Approved'),
        ('STOCK_MOVE', 'Stock Movement'),
        ('PAYMENT', 'Payment Recorded'),
    )
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='audit_logs')
    action = models.CharField(max_length=50, choices=ACTION_CHOICES)
    model_name = models.CharField(max_length=100, blank=True, null=True)
    object_id = models.CharField(max_length=100, blank=True, null=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    details = models.JSONField(default=dict, blank=True)
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-timestamp']

    def __str__(self):
        return f"{self.timestamp:%Y-%m-%d %H:%M} - {self.user} - {self.action} on {self.model_name}:{self.object_id}"


# ============================================================
# 👤 Master Data
# ============================================================


class Customer(SoftDeleteModel):
    CATEGORY_CHOICES = [
        ("individual", "Individual / Residential"),
        ("commercial", "Commercial"),
        ("office", "Office / Corporate"),
        ("hospital", "Hospital / Healthcare"),
        ("school", "School / Educational Institution"),
        ("industrial", "Industrial"),
    ]
    STATUS_CHOICES = [
        ("active", "Active"),
        ("inactive", "Inactive"),
        ("lead", "Lead"),
        ("suspended", "Suspended"),
    ]

    code = models.CharField(
        max_length=20,
        unique=True,
        blank=True,
        null=True,
        help_text="Auto-generated customer code like CUST-1001"
    )
    name = models.CharField(max_length=255)
    contact_person = models.CharField(max_length=255, blank=True, null=True)
    phone = models.CharField(max_length=50, blank=True, null=True)
    alt_phone = models.CharField(max_length=50, blank=True, null=True)
    email = models.EmailField(blank=True, null=True)
    gstin = models.CharField(max_length=15, blank=True, null=True)
    credit = models.PositiveIntegerField(default=0)
    outstanding = models.CharField(max_length=50, default="₹0.00")

    category = models.CharField(max_length=50, choices=CATEGORY_CHOICES, default="individual")
    source = models.CharField(max_length=50, blank=True, null=True, help_text="e.g. Website, Referral, Walk-in")
    assigned_sales_exec = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name="assigned_customers")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="active")
    branch = models.ForeignKey(Branch, on_delete=models.SET_NULL, null=True, blank=True, related_name="customers")

    # Date of Birth
    dob = models.DateField(
        null=True, 
        blank=True,
        help_text="Date of Birth in YYYY-MM-DD format"
    )

    # Billing Address
    door_no = models.CharField(max_length=50, blank=True, null=True)
    street = models.CharField(max_length=255, blank=True, null=True)
    area = models.CharField(max_length=255, blank=True, null=True)
    city = models.CharField(max_length=255, blank=True, null=True)
    state = models.CharField(max_length=100, blank=True, null=True)
    pincode = models.CharField(max_length=10, blank=True, null=True)

    customer_type = models.CharField(
        max_length=50,
        blank=True,
        null=True,
        choices=[
            ("retail", "Retail"),
            ("dealer", "Dealer"),
            ("distributor", "Distributor"),
            ("corporate", "Corporate"),
        ],
    )
    notes = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['id']

    def __str__(self):
        return f"{self.code or '(No Code)'} - {self.name}"


class CustomerSite(SoftDeleteModel):
    """Multiple installation sites per customer."""
    WATER_SOURCE_CHOICES = [
        ("corporation", "Corporation / Municipal Water"),
        ("borewell", "Borewell Water"),
        ("tanker", "Tanker Water"),
        ("open_well", "Open Well"),
        ("other", "Other Source"),
    ]

    customer = models.ForeignKey(Customer, on_delete=models.CASCADE, related_name="sites")
    site_name = models.CharField(max_length=150, help_text="e.g. Main Kitchen, 2nd Floor Office, Plant 1")
    contact_person = models.CharField(max_length=255, blank=True, null=True)
    contact_number = models.CharField(max_length=50, blank=True, null=True)
    address = models.TextField(blank=True, null=True)
    door_no = models.CharField(max_length=50, blank=True, null=True)
    street = models.CharField(max_length=255, blank=True, null=True)
    area = models.CharField(max_length=255, blank=True, null=True)
    city = models.CharField(max_length=100, blank=True, null=True)
    state = models.CharField(max_length=100, blank=True, null=True)
    pincode = models.CharField(max_length=20, blank=True, null=True)
    water_source = models.CharField(max_length=50, choices=WATER_SOURCE_CHOICES, default="corporation")
    latitude = models.DecimalField(max_digits=10, decimal_places=7, null=True, blank=True)
    longitude = models.DecimalField(max_digits=10, decimal_places=7, null=True, blank=True)
    is_primary = models.BooleanField(default=False)
    notes = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-is_primary", "id"]

    def __str__(self):
        return f"{self.customer.name} - {self.site_name} ({self.city or 'No City'})"


class Product(SoftDeleteModel):
    CATEGORY_CHOICES = [
        ("DOMESTIC_RO", "Domestic RO Purifier"),
        ("COMMERCIAL_RO", "Commercial RO System"),
        ("INDUSTRIAL_RO", "Industrial RO Plant"),
        ("UV_PURIFIER", "UV Water Purifier"),
        ("UF_PURIFIER", "UF Water Purifier"),
        ("RO_UV", "RO + UV Purifier"),
        ("RO_UV_UF", "RO + UV + UF Purifier"),
        ("WATER_SOFTENER", "Water Softener"),
        ("RO_MEMBRANE", "RO Membrane"),
        ("SEDIMENT_FILTER", "Sediment Filter"),
        ("CARBON_FILTER", "Carbon Filter"),
        ("PUMP", "Booster Pump"),
        ("SPARE_PARTS", "Spare Parts"),
        ("ACCESSORIES", "Accessories"),
    ]
    PRODUCT_TYPE_CHOICES = [
        ("PURIFIER", "Water Purifier"),
        ("CONSUMABLE", "Filter / Membrane Consumable"),
        ("SPARE_PART", "Spare Part"),
        ("ACCESSORY", "Accessory"),
        ("SERVICE", "Service / Labour"),
    ]

    product_code = models.CharField(max_length=50, unique=True)
    name = models.CharField(max_length=255, blank=True, null=True)
    brand = models.CharField(max_length=100, blank=True, null=True)
    series = models.CharField(max_length=100, blank=True, null=True)
    model_number = models.CharField(max_length=100, blank=True, null=True)
    category = models.CharField(max_length=50, choices=CATEGORY_CHOICES, default="DOMESTIC_RO")
    product_type = models.CharField(max_length=30, choices=PRODUCT_TYPE_CHOICES, default="PURIFIER")

    cost_price = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    price = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    gst_rate = models.DecimalField(max_digits=5, decimal_places=2, default=18.0)
    hsn_code = models.CharField(max_length=15, blank=True, null=True)
    warranty_months = models.PositiveIntegerField(default=12)

    voltage = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    capacity = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    filled_weight = models.DecimalField(max_digits=8, decimal_places=2, blank=True, null=True)
    dimension_l = models.DecimalField(max_digits=8, decimal_places=2, blank=True, null=True)
    dimension_w = models.DecimalField(max_digits=8, decimal_places=2, blank=True, null=True)
    dimension_h = models.DecimalField(max_digits=8, decimal_places=2, blank=True, null=True)
    electrolyte_volume = models.DecimalField(max_digits=8, decimal_places=3, blank=True, null=True)
    uom = models.CharField(max_length=50, blank=True, null=True, default="Pcs")
    
    color = models.CharField(max_length=50, blank=True, null=True)
    serial_managed = models.BooleanField(default=True)
    batch_managed = models.BooleanField(default=False)
    description = models.TextField(blank=True, null=True)
    image_url = models.CharField(max_length=500, blank=True, null=True)
    manual_url = models.CharField(max_length=500, blank=True, null=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        title = self.name or f"{self.brand or ''} {self.model_number or ''}".strip()
        return f"{self.product_code} - {title or 'Unnamed Product'}"


class PurifierSpecification(models.Model):
    """Detailed technical specifications for water purifiers."""
    product = models.OneToOneField(Product, on_delete=models.CASCADE, related_name="specifications")
    purification_technology = models.CharField(max_length=150, help_text="e.g. RO + UV + UF + TDS Controller")
    storage_capacity_litres = models.DecimalField(max_digits=6, decimal_places=2, default=8.0, help_text="Storage capacity in litres")
    purification_rate_lph = models.DecimalField(max_digits=6, decimal_places=2, default=15.0, help_text="Flow rate in Litres Per Hour (LPH)")
    membrane_type = models.CharField(max_length=100, blank=True, null=True, help_text="e.g. 75 GPD Thin Film Composite")
    filter_stages = models.PositiveIntegerField(default=5, help_text="Number of purification stages")
    input_water_type = models.CharField(max_length=150, blank=True, null=True, help_text="Suitable for Borewell / Tanker / Corporation")
    max_input_tds_ppm = models.PositiveIntegerField(default=2000, help_text="Maximum permissible input TDS")
    power_consumption_watts = models.CharField(max_length=50, blank=True, null=True, default="60W")
    dimensions_mm = models.CharField(max_length=100, blank=True, null=True, help_text="LxWxH in mm")
    weight_kg = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    pump_spec = models.CharField(max_length=100, blank=True, null=True, help_text="e.g. 100 GPD 24V Booster Pump")
    installation_type = models.CharField(max_length=50, default="Wall Mount / Counter Top")

    def __str__(self):
        return f"Specs for {self.product.product_code} ({self.purification_technology})"


class ProductComponent(models.Model):
    """Associates consumable filters and spare parts with a purifier model (BOM)."""
    purifier = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="components")
    component = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="used_in_purifiers")
    quantity = models.PositiveIntegerField(default=1)
    replacement_interval_months = models.PositiveIntegerField(default=6, help_text="Recommended replacement cycle in months")
    is_mandatory = models.BooleanField(default=True)
    notes = models.TextField(blank=True, null=True)

    class Meta:
        unique_together = ("purifier", "component")

    def __str__(self):
        return f"{self.purifier.product_code} -> {self.component.product_code} (Qty: {self.quantity}, every {self.replacement_interval_months} mo)"


class WaterQualityTest(SoftDeleteModel):
    """Water Quality Testing records with rule-based purifier recommendation."""
    WATER_SOURCE_CHOICES = [
        ("corporation", "Corporation / Municipal Water"),
        ("borewell", "Borewell Water"),
        ("tanker", "Tanker Water"),
        ("open_well", "Open Well"),
        ("other", "Other Source"),
    ]
    TECH_RECOMMENDATION_CHOICES = [
        ("UV", "UV Purifier"),
        ("UF", "UF Gravity/Pressure Purifier"),
        ("RO", "Standard RO Purifier"),
        ("RO_UV", "RO + UV Purifier"),
        ("RO_UV_UF", "RO + UV + UF with TDS Controller"),
        ("WATER_SOFTENER", "Water Softener System"),
        ("RO_SOFTENER", "Heavy Duty RO + Softener Pre-treatment"),
        ("COMMERCIAL_RO", "Commercial RO Plant"),
        ("INDUSTRIAL_RO", "Industrial RO System"),
    ]

    test_code = models.CharField(max_length=50, unique=True, blank=True, null=True)
    customer = models.ForeignKey(Customer, on_delete=models.CASCADE, related_name="water_tests")
    customer_site = models.ForeignKey(CustomerSite, on_delete=models.SET_NULL, null=True, blank=True, related_name="water_tests")
    water_source = models.CharField(max_length=50, choices=WATER_SOURCE_CHOICES, default="corporation")
    
    # Readings
    input_tds = models.DecimalField(max_digits=8, decimal_places=2, help_text="Input TDS in ppm")
    output_tds = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True, help_text="Output TDS in ppm (if tested on installed purifier)")
    ph_value = models.DecimalField(max_digits=4, decimal_places=2, null=True, blank=True, help_text="pH reading (0-14)")
    hardness = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True, help_text="Water Hardness in ppm/mg/L")
    turbidity = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True, help_text="Turbidity in NTU")
    conductivity = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True, help_text="Electrical conductivity in µS/cm")
    
    test_date = models.DateField(default=timezone.now)
    tested_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name="water_tests_conducted")
    technician_name = models.CharField(max_length=150, blank=True, null=True)
    
    # Recommendation
    recommended_technology = models.CharField(max_length=50, choices=TECH_RECOMMENDATION_CHOICES, blank=True, null=True)
    recommended_product = models.ForeignKey(Product, on_delete=models.SET_NULL, null=True, blank=True, related_name="water_test_recommendations")
    customer_summary = models.TextField(blank=True, null=True, help_text="Customer-friendly explanation of water quality")
    test_notes = models.TextField(blank=True, null=True)
    image_url = models.CharField(max_length=500, blank=True, null=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-test_date", "-id"]

    def save(self, *args, **kwargs):
        if not self.test_code:
            last = WaterQualityTest.objects.order_by("-id").first()
            next_id = (last.id + 1) if last else 1
            self.test_code = f"WQT-{1000 + next_id}"

        # Rule-based recommendation engine based on verified technical rules
        if not self.recommended_technology and self.input_tds is not None:
            tds = float(self.input_tds)
            hard = float(self.hardness) if self.hardness else 0.0

            if tds < 200 and hard < 150:
                self.recommended_technology = "UV"
                self.customer_summary = f"Water TDS is low ({tds:.0f} ppm). Pure and healthy mineral content. UV purification is recommended to eliminate microbial contaminants without demineralization."
            elif tds <= 500:
                self.recommended_technology = "RO_UV"
                self.customer_summary = f"Water TDS is moderate ({tds:.0f} ppm). An RO + UV water purifier is recommended to optimize TDS and eliminate chemical and biological impurities."
            elif tds <= 2000:
                self.recommended_technology = "RO_UV_UF"
                self.customer_summary = f"Water TDS is high ({tds:.0f} ppm). A multi-stage RO + UV + UF system with TDS controller and mineral cartridge is required."
            else:
                self.recommended_technology = "RO_SOFTENER"
                self.customer_summary = f"Water TDS is very high ({tds:.0f} ppm) with elevated hardness ({hard:.0f} ppm). A heavy-duty commercial/residential RO system with water softener pre-treatment is recommended."

        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.test_code} - {self.customer.name} (TDS: {self.input_tds} ppm)"


# ============================================================
# 🧾 Document Headers
# ============================================================


class DocumentHeaderBase(SoftDeleteModel):
    """Common header fields across all CRM documents."""
    DOC_STATUS_CHOICES = [
        ("Draft", "Draft"),
        ("Open", "Open"),
        ("Closed", "Closed"),
        ("Canceled", "Canceled"),
    ]

    doc_num = models.BigIntegerField(unique=True, blank=True, null=True)
    customer = models.ForeignKey(Customer, on_delete=models.SET_NULL, null=True)
    doc_date = models.DateField(default=timezone.now)
    status = models.CharField(max_length=20, choices=DOC_STATUS_CHOICES, default="Draft")
    executivename = models.CharField(max_length=30, blank=True, null=True)
    canceled = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class Quotation(DocumentHeaderBase):
    quotation_num = models.CharField(max_length=50, blank=True, null=True, unique=True)
    customer_site = models.ForeignKey(CustomerSite, on_delete=models.SET_NULL, null=True, blank=True, related_name="quotations")
    water_test = models.ForeignKey(WaterQualityTest, on_delete=models.SET_NULL, null=True, blank=True, related_name="quotations")
    installation_charges = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    transportation_charges = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    additional_charges = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    revision_number = models.PositiveIntegerField(default=1)
    parent_quotation = models.ForeignKey("self", on_delete=models.SET_NULL, null=True, blank=True, related_name="revisions")
    overall_discount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    subtotal = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    total_tax = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    overall_total = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    grand_total = models.DecimalField(max_digits=15, decimal_places=2, default=0)

    def save(self, *args, **kwargs):
        if not self.doc_num:
            last = Quotation.objects.aggregate(models.Max("doc_num"))["doc_num__max"] or 0
            self.doc_num = last + 1
        
        # Auto-generate quotation_num if missing
        if not self.quotation_num:
            self.quotation_num = f"QO-{self.doc_num:04d}"
            
        super().save(*args, **kwargs)

    def recalculate_totals(self):
        """Automatically update totals based on quotation lines and extra charges."""
        subtotal = Decimal(0)
        total_tax = Decimal(0)
        for line in self.items.all():
            qty = Decimal(line.quantity or 0)
            price = Decimal(line.price or 0)
            disc = Decimal(line.discount_percent or 0)
            tax = Decimal(line.tax_percent or 0)

            base = qty * price
            discount_amt = (base * disc) / 100
            taxable = base - discount_amt
            tax_amt = (taxable * tax) / 100

            subtotal += taxable
            total_tax += tax_amt

        extra = Decimal(self.installation_charges or 0) + Decimal(self.transportation_charges or 0) + Decimal(self.additional_charges or 0)
        self.subtotal = subtotal + extra
        self.total_tax = total_tax
        self.overall_total = self.subtotal + total_tax
        self.grand_total = max(Decimal(0), self.overall_total - Decimal(self.overall_discount or 0))
        self.save()


class SalesOrder(DocumentHeaderBase):
    PAYMENT_STATUS_CHOICES = [
        ("PENDING", "Pending"),
        ("PARTIAL", "Partial"),
        ("PAID", "Paid"),
    ]
    DELIVERY_STATUS_CHOICES = [
        ("PENDING", "Pending"),
        ("SCHEDULED", "Scheduled"),
        ("DELIVERED", "Delivered"),
    ]

    sales_order_num = models.CharField(max_length=50, blank=True, null=True, unique=True)
    quotation = models.ForeignKey(Quotation, on_delete=models.SET_NULL, null=True, blank=True, related_name="sales_orders")
    customer_site = models.ForeignKey(CustomerSite, on_delete=models.SET_NULL, null=True, blank=True, related_name="sales_orders")
    installation_charges = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    transportation_charges = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    advance_payment_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    payment_status = models.CharField(max_length=20, choices=PAYMENT_STATUS_CHOICES, default="PENDING")
    installation_required = models.BooleanField(default=True)
    delivery_status = models.CharField(max_length=20, choices=DELIVERY_STATUS_CHOICES, default="PENDING")
    overall_discount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    subtotal = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    total_tax = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    overall_total = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    grand_total = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    sales_order_id = models.BigIntegerField(blank=True, null=True) # For linking

    def save(self, *args, **kwargs):
        # Always maintain doc_num for backward compatibility
        if not self.doc_num:
            last = SalesOrder.objects.aggregate(models.Max("doc_num"))["doc_num__max"] or 0
            self.doc_num = last + 1
        
        # Auto-generate sales_order_num by finding max SO-XXXX value (independent of doc_num)
        if not self.sales_order_num:
            import re
            
            # Find the highest existing SO number
            # We filter for ones that match the pattern roughly to avoid fetching everything
            # SQLite regex support is limited by default in Django without plugins, so we fetch only relevant potential matches
            # 'SO-' prefix is a good enough filter
            existing_ids = SalesOrder.objects.filter(sales_order_num__startswith='SO-').values_list('sales_order_num', flat=True)
            
            max_num = 0
            for order_id in existing_ids:
                if not order_id: continue
                # Robustly extract the number
                match = re.search(r'SO-(\d+)', str(order_id))
                if match:
                    try:
                        num = int(match.group(1))
                        if num > max_num:
                            max_num = num
                    except ValueError:
                        continue
            
            next_num = max_num + 1
            self.sales_order_num = f"SO-{next_num:04d}"
            
        super().save(*args, **kwargs)

    def recalculate_totals(self):
        subtotal = Decimal(0)
        total_tax = Decimal(0)
        # Using 'lines' related name
        for line in self.lines.all():
            qty = Decimal(line.quantity or 0)
            price = Decimal(line.price or 0)
            disc = Decimal(line.discount_percent or 0)
            tax = Decimal(line.gst_percent if hasattr(line, 'gst_percent') else (line.tax_percent if hasattr(line, 'tax_percent') else 0) or 0) # SalesOrderLine uses gst_percent usually? Accessing property might fail if not field?
            # Check SalesOrderLine model def. Serializer has gst_percent method.
            # Usually model has 'tax_percent' or 'gst_rate' or it's on product?
            # Let's check SalesOrderLine definition in models.py? 
            # Assuming 'tax_percent' field exists on line like Quotation/Invoice.
            
            # Actually, let's keep it simple and consistent with Quotation logic
            # If fields differ, we might need to adjust.
            # But earlier DB schema check showed lines usually share structure.
            
            base = qty * price
            discount_amt = (base * disc) / 100
            taxable = base - discount_amt
            tax_amt = (taxable * tax) / 100
            
            subtotal += taxable
            total_tax += tax_amt

        self.subtotal = subtotal
        self.total_tax = total_tax
        self.overall_total = subtotal + total_tax
        self.grand_total = self.overall_total - self.overall_discount
        self.save()


class Delivery(DocumentHeaderBase):
    overall_discount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    subtotal = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    total_tax = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    overall_total = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    grand_total = models.DecimalField(max_digits=15, decimal_places=2, default=0)

    def save(self, *args, **kwargs):
        if not self.doc_num:
            last = Delivery.objects.aggregate(models.Max("doc_num"))["doc_num__max"] or 4000
            self.doc_num = last + 1
        super().save(*args, **kwargs)

    def recalculate_totals(self):
        subtotal = Decimal(0)
        total_tax = Decimal(0)
        for line in self.lines.all():
            qty = Decimal(line.quantity or 0)
            price = Decimal(line.price or 0)
            disc = Decimal(line.discount_percent or 0)
            tax = Decimal(line.tax_percent or 0)
            
            base = qty * price
            discount_amt = (base * disc) / 100
            taxable = base - discount_amt
            tax_amt = (taxable * tax) / 100
            
            subtotal += taxable
            total_tax += tax_amt

        self.subtotal = subtotal
        self.total_tax = total_tax
        self.overall_total = subtotal + total_tax
        self.grand_total = self.overall_total - self.overall_discount
        self.save()


class Invoice(DocumentHeaderBase):
    INVOICE_TYPE_CHOICES = [
        ("PRODUCT_SALES", "Product Sales"),
        ("INSTALLATION", "Installation"),
        ("SERVICE", "Service / Repair"),
        ("AMC", "AMC Contract"),
        ("SPARE_PARTS", "Spare Parts"),
    ]
    PAYMENT_STATUS_CHOICES = [
        ("UNPAID", "Unpaid"),
        ("PARTIAL", "Partially Paid"),
        ("PAID", "Paid"),
        ("REFUNDED", "Refunded"),
    ]

    invoice_num = models.CharField(max_length=50, blank=True, null=True, unique=True)
    invoice_type = models.CharField(max_length=30, choices=INVOICE_TYPE_CHOICES, default="PRODUCT_SALES")
    customer_site = models.ForeignKey(CustomerSite, on_delete=models.SET_NULL, null=True, blank=True, related_name="invoices")
    service_call = models.ForeignKey("ServiceCall", on_delete=models.SET_NULL, null=True, blank=True, related_name="invoices")
    amc_contract = models.ForeignKey("AMCContract", on_delete=models.SET_NULL, null=True, blank=True, related_name="invoices")
    paid_amount = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    payment_status = models.CharField(max_length=20, choices=PAYMENT_STATUS_CHOICES, default="UNPAID")
    overall_discount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    subtotal = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    total_tax = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    overall_total = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    grand_total = models.DecimalField(max_digits=15, decimal_places=2, default=0)

    def save(self, *args, **kwargs):
        if not self.doc_num:
            last = Invoice.objects.aggregate(models.Max("doc_num"))["doc_num__max"] or 0
            self.doc_num = last + 1
        
        # Auto-generate invoice_num if missing
        if not self.invoice_num:
            import re
            
            # Find the highest existing IN number
            existing_ids = Invoice.objects.filter(invoice_num__startswith='IN-').values_list('invoice_num', flat=True)
            
            max_num = 0
            for inv_num in existing_ids:
                if not inv_num: continue
                match = re.search(r'IN-(\d+)', str(inv_num))
                if match:
                    try:
                        num = int(match.group(1))
                        if num > max_num:
                            max_num = num
                    except ValueError:
                        continue
            
            next_num = max_num + 1
            self.invoice_num = f"IN-{next_num:04d}"
            
        super().save(*args, **kwargs)

    def recalculate_totals(self):
        """Automatically update totals based on invoice lines."""
        subtotal = Decimal(0)
        total_tax = Decimal(0)
        for line in self.lines.all():
            qty = Decimal(line.quantity or 0)
            price = Decimal(line.price or 0)
            disc = Decimal(line.discount_percent or 0)
            tax = Decimal(line.tax_percent or 0)

            base = qty * price
            discount_amt = (base * disc) / 100
            taxable = base - discount_amt
            tax_amt = (taxable * tax) / 100

            subtotal += taxable
            total_tax += tax_amt

        self.subtotal = subtotal
        self.total_tax = total_tax
        self.overall_total = subtotal + total_tax
        self.grand_total = self.overall_total - self.overall_discount
        self.save()


# ============================================================
# 📦 Document Lines
# ============================================================


class EnquiryItem(models.Model):
    """
    Simple, self-contained model for items within an enquiry.
    Each record represents a product line in an enquiry.
    """
    enquiry = models.ForeignKey(
        "Inquiry",
        on_delete=models.CASCADE,
        related_name="enquiry_items"
    )
    product = models.CharField(max_length=255)
    quantity = models.PositiveIntegerField(default=1)
    remarks = models.TextField(blank=True, null=True)
    price = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.product} ({self.quantity})"


class LineBase(models.Model):
    """Common line structure for all document line tables."""
    line_num = models.PositiveIntegerField()
    item = models.ForeignKey(Product, on_delete=models.SET_NULL, null=True)
    uom = models.CharField(max_length=50, blank=True, null=True)
    quantity = models.DecimalField(max_digits=19, decimal_places=6)
    open_qty = models.DecimalField(max_digits=19, decimal_places=6, default=0)
    price = models.DecimalField(max_digits=19, decimal_places=6, default=0)
    discount_percent = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    tax_code = models.CharField(max_length=50, blank=True, null=True)
    row_status = models.CharField(max_length=20, default="Open")
    hsn_code = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    tax_percent = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    line_total = models.DecimalField(max_digits=19, decimal_places=6, default=0)

    base_doc_type = models.CharField(max_length=3, blank=True, null=True)
    base_doc_entry = models.BigIntegerField(blank=True, null=True)
    base_line = models.PositiveIntegerField(blank=True, null=True)
    serial_number = models.CharField(max_length=100, blank=True, null=True)

    class Meta:
        abstract = True


# ============================================================
# 🧾 Inquiry Models — FULLY UPDATED
# ============================================================


class Inquiry(DocumentHeaderBase):
    """
    Represents the enquiry header information.
    Matches fields from Enquiry.jsx frontend.
    """
    SOURCE_CHOICES = [
        ("Walk-in", "Walk-in"),
        ("Phone", "Phone"),
        ("Online", "Online"),
        ("Reference", "Reference"),
        ("Existing Customer", "Existing Customer"),
    ]

    STATUS_CHOICES = [
        ("open", "open"),
        ("converted", "converted"),
        ("processed", "processed"),
        ("missed", "missed"),
    ]

    source = models.CharField(
        max_length=50, 
        choices=SOURCE_CHOICES, 
        blank=True, 
        null=True
    )
    status = models.CharField(
        max_length=20, 
        choices=STATUS_CHOICES, 
        default="open"
    )
    next_followup = models.DateField(blank=True, null=True)  # ✅ NEW
    remarks = models.TextField(blank=True, null=True)  # ✅ NEW

    def save(self, *args, **kwargs):
        if not self.doc_num:
            last = Inquiry.objects.aggregate(models.Max("doc_num"))["doc_num__max"] or 0
            self.doc_num = last + 1
        super().save(*args, **kwargs)

    def __str__(self):
        return f"ENQ-{self.doc_num} - {self.customer.name if self.customer else 'No Customer'}"


class InquiryLine(LineBase):
    """
    Line items for an enquiry document.
    Matches frontend Enquiry.jsx items table.
    """
    doc_entry = models.ForeignKey(Inquiry, on_delete=models.CASCADE, related_name="items")
    remarks = models.TextField(blank=True, null=True)

    def __str__(self):
        return f"Item {self.line_num} - {self.item.product_code if self.item else 'No Product'}"


class InquiryActivity(models.Model):
    """
    Tracks activities related to an enquiry.
    Matches frontend Enquiry.jsx activities section.
    """
    ACTIVITY_TYPE_CHOICES = [
        ("Call", "Call"),
        ("Email", "Email"),
        ("Visit", "Visit"),
        ("Meeting", "Meeting"),
        ("Follow-up", "Follow-up"),
    ]

    inquiry = models.ForeignKey(
        Inquiry, 
        on_delete=models.CASCADE, 
        related_name="activities"
    )
    activity_id = models.CharField(max_length=20, blank=True, null=True)
    activity_date = models.DateField(blank=True, null=True)
    next_followup = models.DateField(blank=True, null=True)
    activity_type = models.CharField(
        max_length=50, 
        choices=ACTIVITY_TYPE_CHOICES, 
        blank=True, 
        null=True
    )
    details = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.activity_id:
            last_id = InquiryActivity.objects.count() + 1000
            self.activity_id = f"ACT-{last_id}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.activity_id} - {self.activity_type or 'No Type'}"


class QuotationLine(LineBase):
    doc_entry = models.ForeignKey(Quotation, on_delete=models.CASCADE, related_name="items")
    remarks = models.TextField(blank=True, null=True)

    def __str__(self):
        return f"Quotation Line {self.line_num} - {self.item.product_code if self.item else 'No Product'}"


class SalesOrderLine(LineBase):
    doc_entry = models.ForeignKey(SalesOrder, on_delete=models.CASCADE, related_name="lines")


class DeliveryLine(LineBase):
    doc_entry = models.ForeignKey(Delivery, on_delete=models.CASCADE, related_name="lines")


class InvoiceLine(LineBase):
    doc_entry = models.ForeignKey(Invoice, on_delete=models.CASCADE, related_name="lines")


# ============================================================
# 🔄 Doc Flow Link Ledger
# ============================================================


class DocType(models.Model):
    """Defines all supported document types (INQ, QUT, ORD, DLV, INV)."""
    code = models.CharField(max_length=3, primary_key=True)
    name = models.CharField(max_length=50)

    def __str__(self):
        return self.name


class DocFlowLink(models.Model):
    """Tracks every copy or reversal between documents."""
    source_doc_type = models.ForeignKey(DocType, on_delete=models.CASCADE, related_name="source_links")
    source_doc_entry = models.BigIntegerField()
    source_line = models.PositiveIntegerField()
    target_doc_type = models.ForeignKey(DocType, on_delete=models.CASCADE, related_name="target_links")
    target_doc_entry = models.BigIntegerField()
    target_line = models.PositiveIntegerField()
    qty_copied = models.DecimalField(max_digits=19, decimal_places=6)
    created_at = models.DateTimeField(auto_now_add=True)
    reversed_of_id = models.BigIntegerField(blank=True, null=True)

    def __str__(self):
        return f"{self.source_doc_type_id}:{self.source_doc_entry} → {self.target_doc_type_id}:{self.target_doc_entry}"


# ============================================================
# 💰 Accounting & Payments
# ============================================================


class Payment(SoftDeleteModel):
    PAYMENT_TYPE_CHOICES = [
        ("ADVANCE", "Advance Payment"),
        ("INVOICE_PAYMENT", "Invoice Payment"),
        ("REFUND", "Refund"),
    ]
    STATUS_CHOICES = [
        ("SUCCESS", "Success"),
        ("PENDING", "Pending"),
        ("FAILED", "Failed"),
        ("REFUNDED", "Refunded"),
    ]

    invoice = models.ForeignKey(Invoice, on_delete=models.SET_NULL, null=True, blank=True, related_name="payments")
    customer = models.ForeignKey(Customer, on_delete=models.SET_NULL, null=True, blank=True, related_name="payments")
    sales_order = models.ForeignKey(SalesOrder, on_delete=models.SET_NULL, null=True, blank=True, related_name="payments")
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    method = models.CharField(max_length=50, blank=True, null=True)
    payment_type = models.CharField(max_length=20, choices=PAYMENT_TYPE_CHOICES, default="INVOICE_PAYMENT")
    reference_number = models.CharField(max_length=100, blank=True, null=True, unique=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="SUCCESS")
    notes = models.TextField(blank=True, null=True)
    paid_at = models.DateTimeField(default=timezone.now)


# ============================================================
# 🛠️ Service Management
# ============================================================


class ServiceCallOld(SoftDeleteModel):
    customer = models.ForeignKey(Customer, on_delete=models.SET_NULL, null=True, related_name="service_calls")
    product = models.ForeignKey(Product, on_delete=models.SET_NULL, null=True, blank=True)
    issue = models.TextField(blank=True, null=True)
    priority = models.CharField(max_length=20, default="Low", choices=[
        ("Low", "Low"),
        ("Medium", "Medium"),
        ("High", "High"),
        ("Critical", "Critical"),
    ])
    status = models.CharField(max_length=20, default="Logged", choices=[
        ("Logged", "Logged"),
        ("InProgress", "In Progress"),
        ("Resolved", "Resolved"),
        ("Closed", "Closed"),
    ])
    technician = models.ForeignKey("Technician", on_delete=models.SET_NULL, null=True, blank=True)
    description = models.CharField(max_length=100)
    date = models.DateField(default=timezone.now)
    notes = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    closed_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"ServiceCall {self.id} - {self.customer.name if self.customer else 'No Customer'}"


class Technician(SoftDeleteModel):
    user = models.OneToOneField(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='technician_profile')
    branch = models.ForeignKey(Branch, on_delete=models.SET_NULL, null=True, blank=True, related_name='technicians')
    code = models.CharField(max_length=50, unique=True)
    name = models.CharField(max_length=255)
    phone = models.CharField(max_length=15, blank=True, null=True)
    email = models.EmailField(blank=True, null=True)
    skills = models.TextField(blank=True, null=True)
    STATUS_CHOICES = [
        ("Available", "Available"),
        ("Busy", "Busy"),
        ("On Leave", "On Leave"),
    ]
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="Available")

    def __str__(self):
        return f"{self.code} - {self.name}"


class TechnicianSchedule(models.Model):
    technician = models.ForeignKey(Technician, on_delete=models.CASCADE, related_name="schedules")
    service_call = models.ForeignKey("ServiceCall", on_delete=models.SET_NULL, null=True, blank=True) # type: ignore
    start_time = models.DateTimeField()
    end_time = models.DateTimeField()
    notes = models.TextField(blank=True, null=True)


# ============================================================
# 🧰 Equipment & AMC
# ============================================================


class Equipment(SoftDeleteModel):
    STATUS_CHOICES = [
        ("pending_installation", "Pending Installation"),
        ("active", "Active"),
        ("under_repair", "Under Repair"),
        ("inactive", "Inactive"),
        ("replaced", "Replaced"),
        ("decommissioned", "Decommissioned"),
    ]

    serial = models.CharField(max_length=255, unique=True)
    model = models.CharField(max_length=255)
    product = models.ForeignKey(Product, on_delete=models.SET_NULL, null=True, blank=True, related_name="installed_equipment")
    customer = models.ForeignKey(Customer, on_delete=models.SET_NULL, null=True, blank=True, related_name="equipment")
    customer_site = models.ForeignKey(CustomerSite, on_delete=models.SET_NULL, null=True, blank=True, related_name="equipment")
    sales_order = models.ForeignKey(SalesOrder, on_delete=models.SET_NULL, null=True, blank=True, related_name="equipment")
    installation = models.ForeignKey("Installation", on_delete=models.SET_NULL, null=True, blank=True, related_name="installed_units")
    purchase_date = models.DateField(null=True, blank=True)
    installation_date = models.DateField(null=True, blank=True)
    warranty_start_date = models.DateField(null=True, blank=True)
    warranty_end_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default="active")
    last_service_date = models.DateField(null=True, blank=True)
    next_service_date = models.DateField(null=True, blank=True)
    notes = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.serial} - {self.model}"


class AMCContract(SoftDeleteModel):
    """
    AMC / Warranty Contract Header
    Supports multiple equipment via AMCContractEquipment
    """
    CONTRACT_TYPE_CHOICES = [
        ('Warranty', 'Warranty'),
        ('AMC Contract', 'AMC Contract'),
        ('Extended Warranty', 'Extended Warranty'),
        ('Comprehensive Coverage', 'Comprehensive Coverage'),
    ]

    PAYMENT_STATUS_CHOICES = [
        ('Pending', 'Pending'),
        ('Paid', 'Paid'),
        ('Partial', 'Partial'),
        ('Overdue', 'Overdue'),
    ]

    # Header Info
    contract_id = models.CharField(max_length=50, unique=True, blank=True, null=True) # E.g. AMC-12345
    customer = models.ForeignKey(Customer, on_delete=models.SET_NULL, null=True, related_name="contracts")
    contract_type = models.CharField(max_length=50, choices=CONTRACT_TYPE_CHOICES, default='Warranty')

    # Dates
    start_date = models.DateField()
    end_date = models.DateField()

    # Commercials
    contract_value = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    response_time = models.IntegerField(default=24, help_text="Response time in hours")
    payment_terms = models.CharField(max_length=50, default="Annual Advance")

    # Details
    coverage_details = models.TextField(blank=True, null=True)
    terms_conditions = models.TextField(blank=True, null=True)

    # Renewal Section
    plan = models.ForeignKey("AMCPlan", on_delete=models.SET_NULL, null=True, blank=True, related_name="contracts")
    used_visits = models.PositiveIntegerField(default=0)
    auto_renew = models.BooleanField(default=False)
    contract_status = models.CharField(
        max_length=20,
        choices=[("ACTIVE", "Active"), ("EXPIRED", "Expired"), ("CANCELLED", "Cancelled"), ("RENEWED", "Renewed")],
        default="ACTIVE"
    )
    renewed_from = models.ForeignKey("self", on_delete=models.SET_NULL, null=True, blank=True, related_name="renewals")
    renewal_date = models.DateField(blank=True, null=True)
    revised_value = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    payment_status = models.CharField(max_length=20, choices=PAYMENT_STATUS_CHOICES, default='Pending')

    def __str__(self):
        return f"{self.contract_id} - {self.customer.name if self.customer else 'No Customer'}"


class AMCContractEquipment(models.Model):
    """
    Equipment covered under an AMC/Warranty Contract
    """
    STATUS_CHOICES = [
        ('Active', 'Active'),
        ('Inactive', 'Inactive'),
        ('Replaced', 'Replaced'),
    ]

    amc_contract = models.ForeignKey(AMCContract, on_delete=models.CASCADE, related_name="equipment_covered")
    product_model = models.CharField(max_length=255)
    serial_number = models.CharField(max_length=255)
    part_number = models.CharField(max_length=255, blank=True, null=True)
    installation_date = models.DateField(default=timezone.now)
    warranty_end = models.DateField(blank=True, null=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Active')

    def __str__(self):
        return f"{self.product_model} ({self.serial_number})"



# ============================================================
# 🏢 Company Info & Leads
# ============================================================


class Company(models.Model):
    name = models.CharField(max_length=255)
    address = models.TextField(blank=True, null=True)
    phone = models.CharField(max_length=20, blank=True, null=True)
    email = models.EmailField(blank=True, null=True)
    gst_number = models.CharField(max_length=50, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


class Lead(SoftDeleteModel):
    STAGE_CHOICES = [
        ("NEW_LEAD", "New Lead"),
        ("CONTACTED", "Contacted"),
        ("WATER_TEST_PENDING", "Water Test Pending"),
        ("WATER_TEST_COMPLETED", "Water Test Completed"),
        ("PRODUCT_RECOMMENDED", "Product Recommended"),
        ("QUOTATION_SENT", "Quotation Sent"),
        ("NEGOTIATION", "Negotiation"),
        ("WON", "Won"),
        ("LOST", "Lost"),
    ]

    customer = models.ForeignKey(Customer, on_delete=models.SET_NULL, null=True, related_name="leads")
    customer_site = models.ForeignKey(CustomerSite, on_delete=models.SET_NULL, null=True, blank=True, related_name="leads")
    assigned_to = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name="assigned_leads")
    water_test = models.ForeignKey(WaterQualityTest, on_delete=models.SET_NULL, null=True, blank=True, related_name="leads")
    source = models.CharField(max_length=255, blank=True, null=True)
    status = models.CharField(max_length=100, default="new")
    stage = models.CharField(max_length=50, choices=STAGE_CHOICES, default="NEW_LEAD")
    follow_up_date = models.DateField(null=True, blank=True)
    notes = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Lead: {self.customer.name if self.customer else 'Unknown'} ({self.stage})"
    

class ServiceCall(SoftDeleteModel):
    """Main Service Call Header - Extended for Water Purifier Field Service ERP"""

    # Status & Priority with SHORT codes (legacy compatible)
    STATUS_CHOICES = [
        ('O', 'Open'),
        ('IP', 'In Progress'),
        ('R', 'Resolved'),
        ('CL', 'Closed'),
    ]

    WORKFLOW_STATUS_CHOICES = [
        ('NEW', 'New'),
        ('ASSIGNED', 'Assigned'),
        ('SCHEDULED', 'Scheduled'),
        ('EN_ROUTE', 'En Route'),
        ('IN_PROGRESS', 'In Progress'),
        ('WAITING_FOR_PARTS', 'Waiting For Parts'),
        ('RESOLVED', 'Resolved'),
        ('CLOSED', 'Closed'),
        ('CANCELLED', 'Cancelled'),
    ]

    SERVICE_CATEGORY_CHOICES = [
        ('installation', 'Installation'),
        ('repair', 'Repair'),
        ('general_maintenance', 'General Maintenance'),
        ('filter_replacement', 'Filter Replacement'),
        ('membrane_replacement', 'Membrane Replacement'),
        ('water_leakage', 'Water Leakage'),
        ('low_water_flow', 'Low Water Flow'),
        ('bad_water_taste', 'Bad Water Taste'),
        ('electrical_issue', 'Electrical Issue'),
        ('inspection', 'Inspection'),
    ]

    PRIORITY_CHOICES = [
        ('L', 'Low'),
        ('M', 'Medium'),
        ('H', 'High'),
        ('C', 'Critical'),
    ]

    # Call ID
    call_num = models.CharField(
        max_length=15,
        unique=True,
        blank=True,
        null=True
    )

    # Customer & Site Reference
    customer = models.ForeignKey(
        Customer,
        on_delete=models.SET_NULL,
        null=True,
        related_name="service_calls_new"
    )
    customer_site = models.ForeignKey(
        CustomerSite,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="service_calls"
    )

    # Equipment Info (both legacy string and proper FK)
    equipment = models.CharField(max_length=100, blank=True, default="")
    equipment_item = models.ForeignKey(
        Equipment,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="service_calls"
    )
    assigned_technician = models.ForeignKey(
        Technician,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_service_calls"
    )

    # Call Details
    service_category = models.CharField(max_length=50, choices=SERVICE_CATEGORY_CHOICES, default="repair")
    call_date = models.DateField(default=timezone.now)
    scheduled_date = models.DateField(null=True, blank=True)
    priority = models.CharField(
        max_length=1,
        default='M',
        choices=PRIORITY_CHOICES
    )
    status = models.CharField(
        max_length=2,
        default='O',
        choices=STATUS_CHOICES
    )
    workflow_status = models.CharField(
        max_length=30,
        default='NEW',
        choices=WORKFLOW_STATUS_CHOICES
    )

    # Optional Fields
    contract = models.CharField(max_length=50, blank=True, null=True)
    amc_contract = models.ForeignKey(
        AMCContract,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="service_calls"
    )
    problem_description = models.TextField()
    resolution_summary = models.TextField(blank=True, null=True)
    charges = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    is_locked = models.BooleanField(default=False, help_text="Locked against technician edits after closure")
    notes = models.TextField(blank=True, null=True)

    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    closed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['customer', '-created_at']),
            models.Index(fields=['status']),
        ]

    def __str__(self):
        return f"{self.call_num} - {self.customer.name if self.customer else 'N/A'}"

    def save(self, *args, **kwargs):
        if not self.call_num:
            last = ServiceCall.objects.all().order_by('-id').first()
            if last and last.call_num:
                try:
                    last_num = int(last.call_num.split('-')[1])
                    self.call_num = f"SC-{last_num + 1}"
                except (ValueError, IndexError):
                    self.call_num = f"SC-1001"
            else:
                self.call_num = f"SC-1001"
        if self.status == 'CL' and not self.closed_at:
            self.closed_at = timezone.now()
        super().save(*args, **kwargs)


class ServiceCallTechnician(models.Model):
    """Technician Assignment - Optimized"""

    TECH_STATUS_CHOICES = [
        ('S', 'Scheduled'),
        ('IP', 'In Progress'),
        ('C', 'Completed'),
        ('X', 'Cancelled'),
    ]

    service_call = models.ForeignKey(
        ServiceCall,
        on_delete=models.CASCADE,
        related_name="technicians"
    )

    # Technician info
    technician = models.CharField(max_length=100)
    scheduled_date = models.DateField()
    start_time = models.TimeField()
    end_time = models.TimeField()

    # Duration (auto-calculated)
    duration_hours = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=0
    )






    # Status
    status = models.CharField(
        max_length=2,
        default='S',
        choices=TECH_STATUS_CHOICES
    )

    notes = models.TextField(blank=True, null=True)

    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['scheduled_date', 'start_time']
        indexes = [
            models.Index(fields=['service_call', 'scheduled_date']),
        ]

    def __str__(self):
        return f"{self.service_call.call_num} - {self.technician}"

    def save(self, *args, **kwargs):
        if self.start_time and self.end_time:
            from datetime import datetime
            start = datetime.combine(datetime.today(), self.start_time)
            end = datetime.combine(datetime.today(), self.end_time)
            duration = (end - start).total_seconds() / 3600
            self.duration_hours = max(Decimal('0'), Decimal(str(duration)))
        super().save(*args, **kwargs)


class ServiceCallResolution(models.Model):
    """Resolution - Optimized"""

    RESOLUTION_STATUS_CHOICES = [
        ('P', 'Partial'),
        ('F', 'Full'),
    ]

    service_call = models.ForeignKey(
        ServiceCall,
        on_delete=models.CASCADE,
        related_name="resolutions"
    )

    resolution_date = models.DateField()
    technician = models.CharField(max_length=100, blank=True, null=True)
    time_spent = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        blank=True,
        null=True
    )

    # Solution & Feedback
    solution_description = models.TextField(blank=True, null=True)
    customer_feedback = models.TextField(blank=True, null=True)
    status = models.CharField(
        max_length=1,
        default='P',
        choices=RESOLUTION_STATUS_CHOICES
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-resolution_date']
        indexes = [
            models.Index(fields=['service_call']),
        ]

    def __str__(self):
        return f"{self.service_call.call_num} - {self.get_status_display()}"


class ServiceCallExpense(models.Model):
    """Expense Tracking - Optimized"""

    EXPENSE_TYPE_CHOICES = [
        ('P', 'Parts'),
        ('L', 'Labor'),
        ('T', 'Travel'),
        ('M', 'Material'),
        ('O', 'Other'),
    ]

    service_call = models.ForeignKey(
        ServiceCall,
        on_delete=models.CASCADE,
        related_name="expenses"
    )

    # Expense type
    expense_type = models.CharField(
        max_length=1,
        choices=EXPENSE_TYPE_CHOICES,
        default='P'
    )

    # Details (shorter lengths)
    description = models.CharField(max_length=150, blank=True, null=True)
    quantity = models.DecimalField(max_digits=8, decimal_places=2, default=1)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Auto-calculated total
    total_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['service_call']),
        ]

    def __str__(self):
        return f"{self.service_call.call_num} - {self.get_expense_type_display()}"

    def save(self, *args, **kwargs):
        self.total_amount = self.quantity * self.unit_price
        super().save(*args, **kwargs)


class ServiceCallActivity(models.Model):
    """Activity Log - Optimized"""

    ACTIVITY_TYPE_CHOICES = [
        ('SV', 'Site Visit'),
        ('PC', 'Phone Call'),
        ('EM', 'Email'),
        ('PR', 'Parts Replaced'),
        ('TR', 'Training'),
        ('FU', 'Follow-up'),
        ('O', 'Other'),
    ]

    service_call = models.ForeignKey(
        ServiceCall,
        on_delete=models.CASCADE,
        related_name="activities"
    )

    # Activity type
    activity_type = models.CharField(
        max_length=2,
        choices=ACTIVITY_TYPE_CHOICES,
        default='SV'
    )

    activity_date = models.DateField()
    performed_by = models.CharField(max_length=100, blank=True, null=True)
    notes = models.TextField(blank=True, null=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-activity_date']
        indexes = [
            models.Index(fields=['service_call', 'activity_date']),
        ]

    def __str__(self):
        return f"{self.service_call.call_num} - {self.get_activity_type_display()}"


# ============================================================
# 🔔 Notifications
# ============================================================


class Notification(models.Model):
    RECIPIENT_CHOICES = [
        ('all', 'All Users'),
        ('admin', 'Admins Only'),
        ('specific', 'Specific User'),
    ]
    
    TYPE_CHOICES = [
        ('dob', 'Birthday'),
        ('payment', 'Payment Outstanding'),
        ('new_customer', 'New Customer'),
        ('stock', 'Low Stock'),
        ('other', 'Other'),
    ]

    recipient = models.ForeignKey(User, on_delete=models.CASCADE, null=True, blank=True)
    title = models.CharField(max_length=255)
    message = models.TextField()
    is_read = models.BooleanField(default=False)
    notification_type = models.CharField(max_length=50, choices=TYPE_CHOICES, default='other')
    created_at = models.DateTimeField(auto_now_add=True)
    related_id = models.IntegerField(null=True, blank=True)  # ID of related Customer/Invoice
    related_model = models.CharField(max_length=50, null=True, blank=True) # 'Customer', 'Invoice'

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.title} - {self.recipient}"


# ============================================================
# 📦 PHASE 4: INVENTORY & PURCHASE MANAGEMENT
# ============================================================


class Supplier(SoftDeleteModel):
    code = models.CharField(max_length=30, unique=True, blank=True, null=True)
    name = models.CharField(max_length=255)
    contact_person = models.CharField(max_length=150, blank=True, null=True)
    phone = models.CharField(max_length=30, blank=True, null=True)
    email = models.EmailField(blank=True, null=True)
    gstin = models.CharField(max_length=20, blank=True, null=True)
    address = models.TextField(blank=True, null=True)
    city = models.CharField(max_length=100, blank=True, null=True)
    state = models.CharField(max_length=100, blank=True, null=True)
    pincode = models.CharField(max_length=20, blank=True, null=True)
    payment_terms = models.CharField(max_length=100, blank=True, null=True, default="Net 30")
    notes = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        if not self.code:
            last = Supplier.objects.order_by("-id").first()
            next_id = (last.id + 1) if last else 1
            self.code = f"SUP-{1000 + next_id}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.code} - {self.name}"


class Warehouse(SoftDeleteModel):
    name = models.CharField(max_length=150)
    code = models.CharField(max_length=30, unique=True)
    branch = models.ForeignKey(Branch, on_delete=models.SET_NULL, null=True, blank=True, related_name="warehouses")
    address = models.TextField(blank=True, null=True)
    city = models.CharField(max_length=100, blank=True, null=True)
    is_main = models.BooleanField(default=False)
    manager = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name="managed_warehouses")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} ({self.code})"


class PurchaseOrder(SoftDeleteModel):
    STATUS_CHOICES = [
        ("DRAFT", "Draft"),
        ("ORDERED", "Ordered"),
        ("PARTIAL", "Partially Received"),
        ("RECEIVED", "Received"),
        ("CANCELLED", "Cancelled"),
    ]

    po_number = models.CharField(max_length=50, unique=True, blank=True, null=True)
    supplier = models.ForeignKey(Supplier, on_delete=models.PROTECT, related_name="purchase_orders")
    warehouse = models.ForeignKey(Warehouse, on_delete=models.PROTECT, related_name="purchase_orders")
    order_date = models.DateField(default=timezone.now)
    expected_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="DRAFT")
    subtotal = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    total_tax = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    grand_total = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    notes = models.TextField(blank=True, null=True)
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        if not self.po_number:
            last = PurchaseOrder.objects.order_by("-id").first()
            next_id = (last.id + 1) if last else 1
            self.po_number = f"PO-{1000 + next_id}"
        super().save(*args, **kwargs)

    def recalculate_totals(self):
        subtotal = Decimal(0)
        total_tax = Decimal(0)
        for line in self.lines.all():
            base = line.quantity * line.unit_price
            tax_amt = (base * line.tax_rate) / Decimal(100)
            subtotal += base
            total_tax += tax_amt
        self.subtotal = subtotal
        self.total_tax = total_tax
        self.grand_total = subtotal + total_tax
        self.save()

    def __str__(self):
        return f"{self.po_number} - {self.supplier.name}"


class PurchaseOrderLine(models.Model):
    purchase_order = models.ForeignKey(PurchaseOrder, on_delete=models.CASCADE, related_name="lines")
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    quantity = models.DecimalField(max_digits=12, decimal_places=2)
    received_qty = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    unit_price = models.DecimalField(max_digits=12, decimal_places=2)
    tax_rate = models.DecimalField(max_digits=5, decimal_places=2, default=18.0)
    line_total = models.DecimalField(max_digits=15, decimal_places=2, default=0)

    def save(self, *args, **kwargs):
        base = Decimal(self.quantity) * Decimal(self.unit_price)
        tax = (base * Decimal(self.tax_rate)) / Decimal(100)
        self.line_total = base + tax
        super().save(*args, **kwargs)


class Stock(models.Model):
    warehouse = models.ForeignKey(Warehouse, on_delete=models.CASCADE, related_name="stocks")
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="warehouse_stocks")
    quantity = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    reserved_quantity = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    min_stock_level = models.DecimalField(max_digits=12, decimal_places=2, default=5)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("warehouse", "product")

    @property
    def available_quantity(self):
        return max(Decimal(0), self.quantity - self.reserved_quantity)

    @property
    def is_low_stock(self):
        return self.available_quantity <= self.min_stock_level

    def __str__(self):
        return f"{self.warehouse.code} | {self.product.product_code}: {self.quantity}"


class TechnicianStock(models.Model):
    technician = models.ForeignKey(Technician, on_delete=models.CASCADE, related_name="allocated_stocks")
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="technician_stocks")
    quantity = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("technician", "product")

    def __str__(self):
        return f"Tech {self.technician.code} | {self.product.product_code}: {self.quantity}"


class StockMovement(models.Model):
    MOVEMENT_TYPE_CHOICES = [
        ("IN", "Stock In (Purchase/Return)"),
        ("OUT", "Stock Out (Sale/Dispatch)"),
        ("TRANSFER", "Warehouse Transfer"),
        ("RESERVE", "Stock Reserved"),
        ("RELEASE", "Reservation Released"),
        ("ADJUSTMENT", "Inventory Adjustment"),
        ("TECH_ISSUE", "Issued to Technician"),
        ("TECH_RETURN", "Returned by Technician"),
        ("SERVICE_CONSUME", "Consumed in Service"),
        ("DAMAGED", "Marked Damaged"),
    ]

    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="movements")
    warehouse = models.ForeignKey(Warehouse, on_delete=models.SET_NULL, null=True, blank=True, related_name="movements")
    technician = models.ForeignKey(Technician, on_delete=models.SET_NULL, null=True, blank=True, related_name="stock_movements")
    movement_type = models.CharField(max_length=30, choices=MOVEMENT_TYPE_CHOICES)
    quantity = models.DecimalField(max_digits=12, decimal_places=2)
    reference_type = models.CharField(max_length=50, blank=True, null=True, help_text="e.g. PurchaseOrder, ServiceCall, SalesOrder")
    reference_id = models.CharField(max_length=50, blank=True, null=True)
    notes = models.TextField(blank=True, null=True)
    performed_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.movement_type} | {self.product.product_code} ({self.quantity})"


class StockTransfer(SoftDeleteModel):
    STATUS_CHOICES = [
        ("PENDING", "Pending"),
        ("COMPLETED", "Completed"),
        ("CANCELLED", "Cancelled"),
    ]

    transfer_number = models.CharField(max_length=50, unique=True, blank=True, null=True)
    from_warehouse = models.ForeignKey(Warehouse, on_delete=models.PROTECT, related_name="outgoing_transfers")
    to_warehouse = models.ForeignKey(Warehouse, on_delete=models.PROTECT, null=True, blank=True, related_name="incoming_transfers")
    to_technician = models.ForeignKey(Technician, on_delete=models.PROTECT, null=True, blank=True, related_name="stock_transfers")
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    quantity = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="PENDING")
    transfer_date = models.DateField(default=timezone.now)
    notes = models.TextField(blank=True, null=True)
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.transfer_number:
            last = StockTransfer.objects.order_by("-id").first()
            next_id = (last.id + 1) if last else 1
            self.transfer_number = f"STR-{1000 + next_id}"
        super().save(*args, **kwargs)


class StockAdjustment(models.Model):
    ADJUSTMENT_TYPE_CHOICES = [
        ("ADD", "Add Stock"),
        ("SUBTRACT", "Deduct Stock"),
        ("DAMAGED", "Mark Damaged"),
    ]

    adjustment_number = models.CharField(max_length=50, unique=True, blank=True, null=True)
    warehouse = models.ForeignKey(Warehouse, on_delete=models.PROTECT, related_name="adjustments")
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    adjustment_type = models.CharField(max_length=20, choices=ADJUSTMENT_TYPE_CHOICES)
    quantity = models.DecimalField(max_digits=12, decimal_places=2)
    reason = models.TextField()
    adjusted_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.adjustment_number:
            last = StockAdjustment.objects.order_by("-id").first()
            next_id = (last.id + 1) if last else 1
            self.adjustment_number = f"ADJ-{1000 + next_id}"
        super().save(*args, **kwargs)


# ============================================================
# 🔧 PHASE 5: DELIVERY, INSTALLATION & EQUIPMENT LIFECYCLE
# ============================================================


class Installation(SoftDeleteModel):
    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("scheduled", "Scheduled"),
        ("assigned", "Assigned"),
        ("in_progress", "In Progress"),
        ("completed", "Completed"),
        ("cancelled", "Cancelled"),
    ]

    installation_num = models.CharField(max_length=50, unique=True, blank=True, null=True)
    customer = models.ForeignKey(Customer, on_delete=models.CASCADE, related_name="installations")
    customer_site = models.ForeignKey(CustomerSite, on_delete=models.SET_NULL, null=True, blank=True, related_name="installations")
    sales_order = models.ForeignKey(SalesOrder, on_delete=models.SET_NULL, null=True, blank=True, related_name="installations")
    assigned_technician = models.ForeignKey(Technician, on_delete=models.SET_NULL, null=True, blank=True, related_name="installations")
    scheduled_date = models.DateField(null=True, blank=True)
    installation_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="pending")
    notes = models.TextField(blank=True, null=True)
    customer_acknowledgement = models.BooleanField(default=False)
    acknowledged_by = models.CharField(max_length=150, blank=True, null=True)
    acknowledged_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        if not self.installation_num:
            last = Installation.objects.order_by("-id").first()
            next_id = (last.id + 1) if last else 1
            self.installation_num = f"INST-{1000 + next_id}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.installation_num} - {self.customer.name} ({self.status})"


class InstallationChecklist(models.Model):
    installation = models.OneToOneField(Installation, on_delete=models.CASCADE, related_name="checklist")
    confirm_customer = models.BooleanField(default=False)
    verify_model = models.BooleanField(default=False)
    verify_serial = models.BooleanField(default=False)
    inspect_location = models.BooleanField(default=False)
    check_water_connection = models.BooleanField(default=False)
    install_purifier = models.BooleanField(default=False)
    check_electrical = models.BooleanField(default=False)
    test_leakage = models.BooleanField(default=False)
    measure_input_tds = models.BooleanField(default=False)
    measure_output_tds = models.BooleanField(default=False)
    test_water_flow = models.BooleanField(default=False)
    explain_usage = models.BooleanField(default=False)
    capture_photos = models.BooleanField(default=False)
    obtain_acknowledgement = models.BooleanField(default=False)

    input_tds = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    output_tds = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    notes = models.TextField(blank=True, null=True)
    completed_at = models.DateTimeField(null=True, blank=True)


class InstallationMedia(models.Model):
    MEDIA_TYPE_CHOICES = [
        ("BEFORE", "Before Installation"),
        ("AFTER", "After Installation"),
        ("SIGNATURE", "Customer Signature"),
        ("OTHER", "Other"),
    ]

    installation = models.ForeignKey(Installation, on_delete=models.CASCADE, related_name="media")
    media_type = models.CharField(max_length=20, choices=MEDIA_TYPE_CHOICES, default="AFTER")
    file_url = models.CharField(max_length=500)
    caption = models.CharField(max_length=255, blank=True, null=True)
    uploaded_at = models.DateTimeField(auto_now_add=True)


class EquipmentWarranty(models.Model):
    WARRANTY_TYPE_CHOICES = [
        ("STANDARD", "Standard Manufacturer Warranty"),
        ("EXTENDED", "Extended Warranty"),
    ]
    STATUS_CHOICES = [
        ("ACTIVE", "Active"),
        ("EXPIRED", "Expired"),
        ("VOID", "Void"),
    ]

    equipment = models.ForeignKey(Equipment, on_delete=models.CASCADE, related_name="warranties")
    warranty_card_number = models.CharField(max_length=40, unique=True, blank=True, null=True)
    warranty_type = models.CharField(max_length=20, choices=WARRANTY_TYPE_CHOICES, default="STANDARD")
    start_date = models.DateField()
    end_date = models.DateField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="ACTIVE")
    terms = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.warranty_card_number:
            year = timezone.now().year
            prefix = f"WC-{year}-"
            last = (
                EquipmentWarranty.objects.filter(warranty_card_number__startswith=prefix)
                .order_by("-warranty_card_number")
                .first()
            )
            next_num = 1
            if last and last.warranty_card_number:
                try:
                    next_num = int(last.warranty_card_number.rsplit("-", 1)[-1]) + 1
                except ValueError:
                    next_num = EquipmentWarranty.objects.count() + 1
            self.warranty_card_number = f"{prefix}{next_num:04d}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.warranty_card_number or 'WC'} ({self.equipment.serial})"


class EquipmentReading(models.Model):
    SOURCE_TYPE_CHOICES = [
        ("INSTALLATION", "Installation"),
        ("SERVICE", "Service Visit"),
        ("TEST", "Water Quality Test"),
    ]

    equipment = models.ForeignKey(Equipment, on_delete=models.CASCADE, related_name="readings")
    reading_date = models.DateTimeField(default=timezone.now)
    input_tds = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    output_tds = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    ph_value = models.DecimalField(max_digits=4, decimal_places=2, null=True, blank=True)
    pressure_psi = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    recorded_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    source_type = models.CharField(max_length=20, choices=SOURCE_TYPE_CHOICES, default="SERVICE")
    notes = models.TextField(blank=True, null=True)


# ============================================================
# 🚚 PHASE 6: FIELD SERVICE VISITS, PARTS & FEEDBACK
# ============================================================


class ServiceVisit(models.Model):
    STATUS_CHOICES = [
        ("SCHEDULED", "Scheduled"),
        ("EN_ROUTE", "En Route"),
        ("IN_PROGRESS", "In Progress"),
        ("COMPLETED", "Completed"),
        ("CANCELLED", "Cancelled"),
    ]

    service_call = models.ForeignKey(ServiceCall, on_delete=models.CASCADE, related_name="visits")
    technician = models.ForeignKey(Technician, on_delete=models.SET_NULL, null=True, blank=True, related_name="visits")
    scheduled_date = models.DateField(default=timezone.now)
    start_time = models.DateTimeField(null=True, blank=True)
    end_time = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="SCHEDULED")
    diagnosis = models.TextField(blank=True, null=True)
    input_tds = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    output_tds = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    ph_value = models.DecimalField(max_digits=4, decimal_places=2, null=True, blank=True)
    work_notes = models.TextField(blank=True, null=True)
    latitude = models.DecimalField(max_digits=10, decimal_places=7, null=True, blank=True)
    longitude = models.DecimalField(max_digits=10, decimal_places=7, null=True, blank=True)
    customer_acknowledged = models.BooleanField(default=False)
    customer_signature_url = models.CharField(max_length=500, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class ServicePartUsage(models.Model):
    service_call = models.ForeignKey(ServiceCall, on_delete=models.CASCADE, related_name="parts_used")
    service_visit = models.ForeignKey(ServiceVisit, on_delete=models.SET_NULL, null=True, blank=True, related_name="parts_used")
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    technician = models.ForeignKey(Technician, on_delete=models.SET_NULL, null=True, blank=True)
    quantity = models.DecimalField(max_digits=10, decimal_places=2, default=1)
    unit_price = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    total_price = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    is_covered_under_amc_or_warranty = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if self.is_covered_under_amc_or_warranty:
            self.total_price = Decimal(0)
        else:
            self.total_price = Decimal(self.quantity) * Decimal(self.unit_price)
        super().save(*args, **kwargs)


class ServiceMedia(models.Model):
    MEDIA_TYPE_CHOICES = [
        ("BEFORE", "Before Service"),
        ("AFTER", "After Service"),
        ("FAULT", "Fault / Damaged Part"),
        ("RECEIPT", "Receipt"),
    ]

    service_call = models.ForeignKey(ServiceCall, on_delete=models.CASCADE, related_name="media")
    service_visit = models.ForeignKey(ServiceVisit, on_delete=models.SET_NULL, null=True, blank=True, related_name="media")
    media_type = models.CharField(max_length=20, choices=MEDIA_TYPE_CHOICES, default="AFTER")
    file_url = models.CharField(max_length=500)
    caption = models.CharField(max_length=255, blank=True, null=True)
    uploaded_at = models.DateTimeField(auto_now_add=True)


class CustomerFeedback(models.Model):
    service_call = models.OneToOneField(ServiceCall, on_delete=models.CASCADE, related_name="feedback")
    rating = models.PositiveSmallIntegerField(default=5)
    comments = models.TextField(blank=True, null=True)
    submitted_at = models.DateTimeField(auto_now_add=True)


# ============================================================
# 🔄 PHASE 7: FILTER REPLACEMENT, PREVENTIVE MAINTENANCE & AMC
# ============================================================


class FilterType(models.Model):
    name = models.CharField(max_length=150)
    code = models.CharField(max_length=50, unique=True)
    product = models.ForeignKey(Product, on_delete=models.SET_NULL, null=True, blank=True)
    default_interval_months = models.PositiveIntegerField(default=6)
    description = models.TextField(blank=True, null=True)

    def __str__(self):
        return f"{self.code} - {self.name}"


class EquipmentFilter(models.Model):
    STATUS_CHOICES = [
        ("ACTIVE", "Active"),
        ("DUE_SOON", "Due Soon"),
        ("OVERDUE", "Overdue"),
        ("REPLACED", "Replaced"),
    ]

    equipment = models.ForeignKey(Equipment, on_delete=models.CASCADE, related_name="filters")
    filter_type = models.ForeignKey(FilterType, on_delete=models.SET_NULL, null=True, blank=True)
    product = models.ForeignKey(Product, on_delete=models.SET_NULL, null=True, blank=True)
    installed_date = models.DateField(default=timezone.now)
    interval_months = models.PositiveIntegerField(default=6)
    next_due_date = models.DateField()
    last_replaced_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="ACTIVE")


class FilterReplacement(models.Model):
    equipment = models.ForeignKey(Equipment, on_delete=models.CASCADE, related_name="filter_replacements")
    equipment_filter = models.ForeignKey(EquipmentFilter, on_delete=models.SET_NULL, null=True, blank=True, related_name="replacements")
    service_call = models.ForeignKey(ServiceCall, on_delete=models.SET_NULL, null=True, blank=True)
    technician = models.ForeignKey(Technician, on_delete=models.SET_NULL, null=True, blank=True)
    replacement_date = models.DateField(default=timezone.now)
    part_used = models.ForeignKey(Product, on_delete=models.SET_NULL, null=True, blank=True)
    quantity = models.DecimalField(max_digits=8, decimal_places=2, default=1)
    charges = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    notes = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)


class MaintenancePlan(models.Model):
    name = models.CharField(max_length=150)
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="maintenance_plans")
    interval_months = models.PositiveIntegerField(default=3)
    checklist_template = models.TextField(blank=True, null=True)
    is_active = models.BooleanField(default=True)


class ServiceReminder(models.Model):
    REMINDER_TYPE_CHOICES = [
        ("FILTER_DUE", "Filter Replacement Due"),
        ("AMC_EXPIRY", "AMC Expiry Approaching"),
        ("WARRANTY_EXPIRY", "Warranty Expiry Approaching"),
        ("ROUTINE_SERVICE", "Routine Preventive Maintenance"),
    ]
    STATUS_CHOICES = [
        ("PENDING", "Pending"),
        ("SENT", "Sent"),
        ("COMPLETED", "Completed"),
        ("DISMISSED", "Dismissed"),
    ]

    equipment = models.ForeignKey(Equipment, on_delete=models.CASCADE, null=True, blank=True, related_name="reminders")
    customer = models.ForeignKey(Customer, on_delete=models.CASCADE, related_name="reminders")
    reminder_type = models.CharField(max_length=30, choices=REMINDER_TYPE_CHOICES)
    due_date = models.DateField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="PENDING")
    notes = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)


class AMCPlan(SoftDeleteModel):
    PLAN_TYPE_CHOICES = [
        ("BASIC", "Basic"),
        ("STANDARD", "Standard"),
        ("PREMIUM", "Premium"),
        ("COMPREHENSIVE", "Comprehensive"),
        ("CUSTOM", "Custom"),
    ]

    name = models.CharField(max_length=150)
    code = models.CharField(max_length=30, unique=True)
    plan_type = models.CharField(max_length=20, choices=PLAN_TYPE_CHOICES, default="STANDARD")
    duration_months = models.PositiveIntegerField(default=12)
    price = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    gst_rate = models.DecimalField(max_digits=5, decimal_places=2, default=18.0)
    free_visits = models.PositiveIntegerField(default=3)
    labour_covered = models.BooleanField(default=True)
    filters_covered = models.BooleanField(default=False)
    membrane_covered = models.BooleanField(default=False)
    spares_covered = models.BooleanField(default=False)
    visit_charges_waived = models.BooleanField(default=True)
    description = models.TextField(blank=True, null=True)

    def __str__(self):
        return f"{self.code} - {self.name} ({self.plan_type})"


class AMCPlanBenefit(models.Model):
    plan = models.ForeignKey(AMCPlan, on_delete=models.CASCADE, related_name="benefits")
    benefit_name = models.CharField(max_length=150)
    description = models.TextField(blank=True, null=True)
    quantity_limit = models.PositiveIntegerField(default=1)


class AMCVisit(models.Model):
    STATUS_CHOICES = [
        ("SCHEDULED", "Scheduled"),
        ("COMPLETED", "Completed"),
        ("MISSED", "Missed"),
        ("CANCELLED", "Cancelled"),
    ]

    amc_contract = models.ForeignKey(AMCContract, on_delete=models.CASCADE, related_name="visits")
    equipment = models.ForeignKey(Equipment, on_delete=models.SET_NULL, null=True, blank=True)
    service_call = models.ForeignKey(ServiceCall, on_delete=models.SET_NULL, null=True, blank=True)
    scheduled_date = models.DateField()
    completed_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="SCHEDULED")
    notes = models.TextField(blank=True, null=True)


class WarrantyClaim(SoftDeleteModel):
    STATUS_CHOICES = [
        ("PENDING", "Pending Review"),
        ("APPROVED", "Approved"),
        ("REJECTED", "Rejected"),
        ("REPLACED", "Replaced"),
    ]

    claim_number = models.CharField(max_length=50, unique=True, blank=True, null=True)
    equipment = models.ForeignKey(Equipment, on_delete=models.CASCADE, related_name="warranty_claims")
    warranty = models.ForeignKey(EquipmentWarranty, on_delete=models.SET_NULL, null=True, blank=True)
    customer = models.ForeignKey(Customer, on_delete=models.CASCADE, related_name="warranty_claims")
    claim_date = models.DateField(default=timezone.now)
    issue_description = models.TextField()
    faulty_part = models.ForeignKey(Product, on_delete=models.SET_NULL, null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="PENDING")
    approved_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    resolution_notes = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.claim_number:
            last = WarrantyClaim.objects.order_by("-id").first()
            next_id = (last.id + 1) if last else 1
            self.claim_number = f"WCL-{1000 + next_id}"
        super().save(*args, **kwargs)


# ============================================================
# 💵 PHASE 8: FINANCE, EXPENSES, CREDIT NOTES & NOTIFICATIONS
# ============================================================


class CreditNote(SoftDeleteModel):
    credit_note_num = models.CharField(max_length=50, unique=True, blank=True, null=True)
    invoice = models.ForeignKey(Invoice, on_delete=models.SET_NULL, null=True, blank=True, related_name="credit_notes")
    customer = models.ForeignKey(Customer, on_delete=models.CASCADE, related_name="credit_notes")
    amount = models.DecimalField(max_digits=15, decimal_places=2)
    reason = models.TextField()
    issue_date = models.DateField(default=timezone.now)
    status = models.CharField(max_length=20, default="ISSUED", choices=[("ISSUED", "Issued"), ("APPLIED", "Applied"), ("CANCELLED", "Cancelled")])
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.credit_note_num:
            last = CreditNote.objects.order_by("-id").first()
            next_id = (last.id + 1) if last else 1
            self.credit_note_num = f"CN-{1000 + next_id}"
        super().save(*args, **kwargs)


class Expense(SoftDeleteModel):
    CATEGORY_CHOICES = [
        ("TRAVEL", "Travel & Fuel"),
        ("PARTS", "Spare Parts Purchase"),
        ("OFFICE", "Office & Utilities"),
        ("SALARY", "Staff Salary"),
        ("MARKETING", "Marketing"),
        ("OTHER", "Other"),
    ]

    expense_num = models.CharField(max_length=50, unique=True, blank=True, null=True)
    category = models.CharField(max_length=30, choices=CATEGORY_CHOICES, default="OTHER")
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    expense_date = models.DateField(default=timezone.now)
    branch = models.ForeignKey(Branch, on_delete=models.SET_NULL, null=True, blank=True)
    service_call = models.ForeignKey(ServiceCall, on_delete=models.SET_NULL, null=True, blank=True)
    description = models.TextField(blank=True, null=True)
    recorded_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.expense_num:
            last = Expense.objects.order_by("-id").first()
            next_id = (last.id + 1) if last else 1
            self.expense_num = f"EXP-{1000 + next_id}"
        super().save(*args, **kwargs)


class NotificationTemplate(models.Model):
    CHANNEL_CHOICES = [
        ("IN_APP", "In-App"),
        ("EMAIL", "Email"),
        ("WHATSAPP", "WhatsApp"),
        ("SMS", "SMS"),
    ]

    event_type = models.CharField(max_length=50)
    channel = models.CharField(max_length=20, choices=CHANNEL_CHOICES, default="IN_APP")
    subject = models.CharField(max_length=255, blank=True, null=True)
    body_template = models.TextField()
    is_active = models.BooleanField(default=True)

    class Meta:
        unique_together = ("event_type", "channel")


class NotificationLog(models.Model):
    STATUS_CHOICES = [
        ("PENDING", "Pending"),
        ("SENT", "Sent"),
        ("FAILED", "Failed"),
    ]

    recipient = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    recipient_contact = models.CharField(max_length=150, blank=True, null=True)
    channel = models.CharField(max_length=20, default="IN_APP")
    event_type = models.CharField(max_length=50)
    message = models.TextField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="PENDING")
    error_message = models.TextField(blank=True, null=True)
    retry_count = models.PositiveIntegerField(default=0)
    sent_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
