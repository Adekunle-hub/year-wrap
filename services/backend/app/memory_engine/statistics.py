"""
Statistics Engine (PRD section 13). Every statistic is computed
programmatically from actual media rows — the AI layer (app/ai/) never
invents or independently estimates these numbers; it only narrates ones
this module already calculated (section 22 "Factual Accuracy").

Each returned stat carries `applicable` + `denominator` so the API/UI can
suppress a statistic when there isn't enough data, per section 13 "Data
Coverage" — e.g. "most photographed hour" needs several dated photos to
mean anything.
"""

from collections import Counter
from dataclasses import dataclass
from datetime import datetime


@dataclass
class MediaForStats:
    asset_id: str
    media_type: str  # "image" | "video"
    captured_at_local: datetime | None
    duplicate_group_id: str | None


@dataclass
class Stat:
    key: str
    value: dict
    denominator: int | None
    applicable: bool
    source_scope: str = "uploaded_highlights"


MIN_FOR_TIME_STATS = 5  # below this, "most photographed hour/day" etc. are suppressed as not meaningful


def compute_statistics(items: list[MediaForStats], target_year: int) -> list[Stat]:
    total = len(items)
    photos = [i for i in items if i.media_type == "image"]
    videos = [i for i in items if i.media_type == "video"]
    dated = [i for i in items if i.captured_at_local is not None]
    undated = [i for i in items if i.captured_at_local is None]
    in_year = [i for i in dated if i.captured_at_local.year == target_year]
    duplicate_groups = Counter(i.duplicate_group_id for i in items if i.duplicate_group_id)
    duplicate_count = sum(c - 1 for c in duplicate_groups.values() if c > 1)

    stats: list[Stat] = [
        Stat("total_photos", {"count": len(photos)}, total, True),
        Stat("total_videos", {"count": len(videos)}, total, True),
        Stat("processed_media", {"count": total}, total, True),
        Stat("dated_media", {"count": len(dated)}, total, True),
        Stat("undated_media", {"count": len(undated)}, total, True),
        Stat("media_in_target_year", {"count": len(in_year), "year": target_year}, total, True),
        Stat("duplicate_media", {"count": duplicate_count}, total, True),
    ]

    if len(in_year) < MIN_FOR_TIME_STATS:
        # Not enough dated-within-year media for the remaining time-based
        # stats to mean anything — return them marked inapplicable rather
        # than compute a "most photographed month" out of two photos.
        for key in (
            "distinct_photographed_days",
            "photos_per_month",
            "most_photographed_month",
            "most_photographed_day",
            "most_frequent_hour",
            "earliest_media",
            "latest_media",
            "longest_streak_days",
            "longest_gap_days",
            "time_of_day_distribution",
        ):
            stats.append(Stat(key, {}, len(in_year), False))
        return stats

    days = sorted({i.captured_at_local.date() for i in in_year})
    months = Counter(i.captured_at_local.month for i in in_year)
    hours = Counter(i.captured_at_local.hour for i in in_year)
    day_counts = Counter(i.captured_at_local.date() for i in in_year)

    most_month, most_month_count = months.most_common(1)[0]
    most_day, most_day_count = day_counts.most_common(1)[0]
    most_hour, most_hour_count = hours.most_common(1)[0]

    longest_streak = _longest_consecutive_run(days)
    longest_gap = _longest_gap(days)

    morning = sum(1 for i in in_year if 5 <= i.captured_at_local.hour < 12)
    afternoon = sum(1 for i in in_year if 12 <= i.captured_at_local.hour < 17)
    evening = sum(1 for i in in_year if i.captured_at_local.hour >= 17 or i.captured_at_local.hour < 5)

    stats += [
        Stat("distinct_photographed_days", {"count": len(days)}, len(in_year), True),
        Stat("photos_per_month", {str(m): c for m, c in sorted(months.items())}, len(in_year), True),
        Stat("most_photographed_month", {"month": most_month, "count": most_month_count}, len(in_year), True),
        Stat("most_photographed_day", {"date": most_day.isoformat(), "count": most_day_count}, len(in_year), True),
        Stat("most_frequent_hour", {"hour": most_hour, "count": most_hour_count}, len(in_year), True),
        Stat("earliest_media", {"date": min(days).isoformat()}, len(in_year), True),
        Stat("latest_media", {"date": max(days).isoformat()}, len(in_year), True),
        Stat("longest_streak_days", {"days": longest_streak}, len(in_year), True),
        Stat("longest_gap_days", {"days": longest_gap}, len(in_year), True),
        Stat(
            "time_of_day_distribution",
            {"morning": morning, "afternoon": afternoon, "evening": evening},
            len(in_year),
            True,
        ),
    ]
    return stats


def _longest_consecutive_run(sorted_days: list) -> int:
    if not sorted_days:
        return 0
    longest = current = 1
    for prev, curr in zip(sorted_days, sorted_days[1:]):
        if (curr - prev).days == 1:
            current += 1
            longest = max(longest, current)
        else:
            current = 1
    return longest


def _longest_gap(sorted_days: list) -> int:
    if len(sorted_days) < 2:
        return 0
    return max((b - a).days for a, b in zip(sorted_days, sorted_days[1:]))
