import uuid

from sqlalchemy import JSON, ForeignKey, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base
from .base import CreatedAtMixin, UUIDPrimaryKeyMixin


class Statistic(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "statistics"
    __table_args__ = (Index("ix_statistics_session_id", "session_id"),)

    session_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("sessions.id", ondelete="CASCADE"), nullable=False)
    statistic_key: Mapped[str] = mapped_column(String(64), nullable=False)
    statistic_value: Mapped[dict] = mapped_column(JSON, nullable=False)
    source_scope: Mapped[str] = mapped_column(String(32), default="uploaded_highlights")
    denominator: Mapped[int | None] = mapped_column(Integer)
    metadata_json: Mapped[dict] = mapped_column(JSON, default=dict)
