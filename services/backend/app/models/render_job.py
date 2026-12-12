import uuid
from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Index, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base
from .base import CreatedAtMixin, UUIDPrimaryKeyMixin

RENDER_JOB_STATUSES = (
    "queued",
    "processing",
    "rendering",
    "finalizing",
    "completed",
    "failed",
    "cancelled",
    "expired",
)


class RenderJob(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "render_jobs"
    __table_args__ = (
        Index("ix_render_jobs_session_id", "session_id"),
        Index("ix_render_jobs_status", "status"),
        UniqueConstraint("idempotency_key", name="uq_render_jobs_idempotency_key"),
    )

    session_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("sessions.id", ondelete="CASCADE"), nullable=False)
    storyboard_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("storyboards.id", ondelete="CASCADE"), nullable=False)
    idempotency_key: Mapped[str] = mapped_column(String(128), nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="queued", nullable=False)
    progress: Mapped[float] = mapped_column(Float, default=0.0)
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    worker_id: Mapped[str | None] = mapped_column(String(128))
    lease_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    output_path: Mapped[str | None] = mapped_column(String(512))
    error_code: Mapped[str | None] = mapped_column(String(64))
    error_message: Mapped[str | None] = mapped_column(String(1000))
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
