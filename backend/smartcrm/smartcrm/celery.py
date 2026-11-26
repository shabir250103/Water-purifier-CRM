import os

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'smartcrm.settings')

try:
    from celery import Celery
    from celery.schedules import crontab

    app = Celery('smartcrm')
    app.config_from_object('django.conf:settings', namespace='CELERY')
    app.autodiscover_tasks()

    app.conf.beat_schedule = {
        'daily-filter-and-amc-reminders': {
            'task': 'crm.tasks.run_daily_erp_reminders',
            'schedule': crontab(hour=8, minute=0),
        },
    }
except ImportError:
    app = None
