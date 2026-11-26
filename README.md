# Water Purifier Business Management ERP

Complete Water Purifier Sales, Water Testing, Inventory, Installation, Equipment Lifecycle, Field Service, Filter Maintenance, AMC & Financial Accounting ERP.

## Architecture
- **Backend:** Django 5.0 + Django REST Framework (`/api/v1/`) + SimpleJWT + Celery/Redis
- **Frontend:** React 18 + Vite + Tailwind CSS v4 (served via WhiteNoise from `frontend/dist`)
- **Database:** PostgreSQL (recommended production) / SQLite (development/testing)

## Quick Start (Local Development)

### 1. Backend Setup
```bash
cd backend/smartcrm
pip install -r requirements.txt
cp .env.example .env
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver 8000
```

### 2. Frontend Development / Build
```bash
cd frontend
npm install
npm run dev       # Dev server on http://localhost:5173 (proxies /api to :8000)
npm run build     # Builds production bundle into frontend/dist
```

### 3. Run Automated Tests
```bash
cd backend/smartcrm
python manage.py test crm
```

## Production Deployment (Docker Compose)
```bash
docker compose up -d --build
docker compose exec web python manage.py migrate
docker compose exec web python manage.py createsuperuser
```

## Database Backup & Recovery (PostgreSQL)
```bash
# Backup
docker compose exec db pg_dump -U erp_user water_erp > backup_$(date +%F).sql

# Restore
cat backup_YYYY-MM-DD.sql | docker compose exec -T db psql -U erp_user water_erp
```
