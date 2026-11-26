# PROJECT AUDIT: WATER PURIFIER BUSINESS MANAGEMENT ERP
**Conversion of Generic CRM to Production Water Purifier ERP**
**Audit Date:** November 26, 2026
**Target System:** Water Purifier Sales, Installation, Inventory, and Service Management ERP

---

## 1. Executive Summary & Existing Architecture

The existing repository `d:\avrinacrm.hybridaisolution.com` is a monolithic web application built on **Django 5.0** and **Django REST Framework (DRF)** on the backend, paired with a compiled **React/Vite Single-Page Application (SPA)** on the frontend.

### High-Level Architecture
- **Backend Framework:** Django 5.0.0 with Django REST Framework 3.15.
- **Authentication:** JWT via `djangorestframework-simplejwt` with `AccessToken` lifetime of 1 day and `RefreshToken` lifetime of 2 days.
- **Database Engine Support:** Configured in `smartcrm/settings.py` for dynamic multi-engine fallback:
  - Primary: PostgreSQL (`psycopg2-binary`)
  - Secondary: MySQL (`pymysql`)
  - Fallback: SQLite3 (`db.sqlite3`)
- **Static Assets & SPA Hosting:** WhiteNoise middleware (`whitenoise.middleware.WhiteNoiseMiddleware`). In `smartcrm/urls.py`, all non-admin and non-API traffic (`re_path(r'^.*$', ...)`) routes to `index.html` from `frontend/dist`.
- **CORS & Security:** Configured via `django-cors-headers` with environment-controllable allowed origins and CSRF trusted origins.

```mermaid
flowchart TD
    Client["Client Browser / Technician Mobile"] --> Nginx["Nginx Reverse Proxy / Web Server"]
    Nginx --> Gunicorn["Gunicorn / Waitress WSGI"]
    Gunicorn --> Django["Django 5.0 REST Framework"]
    Django --> WhiteNoise["WhiteNoise SPA Static Files (frontend/dist)"]
    Django --> Auth["SimpleJWT Authentication & RBAC"]
    Django --> DB[(PostgreSQL / SQLite3)]
    Django --> Celery["Celery Worker & Beat (Scheduled Tasks)"]
    Celery --> Redis[(Redis Cache & Broker)]
```

---

## 2. Inventory of Existing Django Models

The application currently has **29 models** defined across `backend/smartcrm/crm/models.py`:

| Model Name | Inherits From | Core Purpose | Status for ERP Conversion |
| :--- | :--- | :--- | :--- |
| `SoftDeleteModel` | `models.Model` | Abstract base providing `is_active` and `deleted_at` | **Retain & Reuse** |
| `User` | `AbstractUser` | Custom user with `role` (`admin`, `sales`, `technician`, `customer`) | **Modify**: Expand to 8 business roles, add branch/phone |
| `Customer` | `SoftDeleteModel` | Basic client data with billing address, GSTIN, PAN | **Modify**: Add categories, source, link to `CustomerSite` |
| `Product` | `SoftDeleteModel` | Products with voltage, capacity, warranty, price | **Modify**: Add water purifier categories, link to specifications |
| `DocumentHeaderBase`| `SoftDeleteModel` | Base document header (`doc_num`, `customer`, `doc_date`, `status`, `canceled`) | **Retain & Reuse** |
| `Quotation` | `DocumentHeaderBase`| Sales quotation with subtotal, tax, discount, grand total | **Modify**: Add installation/transport charges, purifier lines |
| `SalesOrder` | `DocumentHeaderBase`| Confirmed sales order | **Modify**: Link to installation, advance payment tracking |
| `Delivery` | `DocumentHeaderBase`| Delivery order document | **Retain & Integrate with Installation** |
| `Invoice` | `DocumentHeaderBase`| Tax invoice with line items | **Modify**: Support multiple invoice types (Product, AMC, Service) |
| `Inquiry` / `EnquiryItem`| `models.Model` | Presales enquiries and requirements | **Modify**: Connect with Water Quality Testing |
| `LineBase` | `models.Model` | Base line item (`quantity`, `price`, `tax_rate`, `open_qty`) | **Retain & Reuse** |
| `QuotationLine` | `LineBase` | Quotation items | **Retain & Reuse** |
| `SalesOrderLine` | `LineBase` | Sales order items | **Retain & Reuse** |
| `DeliveryLine` | `LineBase` | Delivery items | **Retain & Reuse** |
| `InvoiceLine` | `LineBase` | Invoice items | **Retain & Reuse** |
| `Payment` | `SoftDeleteModel` | Payment receipts with method and reference | **Modify**: Support partial payments, payment allocations |
| `Technician` | `SoftDeleteModel` | Technician profile, skills, zones, rating | **Modify**: Link to `User` model, track assigned van stock |
| `TechnicianSchedule`| `models.Model` | Calendar scheduling for technicians | **Retain & Integrate with Service Visits** |
| `Equipment` | `SoftDeleteModel` | Minimal equipment model (`serial`, `model`, `customer`, `purchase_date`) | **Major Upgrade**: Complete lifecycle, product FK, warranty, site FK |
| `AMCContract` | `SoftDeleteModel` | Basic AMC contract with dates, values, terms | **Major Upgrade**: Link with `AMCPlan`, `AMCPlanBenefit`, `AMCEquipment` |
| `AMCContractEquipment`| `models.Model` | Equipment attached to AMC | **Refactor**: Unify with core `Equipment` model |
| `Company` | `models.Model` | Organization name, GST, contact info | **Retain & Reuse** |
| `Lead` | `SoftDeleteModel` | Leads with source and status | **Modify**: Integrate with Water Purifier pipeline stages |
| `ServiceCall` | `SoftDeleteModel` | Service ticket with problem description and charges | **Major Upgrade**: Link to `Equipment`, `Technician`, stages, parts |
| `ServiceCallTechnician`| `models.Model` | Technician log on service call | **Refactor**: Unify into `ServiceVisit` |
| `ServiceCallResolution`| `models.Model` | Service resolution summary | **Refactor**: Unify into `ServiceVisit` & feedback |
| `ServiceCallExpense` | `models.Model` | Service expenses | **Retain & Extend for Spare Parts** |
| `ServiceCallActivity`| `models.Model` | Activity log for service calls | **Retain & Reuse** |
| `Notification` | `models.Model` | System notifications for users | **Retain & Extend for Celery triggers** |

