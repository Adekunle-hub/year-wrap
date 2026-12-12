"""
UNVERIFIED integration point: services/renderer is a separate Node process
that owns actual video rendering (Remotion + ffmpeg) and is expected to
poll `GET /api/v1/renders/queue/next` (see app/api/v1/renders.py) or claim
a specific job via `POST /api/v1/renders/{id}/claim`. This task's only job
is to best-effort "wake up" a renderer that's listening for a push
notification instead of/in addition to polling — if RENDERER_CALLBACK_BASE_URL
isn't reachable (the default/only case exercised so far), it just logs and
returns; the renderer polling on its own schedule is what actually drives
rendering forward.
"""

import logging

import httpx

from app.core.celery_app import celery_app
from app.core.config import get_settings

logger = logging.getLogger(__name__)


@celery_app.task(name="render.notify_worker", bind=True, max_retries=0)
def run_render_job(self, render_job_id: str) -> None:
    settings = get_settings()
    if settings.renderer_callback_base_url.rstrip("/") in ("http://localhost:8000", "http://127.0.0.1:8000"):
        # Default: this backend itself, which has no such route; the worker
        # polls /renders/queue/next instead. Skip a pointless round trip.
        return
    try:
        httpx.post(
            f"{settings.renderer_callback_base_url}/internal/jobs-available",
            json={"render_job_id": render_job_id},
            headers={"X-Internal-Token": settings.renderer_internal_token},
            timeout=2.0,
        )
    except httpx.HTTPError as exc:
        logger.info("Could not notify renderer (expected if it's not running / only polls): %s", exc)
