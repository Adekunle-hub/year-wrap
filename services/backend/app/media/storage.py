"""
Where uploaded photos, videos, voice notes, thumbnails and finished movies live.

Two backends behind one set of functions:

- "local" (default): files on disk under settings.local_storage_dir. Browsers
  upload through PUT /api/v1/media/local-upload and load files from
  GET /api/v1/media/file.
- "supabase": a private Supabase Storage bucket. Browsers upload straight to
  Supabase with a one-time signed link (the bytes never pass through this
  server), and GET /api/v1/media/file redirects to a short-lived signed
  download link. Use it on hosts whose disk is wiped on restart (Render's
  free plan).

Every file is addressed by its storage path ("<session id>/<uuid>-<name>"),
and the URL the website, the renderer and share pages use is always
/api/v1/media/file?path=..., whichever backend is on.
"""

import functools
import logging
import os
import tempfile
import threading
import time
import uuid
from collections import OrderedDict
from pathlib import Path
from urllib.parse import quote

import httpx

from app.core.config import get_settings

settings = get_settings()
log = logging.getLogger(__name__)


def new_storage_path(session_id: str, filename: str) -> str:
    safe_name = "".join(c for c in filename if c.isalnum() or c in "._-") or "file"
    return f"{session_id}/{uuid.uuid4()}-{safe_name}"


def is_safe_path(storage_path: str) -> bool:
    """Paths are '<session>/<uuid>-<name>' (plus suffixes); refuse anything that could climb out."""
    parts = storage_path.replace("\\", "/").split("/")
    return bool(storage_path) and not storage_path.startswith("/") and all(p not in ("", ".", "..") for p in parts)


def using_supabase() -> bool:
    return settings.storage_backend == "supabase"


# --- Local disk -------------------------------------------------------------


@functools.cache
def _local_root() -> Path:
    # Resolved once: every file request used to mkdir + resolve the root.
    root = Path(settings.local_storage_dir)
    root.mkdir(parents=True, exist_ok=True)
    return root.resolve()


def local_path(storage_path: str):
    """Absolute path of a locally stored file, or None if it would escape the storage root."""
    root = _local_root()
    full = (root / storage_path).resolve()
    return full if full.is_relative_to(root) else None


def local_write_path(storage_path: str) -> Path:
    """Where an upload for storage_path goes (folders made), refusing paths
    that would land outside the storage root."""
    full = local_path(storage_path)
    if full is None:
        raise ValueError("storage path escapes the storage root")
    full.parent.mkdir(parents=True, exist_ok=True)
    return full


# --- Supabase Storage -------------------------------------------------------
#
# Storage REST API: https://supabase.com/docs/guides/storage. New-style secret
# keys (sb_secret_...) go on the apikey header only; older JWT service_role
# keys also go on Authorization.

SIGNED_URL_TTL_SEC = 2 * 60 * 60  # how long a signed download link works
SIGNED_URL_REUSE_SEC = 60 * 60  # reuse a link for an hour: browsers cache it, and it saves a Supabase call
_signed_cache: "OrderedDict[tuple[str, str | None], tuple[str, float]]" = OrderedDict()
_signed_lock = threading.Lock()


@functools.cache
def _supabase() -> httpx.Client:
    if not (settings.supabase_url and settings.supabase_secret_key):
        raise RuntimeError("STORAGE_BACKEND=supabase needs SUPABASE_URL and SUPABASE_SECRET_KEY")
    key = settings.supabase_secret_key
    headers = {"apikey": key}
    if key.startswith("eyJ"):  # legacy JWT service_role key
        headers["Authorization"] = f"Bearer {key}"
    return httpx.Client(base_url=settings.supabase_url.rstrip("/") + "/storage/v1", headers=headers, timeout=60)


def _object(storage_path: str) -> str:
    if not is_safe_path(storage_path):
        raise ValueError("invalid storage path")
    return f"{quote(settings.supabase_bucket)}/{quote(storage_path, safe='/')}"


def _absolute(storage_relative: str) -> str:
    """Supabase answers with links relative to /storage/v1."""
    if storage_relative.startswith("http"):
        return storage_relative
    return settings.supabase_url.rstrip("/") + "/storage/v1" + (storage_relative if storage_relative.startswith("/") else "/" + storage_relative)


