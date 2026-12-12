"""
Deletion / expiry housekeeping (PRD section 34: full user-initiated
deletion, 7-day auto-expiry for unpublished sessions). DB rows are already
gone by the time these run (ON DELETE CASCADE, or the row was never
created) — these tasks only clean up what the DB can't: files on disk /
in object storage.
"""

import logging
from datetime import datetime, timezone

from app.core.celery_app import celery_app
from app.core.config import get_settings
from app.core.db import SessionLocal
from app.media import storage
from app.models.session import Session as SessionModel

logger = logging.getLogger(__name__)


@celery_app.task(name="cleanup.delete_session_storage")
def delete_session_storage(session_id: str) -> None:
    settings = get_settings()
    if settings.storage_backend != "local":
        logger.info("Non-local storage cleanup for session %s is UNVERIFIED — no s3 bucket exercised here", session_id)
        return
    storage.delete_local_prefix(session_id)


@celery_app.task(name="cleanup.purge_expired_sessions")
def purge_expired_sessions() -> int:
    """Intended to run on a periodic Celery beat schedule (not configured in this build — see README.md)."""
    db = SessionLocal()
    try:
        now = datetime.now(timezone.utc)
        expired = (
            db.query(SessionModel)
            .filter(SessionModel.expires_at < now, SessionModel.status != "published")
            .all()
        )
        count = len(expired)
        for session in expired:
            delete_session_storage.delay(str(session.id))
            db.delete(session)
        db.commit()
        return count
    finally:
        db.close()
