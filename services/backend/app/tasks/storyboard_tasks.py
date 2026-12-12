"""
Async wrapper around storyboard generation, for the "My Camera Roll" flow
(PRD section 9) where the storyboard is built automatically once enough
media has finished processing, rather than synchronously in a request
(the synchronous POST /api/v1/storyboards/generate path, used by "Tell My
Story", stays as-is for its own immediate-feedback UX).
"""

import uuid

from app.ai.photo_select import media_for_context
from app.ai.soundtrack import apply_soundtrack
from app.ai.story_director import generate_storyboard
from app.ai.types import StoryContext
from app.core.celery_app import celery_app
from app.core.db import SessionLocal
from app.models.answer import Answer
from app.models.media import MediaAsset, usable_in_movie
from app.ai.transcribe import ensure_transcripts
from app.models.session import Session as SessionModel
from app.models.statistic import Statistic
from app.models.storyboard import Storyboard as StoryboardModel


@celery_app.task(name="storyboard.auto_generate")
def auto_generate_storyboard(session_id: str) -> str:
    db = SessionLocal()
    try:
        session = db.get(SessionModel, uuid.UUID(session_id))
        if session is None:
            raise ValueError(f"Session {session_id} not found")

        assets = (
            db.query(MediaAsset)
            .filter(MediaAsset.session_id == session.id, usable_in_movie())
            .all()
        )
        stats = db.query(Statistic).filter(Statistic.session_id == session.id).all()
        ensure_transcripts(db, session.id)
        answers = db.query(Answer).filter(Answer.session_id == session.id).all()

        context = StoryContext(
            first_name=session.first_name or "",
            year=session.target_year,
            experience_mode=session.experience_mode,
            theme=session.selected_theme,
            tone_hint=None,
            statistics=[
                {
                    "statistic_key": s.statistic_key,
                    "statistic_value": s.statistic_value,
                    "applicable": (s.metadata_json or {}).get("applicable", True),
                }
                for s in stats
            ],
            answers={a.question_id: a.answer_value for a in answers},
            available_media=media_for_context(assets),
        )
        storyboard, is_fallback = generate_storyboard(context)
        storyboard = apply_soundtrack(storyboard, context.answers)

        row = StoryboardModel(
            session_id=session.id,
            storyboard_json=storyboard.model_dump(by_alias=True, mode="json"),
            is_fallback=is_fallback,
        )
        db.add(row)
        session.status = "ready"
        db.commit()
        db.refresh(row)
        return str(row.id)
    finally:
        db.close()
