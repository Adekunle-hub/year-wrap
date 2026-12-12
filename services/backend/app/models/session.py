from datetime import datetime, timedelta

from sqlalchemy import DateTime, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.config import get_settings
from app.core.db import Base
from .base import CreatedAtMixin, UUIDPrimaryKeyMixin, utcnow

settings = get_settings()

EXPERIENCE_MODES = ("camera_roll", "tell_my_story", "full")
THEMES = ("cinematic", "beautiful_chaos", "nostalgic", "minimal")
SESSION_STATUSES = (
    "draft",
    "scanning",
    "reviewing",
    "discovering",
    "generating",
    "ready",
    "rendering",
    "rendered",
    "published",
    "deleted",
)


class Session(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "sessions"
    __table_args__ = (Index("ix_sessions_owner_id", "owner_id"),)

    owner_id: Mapped[str] = mapped_column(String(64), nullable=False)
    first_name: Mapped[str | None] = mapped_column(String(60))
    target_year: Mapped[int] = mapped_column(nullable=False)
    experience_mode: Mapped[str] = mapped_column(String(32), default="tell_my_story")
    selected_theme: Mapped[str | None] = mapped_column(String(32))
    status: Mapped[str] = mapped_column(String(32), default="draft", nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: utcnow() + timedelta(days=settings.session_expiry_days)
    )
