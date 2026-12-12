import secrets
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session as DbSession

from app.api.deps import get_session_or_404, owner_id_dependency
from app.core.db import get_db
from app.media import storage
from app.models.published_movie import PublishedMovie
from app.models.render_job import RenderJob
from app.models.session import Session as SessionModel
from app.models.storyboard import Storyboard as StoryboardModel
from app.schemas.share import PublicMovieOut, ShareCreate, ShareOut

router = APIRouter()


@router.post("/shares", response_model=ShareOut)
def create_share(
    body: ShareCreate,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    get_session_or_404(db, body.session_id, owner_id)

    job = db.get(RenderJob, body.render_job_id)
    if job is None or job.session_id != body.session_id or job.status != "completed":
        raise HTTPException(status_code=400, detail="Render job must belong to this session and be completed")

    token = secrets.token_urlsafe(24)
    share = PublishedMovie(session_id=body.session_id, render_job_id=body.render_job_id, public_token=token)
    db.add(share)
    db.commit()
    db.refresh(share)
    return ShareOut(id=share.id, public_token=token, share_url_path=f"/m/{token}", created_at=share.created_at)


@router.delete("/shares/{share_id}")
def revoke_share(
    share_id: uuid.UUID,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    share = db.get(PublishedMovie, share_id)
    if share is None:
        raise HTTPException(status_code=404, detail="Share not found")
    get_session_or_404(db, share.session_id, owner_id)
    share.revoked_at = datetime.now(timezone.utc)
    db.commit()
    return {"revoked": True}


@router.get("/public/movie/{token}", response_model=PublicMovieOut)
def get_public_movie(token: str, db: DbSession = Depends(get_db)):
    share = db.query(PublishedMovie).filter(PublishedMovie.public_token == token).one_or_none()
    if share is None or share.revoked_at is not None:
        raise HTTPException(status_code=404, detail="This movie is unavailable")

    job = db.get(RenderJob, share.render_job_id)
    session = db.get(SessionModel, share.session_id)
    download_url = storage.download_url_for(job.output_path) if job and job.output_path else None
    storyboard = db.get(StoryboardModel, job.storyboard_id) if job else None
    soundtrack = (storyboard.storyboard_json or {}).get("soundtrack") if storyboard else None

    return PublicMovieOut(
        first_name=session.first_name if session else None,
        theme=session.selected_theme if session else None,
        created_at=share.created_at,
        download_url=download_url,
        soundtrack=soundtrack,
    )
