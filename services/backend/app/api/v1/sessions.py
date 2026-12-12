import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session as DbSession

from app.api.deps import get_session_or_404, owner_id_dependency
from app.core.config import get_settings
from app.core.db import get_db
from app.models.session import Session as SessionModel
from app.schemas.session import SessionCreate, SessionOut, SessionPatch

router = APIRouter()
settings = get_settings()


@router.post("", response_model=SessionOut)
def create_session(
    body: SessionCreate,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    session = SessionModel(
        owner_id=owner_id,
        target_year=body.target_year or datetime.now(timezone.utc).year,
        experience_mode=body.experience_mode,
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


@router.get("/{session_id}", response_model=SessionOut)
def get_session(
    session_id: uuid.UUID,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    return get_session_or_404(db, session_id, owner_id)


@router.patch("/{session_id}", response_model=SessionOut)
def patch_session(
    session_id: uuid.UUID,
    body: SessionPatch,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    session = get_session_or_404(db, session_id, owner_id)
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(session, field, value)
    db.commit()
    db.refresh(session)
    return session


@router.delete("/{session_id}")
def delete_session(
    session_id: uuid.UUID,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    session = get_session_or_404(db, session_id, owner_id)
    # Cascades (media_assets, answers, statistics, storyboards, render_jobs,
    # published_movies, memory_clusters) are enforced at the DB level via
    # ondelete="CASCADE" FKs — see migrations/versions/0001_init.py. Object
    # storage cleanup for this session's files is handled by
    # app/tasks/cleanup_tasks.py, triggered below.
    db.delete(session)
    db.commit()

    from app.tasks.cleanup_tasks import delete_session_storage

    delete_session_storage.delay(str(session_id))
    return {"deleted": True}
