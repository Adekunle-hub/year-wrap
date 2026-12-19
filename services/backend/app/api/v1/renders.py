import hashlib
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from sqlalchemy.orm import Session as DbSession

from app.api.deps import get_session_or_404, owner_id_dependency
from app.core.config import get_settings
from app.core.db import get_db
from app.media import storage
from app.models.media import MediaAsset, usable_in_movie
from app.models.render_job import RenderJob
from app.models.statistic import Statistic
from app.models.storyboard import Storyboard as StoryboardModel
from app.schemas.render import RenderCreate, RenderOut, RenderStatusOut



def capture_for_movie(m) -> str | None:
    """A photo's date as the movie shows it. A file name with only a date
    (IMG-20260314-WA0012) is stored at noon: send just the day, so the movie
    doesn't show a time nobody recorded."""
    when = m.captured_at_local
    if when is None:
        return None
    if m.date_source == "filename" and (when.hour, when.minute, when.second) == (12, 0, 0):
        return when.date().isoformat()
    return when.isoformat()

router = APIRouter()
settings = get_settings()

LEASE_DURATION = timedelta(minutes=10)
MAX_ATTEMPTS = 3


def _idempotency_key(session_id: uuid.UUID, storyboard_id: uuid.UUID) -> str:
    return hashlib.sha256(f"{session_id}:{storyboard_id}".encode()).hexdigest()


