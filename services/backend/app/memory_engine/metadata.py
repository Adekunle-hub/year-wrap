"""
Metadata extraction (PRD section 11). Priority order for capture date, per
section 11 "Date Accuracy": user-confirmed > EXIF original > video metadata
(with provenance) > other uncertain > unknown. Never treats a file's
last-modified time as its original capture date.
"""

import io
from dataclasses import dataclass
from datetime import datetime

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
