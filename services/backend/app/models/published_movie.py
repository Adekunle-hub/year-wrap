import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Index, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base
from .base import CreatedAtMixin, UUIDPrimaryKeyMixin

VISIBILITIES = ("unlisted", "private")


class PublishedMovie(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "published_movies"
    __table_args__ = (
        Index("ix_published_movies_session_id", "session_id"),
        UniqueConstraint("public_token", name="uq_published_movies_public_token"),
    )

    session_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("sessions.id", ondelete="CASCADE"), nullable=False)
    render_job_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("render_jobs.id", ondelete="CASCADE"), nullable=False)
    public_token: Mapped[str] = mapped_column(String(64), nullable=False)
    visibility: Mapped[str] = mapped_column(String(16), default="unlisted")
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
