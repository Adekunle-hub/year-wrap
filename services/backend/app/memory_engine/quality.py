"""
Image quality analysis (PRD section 15). Signals inform *ranking*, never an
automatic "this photo matters" / "this doesn't" decision — a low-scoring
photo can still be user-selected and still makes the final movie if chosen.
"""

import io
from dataclasses import dataclass

import numpy as np
from PIL import Image

try:
    import cv2

    _HAS_OPENCV = True
except ImportError:  # opencv-python-headless not installed — degrade to a Pillow-only heuristic
    _HAS_OPENCV = False


@dataclass
class QualitySignals:
    sharpness: float  # higher = sharper; Laplacian variance (OpenCV) or a Pillow edge-energy proxy
    brightness: float  # 0-255 mean luma
    contrast: float  # std deviation of luma
    score: float  # 0-1 composite, used only for ranking/sorting


def analyze_quality(image_bytes: bytes) -> QualitySignals:
    with Image.open(io.BytesIO(image_bytes)) as img:
        return analyze_quality_image(img)


def analyze_quality_image(img: Image.Image) -> QualitySignals:
    """Same signals from an already-decoded image (e.g. the upload preview)."""
    gray = np.array(img.convert("L"))

    brightness = float(gray.mean())
    contrast = float(gray.std())

    if _HAS_OPENCV:
        sharpness = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    else:
        # Pillow-only fallback: mean absolute gradient as a cheap sharpness proxy.
        dx = np.abs(np.diff(gray.astype(np.int16), axis=1)).mean()
        dy = np.abs(np.diff(gray.astype(np.int16), axis=0)).mean()
        sharpness = float((dx + dy) * 10)

    # Normalize into a rough 0-1 composite — thresholds are heuristic, not
    # derived from a labeled dataset; good enough for ranking, not a claim
    # of calibrated accuracy.
    sharpness_norm = min(sharpness / 500.0, 1.0)
    brightness_norm = 1.0 - abs(brightness - 128) / 128.0
    contrast_norm = min(contrast / 80.0, 1.0)
    score = max(0.0, 0.5 * sharpness_norm + 0.25 * brightness_norm + 0.25 * contrast_norm)

    return QualitySignals(sharpness=sharpness, brightness=brightness, contrast=contrast, score=round(score, 3))
