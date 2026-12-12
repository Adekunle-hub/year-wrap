"""
Object storage abstraction. "local" (the path actually exercised — files on
disk under settings.local_storage_dir, served back through this same
FastAPI app at GET /api/v1/media/file) is the default; "s3" talks to any
S3-compatible endpoint (AWS S3, Supabase Storage's S3-compatible API, MinIO)
via presigned URLs and is UNVERIFIED (no bucket/credentials exercised here).
"""

import functools
import os
import uuid
from pathlib import Path

from app.core.config import get_settings

settings = get_settings()


@functools.cache
def _local_root() -> Path:
    # Resolved once: every file request used to mkdir + resolve the root.
    root = Path(settings.local_storage_dir)
    root.mkdir(parents=True, exist_ok=True)
    return root.resolve()


def new_storage_path(session_id: str, filename: str) -> str:
    safe_name = "".join(c for c in filename if c.isalnum() or c in "._-") or "file"
    return f"{session_id}/{uuid.uuid4()}-{safe_name}"


def upload_url_for(storage_path: str) -> tuple[str, str]:
    """Returns (upload_url, method) the client PUTs bytes to."""
    if settings.storage_backend == "local":
        return f"/api/v1/media/local-upload?path={storage_path}", "PUT"

    # S3-compatible path — UNVERIFIED, no bucket configured in this build.
    import boto3  # local import: optional dependency, only needed for the s3 backend

    client = boto3.client(
        "s3",
        endpoint_url=settings.s3_endpoint_url,
        aws_access_key_id=settings.s3_access_key_id,
        aws_secret_access_key=settings.s3_secret_access_key,
    )
    url = client.generate_presigned_url(
        "put_object", Params={"Bucket": settings.s3_bucket, "Key": storage_path}, ExpiresIn=600
    )
    return url, "PUT"


def write_local_bytes(storage_path: str, data: bytes) -> None:
    full_path = _local_root() / storage_path
    full_path.parent.mkdir(parents=True, exist_ok=True)
    full_path.write_bytes(data)


def local_write_path(storage_path: str) -> Path:
    """Where an upload for storage_path goes (folders made), refusing paths
    that would land outside the storage root."""
    full = local_path(storage_path)
    if full is None:
        raise ValueError("storage path escapes the storage root")
    full.parent.mkdir(parents=True, exist_ok=True)
    return full


def read_local_bytes(storage_path: str) -> bytes:
    return (_local_root() / storage_path).read_bytes()


def local_path(storage_path: str):
    """Absolute path of a locally stored file, or None if it would escape the storage root."""
    root = _local_root()
    full = (root / storage_path).resolve()
    return full if full.is_relative_to(root) else None


def local_file_exists(storage_path: str) -> bool:
    return (_local_root() / storage_path).exists()


def download_url_for(storage_path: str, expires_in: int = 3600) -> str:
    if settings.storage_backend == "local":
        return f"/api/v1/media/file?path={storage_path}"

    import boto3

    client = boto3.client(
        "s3",
        endpoint_url=settings.s3_endpoint_url,
        aws_access_key_id=settings.s3_access_key_id,
        aws_secret_access_key=settings.s3_secret_access_key,
    )
    return client.generate_presigned_url(
        "get_object", Params={"Bucket": settings.s3_bucket, "Key": storage_path}, ExpiresIn=expires_in
    )


def delete_local_prefix(session_id: str) -> None:
    """Deletes every locally-stored file under a session's prefix, across all local dirs this module writes to."""
    root = _local_root()
    session_dir = root / session_id
    if not session_dir.exists():
        return
    for dirpath, _dirnames, filenames in os.walk(session_dir, topdown=False):
        for name in filenames:
            os.remove(os.path.join(dirpath, name))
        os.rmdir(dirpath)
