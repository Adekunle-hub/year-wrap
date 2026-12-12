import uuid

from sqlalchemy import JSON, ForeignKey, Index, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base
from .base import CreatedAtMixin, UUIDPrimaryKeyMixin

ANSWER_TYPES = ("text", "voice", "choice", "emoji", "skip")


class Answer(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "answers"
    __table_args__ = (
        Index("ix_answers_session_id", "session_id"),
        UniqueConstraint("session_id", "question_id", name="uq_answers_session_question"),
    )

    session_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("sessions.id", ondelete="CASCADE"), nullable=False)
    question_id: Mapped[str] = mapped_column(String(80), nullable=False)
    answer_type: Mapped[str] = mapped_column(String(16), nullable=False)
    answer_value: Mapped[dict] = mapped_column(JSON, default=dict)