---

## 3. Existing API Endpoints Inventory

The existing endpoints exposed through `backend/smartcrm/crm/urls.py` and `smartcrm/urls.py`:

```
AUTH & USER:
  POST /api/login/                     (JWT Login)
  POST /api/admin/signin/              (Admin JWT Login)
  POST /api/admin/signup/              (First Admin Creation)
  POST /api/create-user/               (User creation by admin)
  POST /api/token/refresh/             (JWT Token Refresh)

MASTER DATA:
  GET/POST/PUT/DELETE /api/customers/  (Customer CRUD, soft delete)
  POST                /api/customers/import/ (Excel/CSV Bulk Import)
  GET/POST/PUT/DELETE /api/products/   (Product CRUD)
  GET/POST/PUT/DELETE /api/company/    (Company details)

SALES & CRM:
  GET/POST/PUT/DELETE /api/leads/      (Lead CRUD)
  GET/POST/PUT/DELETE /api/enquiries/  (Inquiry CRUD)
  GET/POST            /api/enquiries/{id}/items/
  GET/POST            /api/enquiries/{id}/activities/
  GET                 /api/enquiries/{id}/convert-to-quotation/
  GET/POST/PUT/DELETE /api/quotations/ (Quotation CRUD)
  POST                /api/quotations/{id}/cancel/
  POST                /api/quotations/{id}/convert-to-salesorder/
  GET/POST/PUT/DELETE /api/sales-orders/ (Sales Order CRUD)
  POST                /api/sales-orders/{id}/convert-to-invoice/
  GET/POST/PUT/DELETE /api/invoices/   (Invoice CRUD)
  GET/POST/PUT/DELETE /api/payments/   (Payment CRUD)

FIELD SERVICE & EQUIPMENT:
  GET/POST/PUT/DELETE /api/servicecalls/ (Service Call CRUD)
  POST                /api/servicecalls/{id}/close/
  GET                 /api/servicecalls/customer_search/
  GET/POST/PUT/DELETE /api/technicians/  (Technician CRUD)
  GET/POST/PUT/DELETE /api/technician-schedules/
  GET/POST/PUT/DELETE /api/equipment/    (Basic equipment CRUD)
  GET/POST/PUT/DELETE /api/amc-contracts/(Basic AMC CRUD)

SYSTEM & UTILITY:
  GET/POST/PUT/DELETE /api/notifications/
  POST                /api/notifications/{id}/mark_read/
  POST                /api/notifications/mark_all_read/
  GET                 /api/dashboard/stats/
```

