"""
Metadata extraction (PRD section 11). Priority order for capture date, per
section 11 "Date Accuracy": user-confirmed > EXIF original > video metadata
(with provenance) > other uncertain > unknown. Never treats a file's
last-modified time as its original capture date.
"""

import io
import re
from dataclasses import dataclass
from datetime import datetime, timedelta

import exifread
from PIL import Image


@dataclass
class ExtractedMetadata:
    captured_at_local: datetime | None
    date_source: str  # "exif_original" | "other_uncertain" | "unknown"
    date_confidence: str  # "high" | "medium" | "low" | "none"
    width: int | None
    height: int | None


def extract_image_metadata(image_bytes: bytes) -> ExtractedMetadata:
    width = height = None
    try:
        with Image.open(io.BytesIO(image_bytes)) as img:
            width, height = img.size
    except Exception:
        pass

    captured_at: datetime | None = None
    try:
        tags = exifread.process_file(io.BytesIO(image_bytes), details=False, stop_tag="EXIF DateTimeOriginal")
        raw = tags.get("EXIF DateTimeOriginal") or tags.get("Image DateTime")
        if raw:
            # EXIF datetime format: "YYYY:MM:DD HH:MM:SS"
            captured_at = datetime.strptime(str(raw), "%Y:%m:%d %H:%M:%S")
    except Exception:
        captured_at = None

    if captured_at is not None:
        return ExtractedMetadata(captured_at, "exif_original", "high", width, height)
    return ExtractedMetadata(None, "unknown", "none", width, height)


def extract_video_metadata(duration_sec: float | None, container_creation_time: datetime | None) -> ExtractedMetadata:
    """
    Video creation-time metadata is less reliable than photo EXIF (it's
    often the file's last-save time, not true capture time) — PRD section
    11 explicitly flags this provenance distinction, hence "other_uncertain"
    rather than "exif_original"-equivalent confidence.
    """
    if container_creation_time is not None:
        return ExtractedMetadata(container_creation_time, "other_uncertain", "low", None, None)
    return ExtractedMetadata(None, "unknown", "none", None, None)


# Dates phones and apps write into file names: IMG_20260314_153012,
# PXL_20260314_153012345, IMG-20260314-WA0012 (WhatsApp), "WhatsApp Image
# 2026-03-14 at 15.30.12", Screenshot_20260314-153012, signal-2026-03-14-15-30-12.
# Same rules as dateFromFilename in apps/web/lib/upload.ts.
_FILENAME_DATE = re.compile(
    r"(?:^|[^0-9])(20\d{2})[-_.]?(0[1-9]|1[0-2])[-_.]?(0[1-9]|[12]\d|3[01])"
    r"(?:(?:[ _T-]|\s?at\s?)+([01]\d|2[0-3])[-_.:]?([0-5]\d)[-_.:]?([0-5]\d))?",
    re.IGNORECASE,
)
_UUID_PREFIX = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-", re.IGNORECASE)


def date_from_filename(name: str) -> datetime | None:
    """The capture time a file name carries, as local wall-clock time, if any.
    Accepts a storage path too ('<session>/<uuid>-<name>')."""
    base = _UUID_PREFIX.sub("", name.replace("\\", "/").rsplit("/", 1)[-1])
    match = _FILENAME_DATE.search(base)
    if not match:
        return None
    y, mo, d, h, mi, s = match.groups()
    try:
        when = datetime(int(y), int(mo), int(d), int(h or 12), int(mi or 0), int(s or 0))
    except ValueError:
        return None
    if when.year < 2000 or when > datetime.now() + timedelta(days=1):
        return None
    return when
