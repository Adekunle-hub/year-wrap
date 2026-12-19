import logging
import mimetypes
import uuid

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse, RedirectResponse
from sqlalchemy.orm import Session as DbSession

from app.api.deps import get_session_or_404, owner_id_dependency
from app.core.db import get_db
from app.media import processing, storage
from app.memory_engine.metadata import date_from_filename, extract_image_metadata
from app.models.consent import ConsentRecord
from app.models.media import MediaAsset, MediaManifest
from app.schemas.media import (
    ManifestCreate,
    ManifestOut,
    MediaAnalyzeRequest,
    MediaApprovalRequest,
    MediaAssetOut,
    MediaCompleteRequest,
    MediaFavoriteRequest,
    UploadUrlRequest,
    UploadUrlResponse,
)

# How sure each date source is (PRD section 11 "Date Accuracy").
DATE_CONFIDENCE = {"exif_original": "high", "filename": "medium", "file_modified": "low", "other_uncertain": "low"}

router = APIRouter()
logger = logging.getLogger(__name__)


@router.post("/manifest", response_model=ManifestOut)
def create_manifest(
    body: ManifestCreate,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    get_session_or_404(db, body.session_id, owner_id)

    dated = [i for i in body.items if i.captured_at_local]
    date_coverage = {
        "dated_count": len(dated),
        "undated_count": len(body.items) - len(dated),
        "earliest": min((i.captured_at_local for i in dated), default=None),
        "latest": max((i.captured_at_local for i in dated), default=None),
    }
    manifest = MediaManifest(
        session_id=body.session_id,
        total_selected=len(body.items),
        processing_summary={"by_type": _count_by_type(body.items)},
        metadata_json={"items": [i.model_dump(mode="json") for i in body.items]},
        date_coverage={k: (v.isoformat() if hasattr(v, "isoformat") else v) for k, v in date_coverage.items()},
    )
    db.add(manifest)
    db.commit()
    db.refresh(manifest)
    return manifest


def _count_by_type(items) -> dict:
    counts: dict[str, int] = {}
    for item in items:
        counts[item.media_type] = counts.get(item.media_type, 0) + 1
    return counts


@router.post("/upload-url", response_model=UploadUrlResponse)
def get_upload_url(
    body: UploadUrlRequest,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    get_session_or_404(db, body.session_id, owner_id)

    asset = MediaAsset(
        session_id=body.session_id,
        media_type=body.media_type,
        storage_path="",  # filled in once we know the path below
        category=body.category,
        processing_status="pending",
    )
    storage_path = storage.new_storage_path(str(body.session_id), body.filename)
    asset.storage_path = storage_path
    db.add(asset)
    db.commit()
    db.refresh(asset)

    upload_url, method = storage.upload_url_for(storage_path)
    return UploadUrlResponse(asset_id=asset.id, storage_path=storage_path, upload_url=upload_url, upload_method=method)


@router.put("/local-upload")
async def local_upload(
    request: Request,
    path: str = Query(...),
):
    """
    Direct-PUT target for the local storage backend only. With Supabase the
    browser uploads straight to Supabase (see storage.upload_url_for), so this
    is switched off. Not ownership-checked beyond the unguessable
    storage_path containing the session's uuid, matching the original
    Next.js local-mock pattern's documented trust boundary.
    """
    if storage.using_supabase():
        raise HTTPException(status_code=404, detail="Uploads go to cloud storage")
    try:
        target = storage.local_write_path(path)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid upload path") from exc
    handle = await run_in_threadpool(open, target, "wb")
    try:
        async for chunk in request.stream():
            await run_in_threadpool(handle.write, chunk)
    finally:
        await run_in_threadpool(handle.close)
    return {"ok": True}


@router.get("/file")
def get_file(
    path: str = Query(...),
    download: bool = Query(False),
    filename: str | None = Query(None, max_length=100),
):
    if storage.using_supabase():
        if not storage.is_safe_path(path):
            raise HTTPException(status_code=404, detail="File not found")
        name = None
        if download:
            name = "".join(c for c in (filename or path.rsplit("/", 1)[-1]) if c.isalnum() or c in "-_.") or "download"
        try:
            target = storage.signed_download_url(path, download_name=name)
        except httpx.HTTPStatusError as exc:
            raise HTTPException(status_code=404, detail="File not found") from exc
        # The same file always gets the same link for an hour (and links last
        # two), so browsers may reuse this redirect for half an hour.
        return RedirectResponse(target, status_code=302, headers={"Cache-Control": "private, max-age=1800", "Vary": "Origin"})
    full = storage.local_path(path)
    if full is None or not full.is_file():
        raise HTTPException(status_code=404, detail="File not found")
    # Streamed from disk with its real type (so the renderer's browser decodes
    # it directly, and videos get range requests). Paths hold a fresh uuid and
    # are never rewritten, so the file can be cached for good.
    media_type = mimetypes.guess_type(full.name)[0] or "application/octet-stream"
    # Vary: Origin keeps the browser from reusing a copy cached by a plain
    # <img> (no CORS headers) when the in-browser movie render asks for the
    # same file in CORS mode, which would fail to load.
    headers = {"Cache-Control": "private, max-age=31536000, immutable", "Vary": "Origin"}
    if download:
        # The website lives on another origin, where browsers ignore the
        # <a download> attribute: an attachment header is what makes a "Save"
        # link save the file instead of playing it.
        name = "".join(c for c in (filename or full.name) if c.isalnum() or c in "-_.") or full.name
        return FileResponse(full, media_type=media_type, headers=headers, filename=name, content_disposition_type="attachment")
    return FileResponse(full, media_type=media_type, headers=headers)


@router.post("/complete", response_model=MediaAssetOut)
def complete_upload(
    body: MediaCompleteRequest,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    get_session_or_404(db, body.session_id, owner_id)
    asset = db.get(MediaAsset, body.asset_id)
    if asset is None or asset.session_id != body.session_id:
        raise HTTPException(status_code=404, detail="Media asset not found")

    asset.captured_at_local = body.captured_at_local
    asset.timezone_offset = body.timezone_offset
    asset.date_source = body.date_source
    asset.width = body.width
    asset.height = body.height
    asset.duration = body.duration
    asset.processing_status = "uploaded"
    asset.date_confidence = DATE_CONFIDENCE.get(asset.date_source, "none") if asset.captured_at_local else "none"
    if asset.captured_at_local is None:
        # No date from the browser: the file name may still carry one
        # (WhatsApp photos, screenshots, phone videos have no camera data).
        named = date_from_filename(asset.storage_path)
        if named is not None:
            asset.captured_at_local = named
            asset.date_source = "filename"
            asset.date_confidence = "medium"
    if body.category and not asset.category:
        asset.category = body.category
    # Photos/videos added for a story question (category set) were picked on
    # purpose, and Tell My Story has no review screen, so they'd otherwise sit
    # in pending_review forever and never reach the movie. Camera-roll uploads
    # (no category) still go through the review step.
    if asset.category and body.media_type in ("image", "video") and asset.approval_status == "pending_review":
        asset.approval_status = "approved"

    raw = storage.read_bytes(asset.storage_path) if body.media_type == "image" else None
    if raw is not None:
        try:
            if asset.date_source in ("unknown", "filename", "file_modified"):
                # Camera data beats a name or file date (older clients sent none).
                extracted = extract_image_metadata(raw)
                if extracted.date_source == "exif_original":
                    asset.captured_at_local = extracted.captured_at_local
                    asset.date_source = extracted.date_source
                    asset.date_confidence = extracted.date_confidence
            from app.memory_engine.quality import analyze_quality_image

            # One reduced-size decode feeds both steps: analysing the full
            # 12MP original took ~7s per photo and stalled 40-photo uploads.
            preview = processing.decode_preview(raw, max_side=960)  # lets JPEG decode at half size
            asset.quality_score = analyze_quality_image(preview).score
            thumb_path = asset.storage_path + ".thumb.jpg"
            storage.write_bytes(thumb_path, processing.thumbnail_from_preview(preview), "image/jpeg")
            asset.thumbnail_path = thumb_path
        except Exception:
            pass  # best-effort enrichment — never blocks the upload-complete call

    db.commit()
    db.refresh(asset)
    return asset


@router.post("/analyze", response_model=list[dict])
def analyze_media(
    body: MediaAnalyzeRequest,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    get_session_or_404(db, body.session_id, owner_id)

    consent = (
        db.query(ConsentRecord)
        .filter(
            ConsentRecord.session_id == body.session_id,
            ConsentRecord.consent_type == "ai_media_analysis",
            ConsentRecord.revoked_at.is_(None),
        )
        .one_or_none()
    )
    if not body.consent or consent is None:
        raise HTTPException(status_code=403, detail="AI media analysis consent not granted")

    from app.ai.provider import get_ai_provider
    from app.ai.types import MediaForAnalysis

    assets = db.query(MediaAsset).filter(MediaAsset.id.in_(body.asset_ids), MediaAsset.session_id == body.session_id).all()
    provider = get_ai_provider()
    items = [MediaForAnalysis(media_id=str(a.id), media_type=a.media_type, url=a.storage_path) for a in assets]
    try:
        suggestions = provider.analyze_media(items, consent_granted=True)
    except Exception as exc:  # noqa: BLE001 — optional enrichment: never block the review step
        # Photo analysis isn't implemented for every provider yet (Gemini/OpenAI
        # raise NotImplementedError). The person opted in to nice-to-have
        # suggestions; without them the movie is made exactly the same way.
        logger.warning("AI media analysis unavailable (%s); continuing without suggestions", exc)
        suggestions = []

    by_id = {a.id: a for a in assets}
    for suggestion in suggestions:
        asset = by_id.get(uuid.UUID(suggestion.media_id))
        if asset:
            asset.ai_analysis = {
                "suggested_themes": suggestion.suggested_themes,
                "suggested_caption": suggestion.suggested_caption,
                "confidence": suggestion.confidence,
            }
            asset.consent_status = "granted"
    db.commit()

    return [
        {"media_id": s.media_id, "suggested_themes": s.suggested_themes, "suggested_caption": s.suggested_caption}
        for s in suggestions
    ]


@router.get("/{session_id}", response_model=list[MediaAssetOut])
def list_media(
    session_id: uuid.UUID,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    get_session_or_404(db, session_id, owner_id)
    # "pending" = an upload that never completed (failed or cancelled): no file behind it.
    return (
        db.query(MediaAsset)
        .filter(MediaAsset.session_id == session_id, MediaAsset.processing_status != "pending")
        .all()
    )


@router.patch("/{session_id}/approval", response_model=list[MediaAssetOut])
def set_media_approval(
    session_id: uuid.UUID,
    body: MediaApprovalRequest,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    """
    Review-step action: approving is what actually makes an uploaded asset
    eligible for the storyboard/statistics (both filter on
    approval_status == "approved", and nothing else ever sets it).
    """
    get_session_or_404(db, session_id, owner_id)
    assets = (
        db.query(MediaAsset)
        .filter(MediaAsset.session_id == session_id, MediaAsset.id.in_(body.asset_ids))
        .all()
    )
    for asset in assets:
        asset.approval_status = body.approval_status
    db.commit()
    return db.query(MediaAsset).filter(MediaAsset.session_id == session_id).all()


@router.patch("/{session_id}/favorite", response_model=list[MediaAssetOut])
def set_media_favorite(
    session_id: uuid.UUID,
    body: MediaFavoriteRequest,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    """Review-step star: favourites are always featured in the movie (see app/ai/photo_select.py)."""
    get_session_or_404(db, session_id, owner_id)
    (
        db.query(MediaAsset)
        .filter(MediaAsset.session_id == session_id, MediaAsset.id.in_(body.asset_ids))
        .update({MediaAsset.is_favorite: body.is_favorite}, synchronize_session=False)
    )
    db.commit()
    return db.query(MediaAsset).filter(MediaAsset.session_id == session_id, MediaAsset.processing_status != "pending").all()