---

## 4. Existing React Frontend Availability Audit

1. **Complete Archive Search:** We scanned both `d:\avrinacrm.hybridaisolution.com\frontend` and `D:\archive (7).zip`.
2. **Finding:** The archive and workspace contain **only minified production artifacts** in `frontend/dist/`:
   - `frontend/dist/index.html`
   - `frontend/dist/assets/index-AlmczS_4.js` (1.02 MB minified)
   - `frontend/dist/assets/index-1Q8wFmvY.css` (144 KB)
   - Asset banners and images (`header_banner.png`, `quotation_footer.png`, etc.)
3. **Editable Source Files:** No `package.json`, `vite.config.*`, or `src/` directory exists.
4. **De-minification Assessment:** Minified JavaScript bundles have mangled identifiers and condensed JSX, making direct editing fragile and unmaintainable.
5. **Resolution Strategy:**
   - Establish a clean, maintainable, modern React 18 + Vite frontend source project in `frontend/`.
   - Preserve the visual identity: deep blue primary (`#1E3A8A` / `#0F172A`), teal accents (`#0D9488`), clean enterprise layout.
   - Configure Vite build output to output to `frontend/dist`, ensuring Django seamlessly serves the compiled assets.
   - Implement dedicated dashboards for each of the 8 business roles.

---

## 5. Database & Migration Status

- **Database File:** `backend/smartcrm/db.sqlite3` is present and currently 0 bytes (clean slate).
- **Existing Migrations:**
  - `0001_initial.py` (Creates base models: User, Customer, Product, Quotation, SalesOrder, Invoice, etc.)
  - `0002_alter_product_hsn_code.py`
  - `0003_customer_dob_deliveryline_row_status_and_more.py`
  - `0004_invoice_grand_total_invoice_overall_discount_and_more.py`
  - `0005_delivery_grand_total_delivery_overall_discount_and_more.py`
  - `0006_invoice_invoice_num.py`
  - `0007_amccontractequipment_servicecallactivity_and_more.py`
  - `0008_alter_deliveryline_hsn_code_and_more.py`
  - `0009_deliveryline_serial_number_inquiryline_serial_number_and_more.py`
  - `0010_notification.py`
  - `0011_quotation_quotation_num_salesorder_sales_order_num.py`
- **Migration Engine Health:** Tested `manage.py showmigrations`. All 11 migrations validate cleanly with 0 dependencies errors.
- **Migration Safety:** Future migrations will be additive and non-destructive.

---

## 6. Detailed Module Gap Analysis

### A. Reusable Modules
1. **Base Abstractions:** `SoftDeleteModel`, `DocumentHeaderBase`, `LineBase`.
2. **Sales Order Processing:** `Quotation` $\rightarrow$ `SalesOrder` $\rightarrow$ `Invoice` workflow structure.
3. **Financial Records:** `Payment` and `InvoiceLine` line-level structures.
4. **Technician Framework:** `Technician` and `TechnicianSchedule` base.
5. **Notification Engine:** In-app `Notification` infrastructure.

### B. Modules Requiring Modification
1. **`User` (RBAC):**
   - Current: 4 roles (`admin`, `sales`, `technician`, `customer`).
   - Required: 8 business roles (`super_admin`, `admin`, `sales_executive`, `office_staff`, `inventory_manager`, `service_manager`, `technician`, `accountant`).
2. **`Customer`:**
   - Current: Single flat address and contact fields.
   - Required: `CustomerCategory`, multiple installation sites (`CustomerSite`), water source tracking.
3. **`Product`:**
   - Current: Generic appliance fields (voltage, series, capacity).
   - Required: Water purifier categories (Domestic RO, Commercial RO, UV, UF, Softeners, Membranes, Spares), purification technology, LPH flow rate.
4. **`Equipment`:**
   - Current: Just `serial`, `model` string, `customer`, `purchase_date`.
   - Required: Unique serial numbers, Product FK, CustomerSite FK, Installation FK, Warranty dates, status, readings.
5. **`ServiceCall`:**
   - Current: Loose CharFields for equipment, technician, and problem.
   - Required: Equipment FK, Site FK, Technician FK, stages, parts consumed with technician stock deduction, customer sign-off.
6. **`AMCContract`:**
   - Current: Flat contract dates and value.
   - Required: Multi-equipment links, AMC plans (Basic, Standard, Comprehensive), visit entitlements, renewals.

