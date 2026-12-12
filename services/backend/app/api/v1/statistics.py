import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session as DbSession

from app.api.deps import get_session_or_404, owner_id_dependency
from app.core.db import get_db
from app.memory_engine.statistics import MediaForStats, compute_statistics
from app.models.media import MediaAsset, usable_in_movie
from app.models.statistic import Statistic
from app.schemas.statistic import StatisticOut, StatisticsResponse

router = APIRouter()


@router.post("/{session_id}/compute", response_model=StatisticsResponse)
def compute(
    session_id: uuid.UUID,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    session = get_session_or_404(db, session_id, owner_id)
    assets = (
        db.query(MediaAsset)
        .filter(MediaAsset.session_id == session_id, usable_in_movie())
        .all()
    )
    items = [
        MediaForStats(
            asset_id=str(a.id),
            media_type=a.media_type,
            captured_at_local=a.captured_at_local,
            duplicate_group_id=a.duplicate_group_id,
        )
        for a in assets
    ]
    computed = compute_statistics(items, session.target_year)

    db.query(Statistic).filter(Statistic.session_id == session_id).delete()
    rows = [
        Statistic(
            session_id=session_id,
            statistic_key=s.key,
            statistic_value=s.value,
            source_scope=s.source_scope,
            denominator=s.denominator,
            metadata_json={"applicable": s.applicable},
        )
        for s in computed
    ]
    db.add_all(rows)
    db.commit()

    return StatisticsResponse(
        session_id=str(session_id),
        statistics=[
            StatisticOut(
                statistic_key=s.key,
                statistic_value=s.value,
                source_scope=s.source_scope,
                denominator=s.denominator,
                applicable=s.applicable,
            )
            for s in computed
        ],
    )


@router.get("/{session_id}", response_model=StatisticsResponse)
def get_statistics(
    session_id: uuid.UUID,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    get_session_or_404(db, session_id, owner_id)
    rows = db.query(Statistic).filter(Statistic.session_id == session_id).all()
    return StatisticsResponse(
        session_id=str(session_id),
        statistics=[
            StatisticOut(
                statistic_key=r.statistic_key,
                statistic_value=r.statistic_value,
                source_scope=r.source_scope,
                denominator=r.denominator,
                applicable=(r.metadata_json or {}).get("applicable", True),
            )
            for r in rows
        ],
    )