def signed_download_url(storage_path: str, download_name: str | None = None) -> str:
    """A link anyone can open for SIGNED_URL_TTL_SEC; with download_name, browsers save instead of play."""
    cache_key = (storage_path, download_name)
    now = time.monotonic()
    with _signed_lock:
        hit = _signed_cache.get(cache_key)
        if hit and hit[1] > now:
            _signed_cache.move_to_end(cache_key)
            return hit[0]
    res = _supabase().post(f"/object/sign/{_object(storage_path)}", json={"expiresIn": SIGNED_URL_TTL_SEC})
    res.raise_for_status()
    url = _absolute(res.json()["signedURL"])
    if download_name:
        url += ("&" if "?" in url else "?") + "download=" + quote(download_name)
    with _signed_lock:
        _signed_cache[cache_key] = (url, now + SIGNED_URL_REUSE_SEC)
        while len(_signed_cache) > 5000:
            _signed_cache.popitem(last=False)
    return url


# --- What the rest of the app uses -------------------------------------------


def upload_url_for(storage_path: str) -> tuple[str, str]:
    """Returns (upload_url, method) the browser sends the file's bytes to."""
    if not using_supabase():
        return f"/api/v1/media/local-upload?path={storage_path}", "PUT"
    res = _supabase().post(f"/object/upload/sign/{_object(storage_path)}")
    res.raise_for_status()
    return _absolute(res.json()["url"]), "PUT"


def download_url_for(storage_path: str, expires_in: int = 3600) -> str:  # noqa: ARG001 (kept for callers)
    """The URL the website, renderer and share pages load a file from. The
    same on both backends: with Supabase it redirects to a signed link."""
    return f"/api/v1/media/file?path={storage_path}"


def read_bytes(storage_path: str) -> bytes | None:
    """The file's contents, or None if it doesn't exist (yet)."""
    if not using_supabase():
        full = local_path(storage_path)
        return full.read_bytes() if full is not None and full.is_file() else None
    res = _supabase().get(f"/object/authenticated/{_object(storage_path)}")
    if res.status_code == 200:
        return res.content
    # Supabase reports a missing object as 400 or 404 with "not_found" in the body.
    if res.status_code not in (400, 404):
        log.warning("Supabase read of %s failed: HTTP %s", storage_path, res.status_code)
    return None


def write_bytes(storage_path: str, data: bytes, content_type: str | None = None) -> None:
    if not using_supabase():
        local_write_path(storage_path).write_bytes(data)
        return
    import mimetypes

    headers = {
        "x-upsert": "true",
        "content-type": content_type or mimetypes.guess_type(storage_path)[0] or "application/octet-stream",
        # Paths are never reused for different content, so caches may keep files for good.
        "cache-control": "max-age=31536000",
    }
    res = _supabase().post(f"/object/{_object(storage_path)}", content=data, headers=headers)
    res.raise_for_status()


def local_copy(storage_path: str) -> str | None:
    """A path on this machine holding the file (for tools that need a real
    file, e.g. speech-to-text), or None if it doesn't exist. With Supabase the
    file is downloaded once into a temporary cache folder."""
    if not using_supabase():
        full = local_path(storage_path)
        return str(full) if full is not None and full.is_file() else None
    if not is_safe_path(storage_path):
        return None
    cached = Path(tempfile.gettempdir()) / "yearwrapped-storage-cache" / storage_path
    if cached.is_file():
        return str(cached)
    data = read_bytes(storage_path)
    if data is None:
        return None
    cached.parent.mkdir(parents=True, exist_ok=True)
    cached.write_bytes(data)
    return str(cached)


def delete_prefix(session_id: str) -> None:
    """Deletes every stored file of a session (its folder)."""
    if not is_safe_path(session_id):
        raise ValueError("invalid session id")
    if not using_supabase():
        session_dir = _local_root() / session_id
        if not session_dir.exists():
            return
        for dirpath, _dirnames, filenames in os.walk(session_dir, topdown=False):
            for name in filenames:
                os.remove(os.path.join(dirpath, name))
            os.rmdir(dirpath)
        return

    client = _supabase()
    bucket = quote(settings.supabase_bucket)
    paths: list[str] = []
    folders = [session_id]
    while folders:
        folder = folders.pop()
        offset = 0
        while True:
            res = client.post(f"/object/list/{bucket}", json={"prefix": folder, "limit": 1000, "offset": offset})
            res.raise_for_status()
            items = res.json()
            for item in items:
                full = f"{folder}/{item['name']}"
                # Folders come back without an id.
                (folders if item.get("id") is None else paths).append(full)
            if len(items) < 1000:
                break
            offset += 1000
    for i in range(0, len(paths), 1000):
        res = client.request("DELETE", f"/object/{bucket}", json={"prefixes": paths[i : i + 1000]})
        res.raise_for_status()
    with _signed_lock:
        for key in [k for k in _signed_cache if k[0].startswith(session_id + "/")]:
            del _signed_cache[key]