### C. Missing Modules to be Built
1. **CustomerSite:** Multiple delivery/installation sites with GPS coordinates and water sources.
2. **WaterQualityTest:** In/Out TDS, pH, hardness, turbidity, water source, customer summary report.
3. **PurifierSpecification & ProductComponent:** Technical specs and purifier-to-spare-part BOM mapping.
4. **Inventory Management System:**
   - `Supplier`, `PurchaseOrder`, `PurchaseOrderLine`, `Warehouse`, `Stock`, `StockMovement`, `StockTransfer`, `TechnicianStock`, `StockAdjustment`.
5. **Delivery & Installation Workflow:**
   - `Installation`, `InstallationChecklist`, `InstallationMedia`, `EquipmentWarranty`, `EquipmentReading`.
6. **Field Service & Parts Usage:**
   - `ServiceVisit`, `ServicePartUsage`, `ServiceMedia`, `CustomerFeedback`.
7. **Filter & Preventive Maintenance:**
   - `FilterType`, `EquipmentFilter`, `FilterReplacement`, `MaintenancePlan`, `ServiceReminder`.
8. **Audit Trail:**
   - `AuditLog` for security and financial audit trails.

---

## 7. Technical Risks & Mitigation Strategies

| Technical Risk | Root Cause | Architectural Mitigation |
| :--- | :--- | :--- |
| **Data Inconsistency from Loose Fields** | Existing models used loose CharField strings for equipment and technicians | Add explicit ForeignKeys alongside legacy fields; populate ForeignKeys with automated data fallback |
| **Negative Inventory & Race Conditions** | Concurrent stock consumption during installations or service visits | Use atomic database transactions (`transaction.atomic()`) and `select_for_update()` row locks on stock records |
| **Financial Rounding & Discrepancies** | Frontend calculations or floating point arithmetic | Enforce `DecimalField(max_digits=15, decimal_places=2)` across all calculations; recalculate all totals exclusively on the backend |
| **Missing Frontend Source Code** | Only production compiled JS bundle in `frontend/dist` | Build a fresh, clean React 18 + Vite frontend with modular structure, role-based dashboards, and complete ERP pages |
| **Security & Permission Bypass** | Single generic permission class | Implement custom DRF permission classes (`IsTechnician`, `IsAccountant`, `IsInventoryManager`, `IsServiceManager`) with object-level filtering |

---

## 8. Implementation Sequence (Phases 0 - 9)

```mermaid
flowchart LR
    P0["Phase 0: Audit & Strategy"] --> P1["Phase 1: Foundation & RBAC"]
    P1 --> P2["Phase 2: Customer, Site & Product"]
    P2 --> P3["Phase 3: Sales & Quotations"]
    P3 --> P4["Phase 4: Inventory & Stock"]
    P4 --> P5["Phase 5: Delivery & Installation"]
    P5 --> P6["Phase 6: Service & Parts"]
    P6 --> P7["Phase 7: AMC & Maintenance"]
    P7 --> P8["Phase 8: Finance & Reports"]
    P8 --> P9["Phase 9: Production Release"]
```

- **Phase 0:** Audit & Architecture Blueprint (`PROJECT_AUDIT.md`) *(Completed)*
- **Phase 1:** Foundation & RBAC: Custom permissions, 8 roles, auth endpoints (`/auth/me/`, `/auth/login/`), user profiles, audit logging.
- **Phase 2:** Customer & Product Management: `CustomerSite`, `WaterQualityTest`, `PurifierSpecification`, `ProductComponent`.
- **Phase 3:** Sales Pipeline: Leads, Enquiries, Water testing integration, Quotations with taxes, Sales Orders.
- **Phase 4:** Inventory & Technician Stock: Suppliers, POs, Warehouses, Stock movements, Technician vehicle stock.
- **Phase 5:** Installation & Equipment Lifecycle: Installation checklists, Unique serial numbers, Warranty activation, Equipment readings.
- **Phase 6:** Field Service Management: Service tickets, technician dispatch, mobile visit workflow, parts consumption, customer acknowledgement.
- **Phase 7:** Filter Replacement & AMC: Component replacement schedules, service reminders, AMC plans, benefits tracking, contract renewals.
- **Phase 8:** Financial Management, Reporting & Notifications: Invoices, payments, outstanding balance calculation, dashboard statistics, automated notifications.
- **Phase 9:** Production Release: Frontend integration & build, automated testing suite, security hardening, Docker & deployment docs.
