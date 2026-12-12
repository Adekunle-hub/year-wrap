"""
Turns story answers into movie lines.

Voice answers are saved as {"asset_id": ...}; typed ones as {"text": ...}.
Right after a story answer is saved, polish_answer() runs in the background
and adds:
  "text":  the transcript (voice notes only), and
  "story": {"headline", "caption"}: the answer rewritten by AI as a short,
           uplifting line (e.g. "Mujeeb's graduation"), facts only.
For a voice note both come from one Gemini request (browser WebM takes
30-50s to process, and the free tier counts requests).

The planners prefer "story" and fall back to "text" (app/ai/fallback.py
_answer_text; the AI prompt says the same), so a provider without these
abilities, or a failed request, just means the answer is shown as given.

ensure_answers_polished() is the safety net at movie time: any answer still
missing its line gets one more try, all in parallel, bounded by a budget.
"""

from __future__ import annotations

import logging
import threading
import uuid
from concurrent.futures import Future, ThreadPoolExecutor, wait

from sqlalchemy.orm import Session as DbSession

from app.ai.provider import get_ai_provider
from app.core.db import SessionLocal
from app.media import storage
from app.models.answer import Answer
from app.models.media import MediaAsset
from app.models.session import Session as SessionModel

logger = logging.getLogger(__name__)

AT_GENERATION_BUDGET_SECONDS = 50

# Story questions whose answers become movie lines, with the question as the
# person saw it (the AI writes better knowing what was asked).
STORY_QUESTIONS = {
    "real_moment": "A real moment that mattered this year",
    "secret_story_note": "The story behind a photo from their year",
    "plot_twist": "The plot twist of their year",
    "next_chapter": "What they want from their next chapter (next year)",
}


def _text(value: dict) -> str | None:
    text = value.get("text")
    return text.strip() if isinstance(text, str) and text.strip() else None


def needs_polish(answer: Answer) -> bool:
    value = answer.answer_value
    if not isinstance(value, dict):
        return False
    if answer.answer_type == "voice" and value.get("asset_id") and not _text(value):
        return True
    return answer.question_id in STORY_QUESTIONS and bool(_text(value)) and not value.get("story")


def _audio_path(db: DbSession, asset_id: str) -> str | None:
    asset = db.get(MediaAsset, uuid.UUID(str(asset_id)))
    if asset is None or asset.media_type != "audio":
        return None
    path = storage.local_path(asset.storage_path)
    return str(path) if path is not None and path.exists() else None


def _work(db: DbSession, answer: Answer) -> dict:
    """What to add to the answer: {"text"?, "story"?}."""
    value = answer.answer_value
    provider = get_ai_provider()
    question = STORY_QUESTIONS.get(answer.question_id)
    session = db.get(SessionModel, answer.session_id)
    first_name = (session.first_name or "") if session else ""
    added: dict = {}

    text = _text(value)
    if answer.answer_type == "voice" and not text:
        path = _audio_path(db, value["asset_id"])
        if path is None:
            return {}
        voice_story = getattr(provider, "voice_story", None)
        if question and voice_story:
            added = voice_story(path, question, first_name) or {}
        else:
            # The person recorded this note as an answer for their movie; turning
            # it into text is how it gets there (the voice UI says so).
            transcript = provider.transcribe_audio(path, consent_granted=True)
            added = {"text": transcript} if transcript else {}
        text = added.get("text")

    text_story = getattr(provider, "text_story", None)
    if question and text and "story" not in added and not value.get("story") and text_story:
        added.update(text_story(text, question, first_name) or {})
    return added


def polish_answer(answer_id: uuid.UUID) -> None:
    """Background task: own DB session; never raises."""
    db = SessionLocal()
    try:
        answer = db.get(Answer, answer_id)
        if answer is None or not needs_polish(answer):
            return
        before = dict(answer.answer_value)
        added = _work(db, answer)
        if not added:
            return
        db.refresh(answer)
        now = answer.answer_value if isinstance(answer.answer_value, dict) else {}
        # Only write if the person hasn't changed this answer meanwhile.
        if now.get("asset_id") == before.get("asset_id") and (answer.answer_type == "voice" or _text(now) == _text(before)):
            answer.answer_value = {**now, **added, "ai_polished": True}
            db.commit()
    except Exception as exc:  # noqa: BLE001 — best effort
        logger.warning("story answer %s not polished (%s)", answer_id, exc)
    finally:
        db.close()


# One queue for all AI polishing: an answer is never sent to Gemini twice at
# once (saving an answer starts it; making the movie waits on that same work
# instead of starting a duplicate, which also burned the free-tier quota).
_pool = ThreadPoolExecutor(max_workers=6, thread_name_prefix="polish")
_inflight: dict[uuid.UUID, Future] = {}
_inflight_lock = threading.Lock()


def start_polish(answer_id: uuid.UUID) -> Future:
    with _inflight_lock:
        running = _inflight.get(answer_id)
        if running is not None and not running.done():
            return running
        future = _pool.submit(polish_answer, answer_id)
        _inflight[answer_id] = future
    future.add_done_callback(lambda f: _forget(answer_id, f))
    return future


def _forget(answer_id: uuid.UUID, future: Future) -> None:
    with _inflight_lock:
        if _inflight.get(answer_id) is future:
            del _inflight[answer_id]


def ensure_answers_polished(db: DbSession, session_id: uuid.UUID, budget_seconds: float | None = None) -> None:
    """Movie-time catch-up for answers still missing a transcript or story line.
    Usually they're done already (polishing starts when an answer is saved)."""
    pending = [a for a in db.query(Answer).filter(Answer.session_id == session_id).all() if needs_polish(a)]
    if not pending:
        return
    if budget_seconds is None:
        # Text-only lines take ~1s; voice notes without live text take 30-50s.
        audio = any(a.answer_type == "voice" and not _text(a.answer_value if isinstance(a.answer_value, dict) else {}) for a in pending)
        budget_seconds = AT_GENERATION_BUDGET_SECONDS if audio else 15
    futures = [start_polish(a.id) for a in pending]
    _, not_done = wait(futures, timeout=budget_seconds)
    if not_done:
        logger.warning("%d story answer(s) not ready in time; making the movie without their AI lines", len(not_done))
    db.expire_all()  # pick up what the worker sessions wrote


# Older names, kept for callers.
transcribe_voice_answer = polish_answer
ensure_transcripts = ensure_answers_polished
