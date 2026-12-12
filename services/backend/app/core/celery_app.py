"""
Celery application. With no REDIS_URL configured (the default — see
app/core/config.py), `task_always_eager` runs every task synchronously
in-process instead of over a broker, so `.delay()` calls still work without
Redis running: the path actually exercised in this build. Set REDIS_URL and
celery_eager=false, and run `celery -A app.core.celery_app worker`
separately, for real async background processing.
"""

from celery import Celery

from .config import get_settings

settings = get_settings()

celery_app = Celery(
    "yearwrapped",
    broker=settings.redis_url or "memory://",
    backend=settings.redis_url or "cache+memory://",
    include=[
        "app.tasks.media_tasks",
        "app.tasks.storyboard_tasks",
        "app.tasks.render_tasks",
        "app.tasks.cleanup_tasks",
    ],
)

celery_app.conf.update(
    task_always_eager=settings.celery_eager or not settings.redis_url,
    task_eager_propagates=True,
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="UTC",
    enable_utc=True,
)