@router.post("", response_model=RenderOut)
def create_render(
    body: RenderCreate,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    get_session_or_404(db, body.session_id, owner_id)

    storyboard_row = (
        db.query(StoryboardModel)
        .filter(StoryboardModel.session_id == body.session_id)
        .order_by(StoryboardModel.created_at.desc())
        .first()
    )
    if storyboard_row is None:
        raise HTTPException(status_code=400, detail="No storyboard exists for this session yet")

    key = _idempotency_key(body.session_id, storyboard_row.id)
    existing = db.query(RenderJob).filter(RenderJob.idempotency_key == key).one_or_none()
    if existing:
        return existing

    job = RenderJob(session_id=body.session_id, storyboard_id=storyboard_row.id, idempotency_key=key, status="queued")
    db.add(job)
    db.commit()
    db.refresh(job)

    _notify_worker(job)
    return job


def _notify_worker(job: RenderJob) -> None:
    """Tells a render worker there's work. Nothing to do when browsers make the movies."""
    if settings.movie_renderer != "worker":
        return
    from app.renderer_wake import wake_renderer
    from app.tasks.render_tasks import run_render_job

    run_render_job.delay(str(job.id))
    wake_renderer("movie requested")  # starts a sleeping worker; no-op unless configured


def _movie_inputs(db: DbSession, session_id: uuid.UUID, storyboard_row: StoryboardModel) -> tuple[dict, list[dict], dict]:
    """Storyboard, media and numbers the movie is drawn from: what the render
    worker gets, and what the browser plays live while the file renders."""
    # Only what the movie may show: removed, unreviewed and not-yet-uploaded
    # files must not reach the photo wall or the numbers (and missing files
    # made the renderer wait on 404s).
    media_rows = db.query(MediaAsset).filter(MediaAsset.session_id == session_id, usable_in_movie()).all()
    stat_rows = db.query(Statistic).filter(Statistic.session_id == session_id).all()
    media_payload = [
        {
            "id": str(m.id),
            "media_type": m.media_type,
            "download_url": storage.download_url_for(m.storage_path),
            # Small tiles (photo wall, month collages) use this instead of the full upload.
            "thumbnail_url": storage.download_url_for(m.thumbnail_path) if m.thumbnail_path else None,
            "captured_at_local": capture_for_movie(m),
        }
        for m in media_rows
    ]
    statistics_payload = {s.statistic_key: s.statistic_value for s in stat_rows}
    storyboard_json = storyboard_row.storyboard_json
    # An uploaded soundtrack is mixed into the movie: send its file too (only
    # if it belongs to this session).
    soundtrack = (storyboard_json or {}).get("soundtrack") or {}
    if soundtrack.get("provider") == "upload" and soundtrack.get("audioAssetId"):
        try:
            audio = db.get(MediaAsset, uuid.UUID(soundtrack["audioAssetId"]))
        except ValueError:
            audio = None
        if audio is not None and audio.session_id == session_id and audio.media_type == "audio":
            media_payload.append(
                {
                    "id": str(audio.id),
                    "media_type": "audio",
                    "download_url": storage.download_url_for(audio.storage_path),
                    "thumbnail_url": None,
                    "captured_at_local": None,
                }
            )
    return storyboard_json, media_payload, statistics_payload


@router.get("/{render_id}/movie")
def movie_inputs(
    render_id: uuid.UUID,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    """What this render is drawing, so the page can play the movie live in
    the browser (Remotion Player) while the MP4 is still being made."""
    job = db.get(RenderJob, render_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Render job not found")
    get_session_or_404(db, job.session_id, owner_id)
    storyboard_row = db.get(StoryboardModel, job.storyboard_id)
    if storyboard_row is None:
        raise HTTPException(status_code=404, detail="Storyboard not found")
    storyboard_json, media_payload, statistics_payload = _movie_inputs(db, job.session_id, storyboard_row)
    return {"storyboard": storyboard_json, "media": media_payload, "statistics": statistics_payload}


@router.get("/{render_id}", response_model=RenderStatusOut)
def get_render(
    render_id: uuid.UUID,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    job = db.get(RenderJob, render_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Render job not found")
    get_session_or_404(db, job.session_id, owner_id)

    download_url = storage.download_url_for(job.output_path) if job.output_path else None
    return RenderStatusOut(
        **RenderOut.model_validate(job).model_dump(),
        download_url=download_url,
        made_in_browser=settings.movie_renderer == "browser",
    )


# --- Movies made in the visitor's browser (MOVIE_RENDERER=browser) ---

MAX_BROWSER_MOVIE_BYTES = 80 * 1024 * 1024  # a 30-60 s movie is ~5-15 MB


def _browser_job(db: DbSession, render_id: uuid.UUID, owner_id: str) -> RenderJob:
    if settings.movie_renderer != "browser":
        raise HTTPException(status_code=409, detail="Movies are made by the render worker")
    job = db.get(RenderJob, render_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Render job not found")
    get_session_or_404(db, job.session_id, owner_id)
    if job.status not in ("queued", "processing"):
        raise HTTPException(status_code=409, detail=f"This movie is already {job.status}")
    return job


@router.post("/{render_id}/browser-progress")
def browser_progress(
    render_id: uuid.UUID,
    progress: float,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    """The movie page reports how far its browser has got, so the progress
    pill on other pages (and a reload) shows it like a worker's."""
    job = _browser_job(db, render_id, owner_id)
    now = datetime.now(timezone.utc)
    if job.status == "queued":
        job.status = "processing"
        job.started_at = job.started_at or now
        job.attempts += 1
    job.progress = max(0.0, min(0.99, progress))
    job.worker_id = "browser"
    db.commit()
    return {"ok": True}


@router.post("/{render_id}/browser-upload-url")
def browser_upload_url(
    render_id: uuid.UUID,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    """Where the browser sends the finished MP4: straight to storage (a
    one-time Supabase link), so the file never passes through the website's
    forwarding or this server's memory."""
    job = _browser_job(db, render_id, owner_id)
    # Fresh name per attempt: a signed upload can't overwrite an existing file.
    path = f"{job.session_id}/{job.id}-{uuid.uuid4().hex[:12]}.mp4"
    upload_url, method = storage.upload_url_for(path)
    return {"upload_url": upload_url, "method": method, "path": path}


@router.post("/{render_id}/browser-complete")
def browser_complete(
    render_id: uuid.UUID,
    path: str,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    """The browser has uploaded the movie to `path` (from browser-upload-url)."""
    job = _browser_job(db, render_id, owner_id)
    if not (path.startswith(f"{job.session_id}/{job.id}-") and path.endswith(".mp4") and storage.is_safe_path(path)):
        raise HTTPException(status_code=400, detail="Not this movie's upload")
    data = storage.read_bytes(path)
    if data is None:
        raise HTTPException(status_code=400, detail="The movie file didn't arrive")
    # An MP4 starts with an "ftyp" box: refuse anything else.
    if len(data) < 1024 or len(data) > MAX_BROWSER_MOVIE_BYTES or data[4:8] != b"ftyp":
        raise HTTPException(status_code=400, detail="Not an MP4 movie")

    job.status = "completed"
    job.progress = 1.0
    job.output_path = path
    job.worker_id = "browser"
    job.completed_at = datetime.now(timezone.utc)
    db.commit()
    return {"ok": True}


# --- Internal endpoints used by services/renderer, not by the browser ---


def _require_internal_token(x_internal_token: str | None) -> None:
    if x_internal_token != settings.renderer_internal_token:
        raise HTTPException(status_code=403, detail="Invalid internal token")


@router.get("/queue/next")
def next_queued_job(
    db: DbSession = Depends(get_db),
    x_internal_token: str | None = Header(default=None),
):
    """Polled by services/renderer when it has no push notification to act on."""
    _require_internal_token(x_internal_token)
    if settings.movie_renderer != "worker":
        return {"job": None}  # visitors' browsers make the movies
    job = (
        db.query(RenderJob)
        .filter(RenderJob.status == "queued")
        .order_by(RenderJob.created_at.asc())
        .first()
    )
    if job is None:
        return {"job": None}
    return {"job": {"id": str(job.id)}}


@router.post("/{render_id}/claim")
def claim_render(
    render_id: uuid.UUID,
    worker_id: str,
    db: DbSession = Depends(get_db),
    x_internal_token: str | None = Header(default=None),
):
    _require_internal_token(x_internal_token)
    job = db.get(RenderJob, render_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Render job not found")

    now = datetime.now(timezone.utc)
    lease_expires_at = job.lease_expires_at
    if lease_expires_at is not None and lease_expires_at.tzinfo is None:
        # SQLite drops tzinfo on round-trip; the value was always written as UTC (see below).
        lease_expires_at = lease_expires_at.replace(tzinfo=timezone.utc)
    if job.status not in ("queued", "processing") or (lease_expires_at and lease_expires_at > now and job.worker_id != worker_id):
        raise HTTPException(status_code=409, detail="Job already claimed by another worker")

    storyboard_row = db.get(StoryboardModel, job.storyboard_id)
    # Built before the commit, which would expire every row and reload each
    # one with its own query.
    storyboard_json, media_payload, statistics_payload = _movie_inputs(db, job.session_id, storyboard_row)

    job.status = "processing"
    job.worker_id = worker_id
    job.lease_expires_at = now + LEASE_DURATION
    job.started_at = job.started_at or now
    job.attempts += 1
    db.commit()

    return {
        "render_job_id": job.id,
        "session_id": job.session_id,
        "storyboard": storyboard_json,
        "media": media_payload,
        "statistics": statistics_payload,
        "callback_token": settings.renderer_internal_token,
    }


@router.post("/{render_id}/progress")
def report_progress(
    render_id: uuid.UUID,
    progress: float,
    db: DbSession = Depends(get_db),
    x_internal_token: str | None = Header(default=None),
):
    _require_internal_token(x_internal_token)
    job = db.get(RenderJob, render_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Render job not found")
    progress = max(0.0, min(1.0, progress))
    if progress < 1.0 and abs(progress - (job.progress or 0.0)) < 0.01:
        return {"ok": True}  # nothing a person could see changed: no write
    job.progress = progress
    job.lease_expires_at = datetime.now(timezone.utc) + LEASE_DURATION
    db.commit()
    return {"ok": True}


@router.post("/{render_id}/complete")
def report_complete(
    render_id: uuid.UUID,
    output_path: str,
    db: DbSession = Depends(get_db),
    x_internal_token: str | None = Header(default=None),
):
    """
    For a renderer that shares a filesystem/volume with this backend
    (e.g. same docker-compose network with a shared volume) and has
    already written its output at `output_path` relative to that shared
    storage root. The renderer actually exercised in this build is NOT on
    a shared filesystem, so it uses /upload-output below instead — this
    endpoint is UNVERIFIED.
    """
    _require_internal_token(x_internal_token)
    job = db.get(RenderJob, render_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Render job not found")
    job.status = "completed"
    job.progress = 1.0
    job.output_path = output_path
    job.completed_at = datetime.now(timezone.utc)
    db.commit()
    return {"ok": True}


@router.post("/{render_id}/upload-output")
async def upload_output(
    render_id: uuid.UUID,
    request: Request,
    db: DbSession = Depends(get_db),
    x_internal_token: str | None = Header(default=None),
):
    """Renderer streams the finished MP4's raw bytes as the request body — the path actually exercised in this build."""
    _require_internal_token(x_internal_token)
    job = db.get(RenderJob, render_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Render job not found")

    body = await request.body()
    output_path = f"{job.session_id}/{job.id}.mp4"
    storage.write_bytes(output_path, body, "video/mp4")

    job.status = "completed"
    job.progress = 1.0
    job.output_path = output_path
    job.completed_at = datetime.now(timezone.utc)
    db.commit()
    return {"ok": True, "output_path": output_path}


@router.post("/{render_id}/fail")
def report_failure(
    render_id: uuid.UUID,
    error_code: str,
    error_message: str,
    db: DbSession = Depends(get_db),
    x_internal_token: str | None = Header(default=None),
):
    _require_internal_token(x_internal_token)
    job = db.get(RenderJob, render_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Render job not found")
    job.status = "failed"
    job.error_code = error_code
    job.error_message = error_message
    db.commit()
    return {"ok": True}
