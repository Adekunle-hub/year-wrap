import uuid

from sqlalchemy import ForeignKey, Index, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base
from .base import CreatedAtMixin, UUIDPrimaryKeyMixin

WALL_STATUSES = ("visible", "hidden")


class WallNote(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """A short public note ("motivation for someone else's year") on the /wall page."""

    __tablename__ = "wall_notes"
    __table_args__ = (
        Index("ix_wall_notes_status_created", "status", "created_at"),
        Index("ix_wall_notes_owner_id", "owner_id"),
    )

    owner_id: Mapped[str] = mapped_column(String(64), nullable=False)
    # The movie it was written after, if any. Never shown publicly.
    session_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("sessions.id", ondelete="SET NULL"))
    first_name: Mapped[str] = mapped_column(String(40), nullable=False)
    message: Mapped[str] = mapped_column(String(280), nullable=False)
    # "hidden" once enough different visitors report it (see api/v1/wall.py).
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="visible")
    report_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)


class WallReport(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """One visitor's report of one note; the unique pair stops a single visitor hiding notes alone."""

    __tablename__ = "wall_reports"
    __table_args__ = (UniqueConstraint("note_id", "owner_id", name="uq_wall_reports_note_owner"),)

    note_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("wall_notes.id", ondelete="CASCADE"), nullable=False)
    owner_id: Mapped[str] = mapped_column(String(64), nullable=False)
