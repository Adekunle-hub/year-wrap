import uuid
from datetime import datetime

from sqlalchemy import JSON, DateTime, Float, ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base
from .base import UUIDPrimaryKeyMixin

CLUSTER_TYPES = ("time_window", "visual_similarity", "mixed")


class MemoryCluster(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "memory_clusters"
    __table_args__ = (Index("ix_memory_clusters_session_id", "session_id"),)

    session_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("sessions.id", ondelete="CASCADE"), nullable=False)
    cluster_type: Mapped[str] = mapped_column(String(32), default="time_window")
    representative_media_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("media_assets.id", ondelete="SET NULL")
    )
    start_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=False))
    end_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=False))
    confidence: Mapped[float] = mapped_column(Float, default=0.0)
    metadata_json: Mapped[dict] = mapped_column(JSON, default=dict)
