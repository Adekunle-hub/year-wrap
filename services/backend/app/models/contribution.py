import uuid

from sqlalchemy import Boolean, ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base
from .base import CreatedAtMixin, UUIDPrimaryKeyMixin

CONTRIBUTION_TYPES = ("video", "voice", "photo", "message", "wish")


class Contribution(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """Reserved for the post-MVP "Surprise Ending" feature (PRD section 29) — not wired to any API yet."""

    __tablename__ = "contributions"
    __table_args__ = (Index("ix_contributions_session_id", "session_id"),)

    session_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("sessions.id", ondelete="CASCADE"), nullable=False)
    contributor_name: Mapped[str | None] = mapped_column(String(80))
    contribution_type: Mapped[str] = mapped_column(String(16), nullable=False)
    storage_path: Mapped[str | None] = mapped_column(String(512))
    text_value: Mapped[str | None] = mapped_column(String(500))
    approved: Mapped[bool] = mapped_column(Boolean, default=False)
