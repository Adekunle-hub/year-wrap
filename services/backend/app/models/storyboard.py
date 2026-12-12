import uuid

from sqlalchemy import JSON, Boolean, ForeignKey, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base
from .base import CreatedAtMixin, UUIDPrimaryKeyMixin


class Storyboard(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "storyboards"
    __table_args__ = (Index("ix_storyboards_session_id", "session_id"),)

    session_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("sessions.id", ondelete="CASCADE"), nullable=False)
    schema_version: Mapped[str] = mapped_column(String(16), default="1.0")
    storyboard_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    version: Mapped[int] = mapped_column(Integer, default=1)
    is_fallback: Mapped[bool] = mapped_column(Boolean, default=False)
