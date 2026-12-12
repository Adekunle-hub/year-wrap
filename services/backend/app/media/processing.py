"""
Server-side media normalization: thumbnails for the review UI, and a
normalized derivative every upload path funnels through before it's
eligible for storyboard/render use. Video normalization shells out to
system ffmpeg (PRD section 38) — UNVERIFIED without ffmpeg actually
installed and exercised in this environment.
"""

import io
import shutil
import subprocess

from PIL import Image, ImageOps

THUMBNAIL_MAX_SIDE = 480


def decode_preview(image_bytes: bytes, max_side: int = 1024) -> Image.Image:
    """
    Decode a photo at reduced size, upright, in RGB. For JPEGs, draft() makes
    the decoder itself downscale (by 1/2, 1/4 or 1/8), so a 12-megapixel phone
    photo decodes in a fraction of the time and memory of a full decode.
    Everything the upload-complete step needs (quality signals, thumbnail)
    works from this one preview.
    """
    with Image.open(io.BytesIO(image_bytes)) as img:
        img.draft("RGB", (max_side, max_side))
        img = ImageOps.exif_transpose(img)
        img.thumbnail((max_side, max_side))
        return img.convert("RGB")


def thumbnail_from_preview(preview: Image.Image) -> bytes:
    img = preview.copy()
    img.thumbnail((THUMBNAIL_MAX_SIDE, THUMBNAIL_MAX_SIDE))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=82)
    return buf.getvalue()


def make_thumbnail(image_bytes: bytes) -> bytes:
    with Image.open(io.BytesIO(image_bytes)) as img:
        img = ImageOps.exif_transpose(img)  # correct orientation using EXIF before resizing
        img.thumbnail((THUMBNAIL_MAX_SIDE, THUMBNAIL_MAX_SIDE))
        buf = io.BytesIO()
        img.convert("RGB").save(buf, format="JPEG", quality=82)
        return buf.getvalue()


def normalize_image(image_bytes: bytes, max_side: int = 2000) -> bytes:
    with Image.open(io.BytesIO(image_bytes)) as img:
        img = ImageOps.exif_transpose(img)
        img.thumbnail((max_side, max_side))
        buf = io.BytesIO()
        img.convert("RGB").save(buf, format="JPEG", quality=90)
        return buf.getvalue()


def ffmpeg_available() -> bool:
    return shutil.which("ffmpeg") is not None


def normalize_video(input_path: str, output_path: str, max_duration_sec: float = 15.0) -> None:
    """Trims to max_duration_sec, normalizes codec/container. No-ops (copies the file) if ffmpeg isn't installed."""
    if not ffmpeg_available():
        shutil.copyfile(input_path, output_path)
        return
    subprocess.run(
        [
            "ffmpeg", "-y", "-i", input_path,
            "-t", str(max_duration_sec),
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "23",
            "-c:a", "aac",
            "-movflags", "+faststart",
            output_path,
        ],
        check=True,
        capture_output=True,
    )


def video_duration_sec(input_path: str) -> float | None:
    if not shutil.which("ffprobe"):
        return None
    result = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", input_path],
        capture_output=True,
        text=True,
    )
    try:
        return float(result.stdout.strip())
    except ValueError:
        return None
