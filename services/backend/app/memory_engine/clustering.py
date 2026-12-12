"""
Memory clustering (PRD section 16). This build implements only the
time-window signal (consecutive dated photos within a gap threshold) —
visual-similarity / embedding-based clustering (CLIP or equivalent) is
explicitly deferred per the PRD ("Advanced embeddings and clustering should
be introduced after the basic chronological pipeline works reliably").
Never labels a cluster as a specific event type (birthday, wedding, etc.) —
clusters are purely structural groupings for the highlight selector.
"""

from dataclasses import dataclass
from datetime import datetime, timedelta


@dataclass
class ClusterInput:
    asset_id: str
    captured_at_local: datetime | None


@dataclass
class Cluster:
    cluster_type: str
    asset_ids: list[str]
    start_date: datetime | None
    end_date: datetime | None
    confidence: float


def cluster_by_time_window(items: list[ClusterInput], gap_threshold: timedelta = timedelta(hours=2)) -> list[Cluster]:
    dated = sorted((i for i in items if i.captured_at_local is not None), key=lambda i: i.captured_at_local)
    undated = [i.asset_id for i in items if i.captured_at_local is None]

    clusters: list[Cluster] = []
    current: list[ClusterInput] = []

    def flush():
        if not current:
            return
        clusters.append(
            Cluster(
                cluster_type="time_window",
                asset_ids=[c.asset_id for c in current],
                start_date=current[0].captured_at_local,
                end_date=current[-1].captured_at_local,
                confidence=min(1.0, 0.4 + 0.1 * len(current)),
            )
        )

    for item in dated:
        if current and item.captured_at_local - current[-1].captured_at_local > gap_threshold:
            flush()
            current = []
        current.append(item)
    flush()

    if undated:
        clusters.append(Cluster(cluster_type="undated", asset_ids=undated, start_date=None, end_date=None, confidence=0.0))

    return clusters
