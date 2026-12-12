"""
Choosing which photos the movie features, so 8 photos and 200 photos both
make a well-paced film.

- Heroes: the few photos shown one at a time (MomentCuts). Spread across the
  year, best shot of each stretch of time, burst duplicates collapsed, and
  every favourite included.
- Month chapters: busy months shown as one collage each, several photos at
  once, so volume reads as "a full month" instead of a strobe.
- Everything else still appears on the closing photo wall (PhotoMosaic shows
  every photo in the movie).
"""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime

# Photos taken this close together are one moment (a burst, a group retake).
BURST_SECONDS = 120
DEFAULT_QUALITY = 0.5
MONTH_NAMES = (
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
)


def media_for_context(assets) -> list[dict]:
    """The per-photo facts the storyboard planners use (both the API and Celery paths)."""
    return [
        {
            "id": str(a.id),
            "category": a.category,
            "media_type": a.media_type,
            "captured_at": a.captured_at_local.isoformat() if a.captured_at_local else None,
            "quality": a.quality_score,
            "favorite": bool(getattr(a, "is_favorite", False)),
        }
        for a in assets
    ]


def _when(m: dict) -> datetime | None:
    raw = m.get("captured_at")
    if not raw:
        return None
    try:
        return datetime.fromisoformat(str(raw).replace("Z", "+00:00")).replace(tzinfo=None)
    except ValueError:
        return None


def photo_score(m: dict) -> float:
    """Quality signal used for ranking (sharpness/light from upload; videos get a small bump)."""
    q = m.get("quality")
    score = float(q) if isinstance(q, (int, float)) else DEFAULT_QUALITY
    if m.get("media_type") == "video":
        score += 0.05  # a moving moment is usually worth featuring
    return score


def _best(group: list[dict]) -> dict:
    return max(group, key=lambda m: (bool(m.get("favorite")), photo_score(m)))


def chronological(media: list[dict]) -> list[dict]:
    """Dated first in capture order, undated after in upload order."""
    dated = sorted((m for m in media if _when(m)), key=lambda m: _when(m))
    return dated + [m for m in media if not _when(m)]


def moments(media: list[dict]) -> list[list[dict]]:
    """Group photos into moments: dated photos within BURST_SECONDS of each other are one moment."""
    groups: list[list[dict]] = []
    last: datetime | None = None
    for m in chronological(media):
        when = _when(m)
        if when and last and groups and (when - last).total_seconds() <= BURST_SECONDS:
            groups[-1].append(m)
        else:
            groups.append([m])
        last = when  # an undated photo breaks the chain
    return groups


def select_heroes(media: list[dict], limit: int) -> list[dict]:
    """
    Up to `limit` photos to show one at a time, in story order.
    Favourites always win a place (best of their moment); the remaining
    places are spread evenly over the timeline, taking the best shot of each stretch.
    """
    visual = [m for m in media if m.get("media_type") in ("image", "video")]
    if not visual or limit <= 0:
        return []
    groups = moments(visual)
    picks: list[int] = []  # indices into groups

    favourite_groups = [i for i, g in enumerate(groups) if any(m.get("favorite") for m in g)]
    picks.extend(favourite_groups[:limit])

    slots = limit - len(picks)
    remaining = [i for i in range(len(groups)) if i not in picks]
    if slots > 0 and remaining:
        if len(remaining) <= slots:
            picks.extend(remaining)
        else:
            # Split the timeline into `slots` equal stretches; best moment of each.
            for k in range(slots):
                start = k * len(remaining) // slots
                end = (k + 1) * len(remaining) // slots
                stretch = remaining[start:end]
                picks.append(max(stretch, key=lambda i: photo_score(_best(groups[i]))))

    return [_best(groups[i]) for i in sorted(picks)]


def month_chapters(media: list[dict], exclude_ids: set[str], max_chapters: int, min_photos: int = 4, per_chapter: int = 9) -> list[dict]:
    """
    The busiest months, each as {"label", "count", "ids"}: photos not already
    featured as heroes, best first (one per moment), up to `per_chapter`.
    Chronological. `count` is every photo from that month, for the caption.
    """
    by_month: dict[tuple[int, int], list[dict]] = defaultdict(list)
    for m in media:
        when = _when(m)
        if when and m.get("media_type") in ("image", "video"):
            by_month[(when.year, when.month)].append(m)

    candidates = []
    for key, items in by_month.items():
        fresh = [_best(g) for g in moments(items) if not any(x["id"] in exclude_ids for x in g)]
        if len(fresh) >= min_photos:
            fresh.sort(key=photo_score, reverse=True)
            candidates.append((key, len(items), [m["id"] for m in fresh[:per_chapter]]))

    busiest = sorted(candidates, key=lambda c: c[1], reverse=True)[:max_chapters]
    return [
        {"label": MONTH_NAMES[month - 1], "count": count, "ids": ids}
        for (year, month), count, ids in sorted(busiest, key=lambda c: c[0])
    ]
