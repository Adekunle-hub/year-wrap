"""
Duplicate detection (PRD section 14). Exact duplicates via SHA-256; "near
identical" via perceptual hashing (imagehash). Never deletes original user
files — only assigns a shared duplicate_group_id so highlight selection can
avoid picking many near-identical shots from the same group.
"""

import hashlib
import io
from dataclasses import dataclass

import imagehash
from PIL import Image


@dataclass
class DuplicateCandidate:
    asset_id: str
    sha256: str
    phash: str | None


def sha256_of(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def perceptual_hash(image_bytes: bytes) -> str | None:
    try:
        with Image.open(io.BytesIO(image_bytes)) as img:
            return str(imagehash.phash(img))
    except Exception:
        return None


def group_duplicates(candidates: list[DuplicateCandidate], phash_threshold: int = 6) -> dict[str, str]:
    """
    Returns {asset_id: duplicate_group_id}. Exact SHA-256 matches always
    group together; perceptual-hash matches within `phash_threshold`
    Hamming distance are treated as "near-identical" and grouped too — a
    higher threshold groups more aggressively (section 14 distinguishes
    exact vs near-identical, but both affect *selection*, not deletion, so
    one group id per cluster is sufficient for the highlight selector).
    """
    groups: dict[str, str] = {}
    sha_to_group: dict[str, str] = {}
    phash_entries: list[tuple[str, imagehash.ImageHash, str]] = []  # (asset_id, hash, group_id)

    for c in candidates:
        if c.sha256 in sha_to_group:
            groups[c.asset_id] = sha_to_group[c.sha256]
            continue

        matched_group: str | None = None
        if c.phash:
            try:
                current_hash = imagehash.hex_to_hash(c.phash)
            except ValueError:
                current_hash = None
            if current_hash is not None:
                for _asset_id, existing_hash, group_id in phash_entries:
                    if current_hash - existing_hash <= phash_threshold:
                        matched_group = group_id
                        break

        group_id = matched_group or f"dup_{c.asset_id}"
        groups[c.asset_id] = group_id
        sha_to_group[c.sha256] = group_id
        if c.phash:
            try:
                phash_entries.append((c.asset_id, imagehash.hex_to_hash(c.phash), group_id))
            except ValueError:
                pass

    return groups
