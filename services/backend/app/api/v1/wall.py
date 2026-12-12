"""
The /wall page: short public notes people leave for whoever makes their movie
next. First name and message only; nothing else about the writer is shown.

Safety, in order of cost:
- Write-time checks reject links, emails, phone numbers and @handles, so the
  wall can't be used to advertise or to publish someone's contact details.
- At most NOTES_PER_DAY notes per browser per 24 hours.
- Anyone can report a note once; REPORTS_TO_HIDE different reports hide it.
"""

import re
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session as DbSession

from app.api.deps import get_session_or_404, owner_id_dependency
from app.core.db import get_db
from app.models.wall import WallNote, WallReport
from app.schemas.wall import WallNoteCreate, WallNoteOut, WallPage

router = APIRouter()

NOTES_PER_DAY = 3
REPORTS_TO_HIDE = 3
MIN_MESSAGE_CHARS = 3

_NAME = re.compile(r"[^\W\d_]+(?:[ '’.-][^\W\d_]+)*\.?")
_LINK = re.compile(
    r"(https?://|www\.|\b[a-z0-9-]+\.(com|net|org|io|co|ng|uk|xyz|app|link|ly|me|info|biz|gg|tv|to|site|online|shop)\b)",
    re.IGNORECASE,
)
_EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")
_PHONE = re.compile(r"(?:\+?\d[\s().-]*){7,}")
_HANDLE = re.compile(r"(?:^|\s)@\w{2,}")


def _clean_name(raw: str) -> str:
    name = re.sub(r"\s+", " ", raw).strip()
    if not name:
        raise HTTPException(status_code=422, detail="Add your first name.")
    if not _NAME.fullmatch(name):
        raise HTTPException(status_code=422, detail="Use letters only for your first name.")
    # "maya jo" -> "Maya Jo"; leaves deliberate casing like "DeShawn" alone.
    return re.sub(r"(^|[ '’.-])([^\W\d_])", lambda m: m.group(1) + m.group(2).upper(), name)


def _clean_message(raw: str) -> str:
    message = raw.replace("\r\n", "\n").replace("\r", "\n")
    message = re.sub(r"[ \t]+", " ", message)
    message = re.sub(r"\n{3,}", "\n\n", message).strip()
    if len(message) < MIN_MESSAGE_CHARS:
        raise HTTPException(status_code=422, detail="Write a few more words.")
    if _EMAIL.search(message):
        raise HTTPException(status_code=422, detail="Leave out email addresses. The wall is public.")
    if _LINK.search(message):
        raise HTTPException(status_code=422, detail="Leave out links. Notes on the wall are words only.")
    if _PHONE.search(message):
        raise HTTPException(status_code=422, detail="Leave out phone numbers. The wall is public.")
    if _HANDLE.search(message):
        raise HTTPException(status_code=422, detail="Leave out @handles. Notes on the wall are anonymous apart from your first name.")
    return message


def _out(note: WallNote, owner_id: str) -> WallNoteOut:
    return WallNoteOut(
        id=note.id,
        first_name=note.first_name,
        message=note.message,
        created_at=note.created_at,
        mine=note.owner_id == owner_id,
    )


@router.get("", response_model=WallPage)
def list_notes(
    limit: int = Query(24, ge=1, le=50),
    before: datetime | None = Query(None),
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    q = db.query(WallNote).filter(WallNote.status == "visible")
    if before is not None:
        q = q.filter(WallNote.created_at < before)
    rows = q.order_by(WallNote.created_at.desc(), WallNote.id.desc()).limit(limit + 1).all()
    more = len(rows) > limit
    rows = rows[:limit]
    return WallPage(notes=[_out(n, owner_id) for n in rows], next_before=rows[-1].created_at if more else None)


@router.post("", response_model=WallNoteOut)
def create_note(
    body: WallNoteCreate,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    first_name = _clean_name(body.first_name)
    message = _clean_message(body.message)

    since = datetime.now(timezone.utc) - timedelta(hours=24)
    recent = db.query(WallNote).filter(WallNote.owner_id == owner_id, WallNote.created_at >= since).count()
    if recent >= NOTES_PER_DAY:
        raise HTTPException(status_code=429, detail=f"You've left {NOTES_PER_DAY} notes today. Come back tomorrow to leave another.")

    session_id = None
    if body.session_id is not None:
        session_id = get_session_or_404(db, body.session_id, owner_id).id

    note = WallNote(owner_id=owner_id, session_id=session_id, first_name=first_name, message=message)
    db.add(note)
    db.commit()
    db.refresh(note)
    return _out(note, owner_id)


@router.delete("/{note_id}")
def delete_note(
    note_id: uuid.UUID,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    note = db.get(WallNote, note_id)
    if note is None or note.owner_id != owner_id:
        raise HTTPException(status_code=404, detail="Note not found")
    db.delete(note)
    db.commit()
    return {"deleted": True}


@router.post("/{note_id}/report")
def report_note(
    note_id: uuid.UUID,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    note = db.get(WallNote, note_id)
    if note is None:
        raise HTTPException(status_code=404, detail="Note not found")
    if note.owner_id == owner_id:
        return {"reported": False, "hidden": note.status == "hidden"}

    db.add(WallReport(note_id=note.id, owner_id=owner_id))
    try:
        db.flush()
    except IntegrityError:
        db.rollback()  # already reported by this visitor: counts once
        return {"reported": True, "hidden": note.status == "hidden"}

    note.report_count += 1
    if note.report_count >= REPORTS_TO_HIDE:
        note.status = "hidden"
    db.commit()
    return {"reported": True, "hidden": note.status == "hidden"}
