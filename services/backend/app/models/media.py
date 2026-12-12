import uuid
from datetime import datetime

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base
from .base import CreatedAtMixin, UUIDPrimaryKeyMixin

MEDIA_TYPES = ("image", "video", "audio")
DATE_SOURCES = ("user_confirmed", "exif_original", "video_metadata", "other_uncertain", "unknown")
DATE_CONFIDENCE = ("high", "medium", "low", "none")
PROCESSING_STATUSES = ("pending", "uploaded", "normalizing", "analyzed", "failed")
APPROVAL_STATUSES = ("pending_review", "approved", "removed")


class MediaManifest(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """
    A compact, client-computed summary of the user's *local* bulk selection
    (PRD section 32: "the browser sends a compact metadata manifest ...
    uploads only approved media"). total_selected and date_coverage describe
    the full local selection; MediaAsset rows exist only for files the user
    actually approved and uploaded.
    """

    __tablename__ = "media_manifests"
    __table_args__ = (Index("ix_media_manifests_session_id", "session_id"),)

    session_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("sessions.id", ondelete="CASCADE"), nullable=False)
    total_selected: Mapped[int] = mapped_column(Integer, default=0)
    processing_summary: Mapped[dict] = mapped_column(JSON, default=dict)
    metadata_json: Mapped[dict] = mapped_column(JSON, default=dict)
    date_coverage: Mapped[dict] = mapped_column(JSON, default=dict)


class MediaAsset(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "media_assets"
    __table_args__ = (Index("ix_media_assets_session_id", "session_id"),)

    session_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("sessions.id", ondelete="CASCADE"), nullable=False)
    media_type: Mapped[str] = mapped_column(String(16), nullable=False)
    storage_path: Mapped[str] = mapped_column(String(512), nullable=False)
    thumbnail_path: Mapped[str | None] = mapped_column(String(512))
    normalized_path: Mapped[str | None] = mapped_column(String(512))

    captured_at_local: Mapped[datetime | None] = mapped_column(DateTime(timezone=False))
    timezone_offset: Mapped[int | None] = mapped_column(Integer)  # minutes from UTC, when known
    date_source: Mapped[str] = mapped_column(String(32), default="unknown")
    date_confidence: Mapped[str] = mapped_column(String(16), default="none")

    width: Mapped[int | None] = mapped_column(Integer)
    height: Mapped[int | None] = mapped_column(Integer)
    duration: Mapped[float | None] = mapped_column(Float)

    quality_score: Mapped[float | None] = mapped_column(Float)
    # Starred on the review screen: always featured in the movie's hero montage.
    is_favorite: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    duplicate_group_id: Mapped[str | None] = mapped_column(String(64))

    processing_status: Mapped[str] = mapped_column(String(32), default="pending")
    approval_status: Mapped[str] = mapped_column(String(32), default="pending_review")

    category: Mapped[str | None] = mapped_column(String(64))  # camera-roll-challenge prompt id, if from that flow
    ai_analysis: Mapped[dict | None] = mapped_column(JSON)
    consent_status: Mapped[str] = mapped_column(String(32), default="not_requested")


def usable_in_movie():
    """SQL filter for media that may appear in the movie.

    Approved media, plus photos/videos added for a story question (category
    set): those were chosen on purpose and Tell My Story has no review screen.
    Uploads still in progress (processing_status "pending") never count.
    """
    from sqlalchemy import and_, or_

    return and_(
        MediaAsset.processing_status != "pending",
        or_(
            MediaAsset.approval_status == "approved",
            and_(
                MediaAsset.approval_status == "pending_review",
                MediaAsset.category.is_not(None),
                MediaAsset.media_type.in_(("image", "video")),
            ),
        ),
    )
