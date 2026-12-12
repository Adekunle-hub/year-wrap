"""
Background media processing (PRD section 32: heavy per-asset work happens
off the request path). In this build, with celery_eager=True and no Redis
configured, `.delay()` runs these synchronously in-process — the only path
actually exercised; against real Redis + a `celery -A app.core.celery_app
worker` process, the same code runs truly asynchronously, unverified here.
"""

import uuid

from app.core.celery_app import celery_app
from app.core.db import SessionLocal
from app.media import processing, storage
from app.memory_engine.duplicates import DuplicateCandidate, group_duplicates, perceptual_hash, sha256_of
from app.memory_engine.quality import analyze_quality
from app.models.media import MediaAsset


@celery_app.task(name="media.process_asset")
def process_asset(asset_id: str) -> None:
    db = SessionLocal()
    try:
        asset = db.get(MediaAsset, uuid.UUID(asset_id))
        if asset is None or asset.media_type != "image" or not storage.local_file_exists(asset.storage_path):
            return
        raw = storage.read_local_bytes(asset.storage_path)

        if not asset.thumbnail_path:
            thumb_path = asset.storage_path + ".thumb.jpg"
            storage.write_local_bytes(thumb_path, processing.make_thumbnail(raw))
            asset.thumbnail_path = thumb_path

        asset.quality_score = analyze_quality(raw).score
        asset.processing_status = "analyzed"
        db.commit()
    finally:
        db.close()


@celery_app.task(name="media.detect_duplicates")
def detect_duplicates_for_session(session_id: str) -> None:
    db = SessionLocal()
    try:
        assets = (
            db.query(MediaAsset)
            .filter(MediaAsset.session_id == session_id, MediaAsset.media_type == "image")
            .all()
        )
        candidates = []
        for asset in assets:
            if not storage.local_file_exists(asset.storage_path):
                continue
            raw = storage.read_local_bytes(asset.storage_path)
            candidates.append(DuplicateCandidate(asset_id=str(asset.id), sha256=sha256_of(raw), phash=perceptual_hash(raw)))

        groups = group_duplicates(candidates)
        for asset in assets:
            group_id = groups.get(str(asset.id))
            if group_id:
                asset.duplicate_group_id = group_id
        db.commit()
    finally:
        db.close()
