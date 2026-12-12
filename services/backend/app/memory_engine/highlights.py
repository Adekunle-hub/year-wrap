"""
Intelligent Highlight Selection (PRD section 17). Selects a bounded set of
representative media for the final movie, balancing monthly coverage,
diversity (at most a couple per duplicate group), and quality score —
never silently replacing a photo the user already explicitly approved
after this point (that's enforced by the API layer: approval_status stays
"approved" regardless of later re-runs of this selector).
"""

from dataclasses import dataclass
from datetime import datetime


@dataclass
class HighlightCandidate:
    asset_id: str
    captured_at_local: datetime | None
    quality_score: float | None
    duplicate_group_id: str | None
    is_user_favourite: bool = False


def select_highlights(
    candidates: list[HighlightCandidate],
    target_count: int = 24,
    max_per_duplicate_group: int = 2,
) -> list[str]:
    if len(candidates) <= target_count:
        return [c.asset_id for c in candidates]

    # 1. Always keep explicit user favourites.
    favourites = [c for c in candidates if c.is_user_favourite]
    remaining_slots = max(0, target_count - len(favourites))
    pool = [c for c in candidates if not c.is_user_favourite]

    # 2. Bucket by month (or "undated") for coverage, highest quality first within each bucket.
    buckets: dict[str, list[HighlightCandidate]] = {}
    for c in pool:
        key = f"{c.captured_at_local.year}-{c.captured_at_local.month:02d}" if c.captured_at_local else "undated"
        buckets.setdefault(key, []).append(c)
    for bucket in buckets.values():
        bucket.sort(key=lambda c: c.quality_score or 0.0, reverse=True)

    selected: list[HighlightCandidate] = []
    group_counts: dict[str, int] = {}

    def try_take(candidate: HighlightCandidate) -> bool:
        group = candidate.duplicate_group_id
        if group and group_counts.get(group, 0) >= max_per_duplicate_group:
            return False
        selected.append(candidate)
        if group:
            group_counts[group] = group_counts.get(group, 0) + 1
        return True

    # 3. Round-robin across months so every available month gets a shot at representation.
    bucket_keys = sorted(buckets.keys())
    cursor = {k: 0 for k in bucket_keys}
    progressed = True
    while len(selected) < remaining_slots and progressed:
        progressed = False
        for key in bucket_keys:
            if len(selected) >= remaining_slots:
                break
            items = buckets[key]
            idx = cursor[key]
            while idx < len(items):
                candidate = items[idx]
                idx += 1
                if try_take(candidate):
                    progressed = True
                    break
            cursor[key] = idx

    return [c.asset_id for c in favourites] + [c.asset_id for c in selected]
