import uuid

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session as DbSession

from app.ai.photo_select import media_for_context
from app.ai.soundtrack import apply_soundtrack
from app.ai.story_director import generate_storyboard
from app.ai.types import StoryContext
from app.api.deps import get_session_or_404, owner_id_dependency
from app.core.db import get_db
from app.models.answer import Answer
from app.models.media import MediaAsset, usable_in_movie
from app.ai.transcribe import ensure_transcripts
from app.models.statistic import Statistic
from app.models.storyboard import Storyboard as StoryboardModel

router = APIRouter()


class StoryboardGenerateRequest(BaseModel):
    session_id: uuid.UUID


class ScenePatch(BaseModel):
    remove_scene_ids: list[str] = []
    caption_overrides: dict[str, str] = {}
    theme: str | None = None


@router.post("/generate")
def generate(
    body: StoryboardGenerateRequest,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    session = get_session_or_404(db, body.session_id, owner_id)

    assets = (
        db.query(MediaAsset)
        .filter(MediaAsset.session_id == body.session_id, usable_in_movie())
        .all()
    )
    stats = db.query(Statistic).filter(Statistic.session_id == body.session_id).all()
    ensure_transcripts(db, body.session_id)  # voice notes -> text, if the background step hasn't yet
    answers = db.query(Answer).filter(Answer.session_id == body.session_id).all()

    context = StoryContext(
        first_name=session.first_name or "",
        year=session.target_year,
        experience_mode=session.experience_mode,
        theme=session.selected_theme,
        tone_hint=None,
        statistics=[
            {
                "statistic_key": s.statistic_key,
                "statistic_value": s.statistic_value,
                "applicable": (s.metadata_json or {}).get("applicable", True),
            }
            for s in stats
        ],
        answers={a.question_id: a.answer_value for a in answers},
        available_media=media_for_context(assets),
    )

    storyboard, is_fallback = generate_storyboard(context)
    storyboard = apply_soundtrack(storyboard, context.answers)

    row = StoryboardModel(
        session_id=body.session_id,
        storyboard_json=storyboard.model_dump(by_alias=True, mode="json"),
        is_fallback=is_fallback,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"id": row.id, "storyboard": row.storyboard_json, "is_fallback": row.is_fallback}


@router.get("/{storyboard_id}")
def get_storyboard(
    storyboard_id: uuid.UUID,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    row = db.get(StoryboardModel, storyboard_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Storyboard not found")
    get_session_or_404(db, row.session_id, owner_id)
    return {"id": row.id, "storyboard": row.storyboard_json, "is_fallback": row.is_fallback, "version": row.version}


@router.patch("/{storyboard_id}")
def patch_storyboard(
    storyboard_id: uuid.UUID,
    body: ScenePatch,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    row = db.get(StoryboardModel, storyboard_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Storyboard not found")
    get_session_or_404(db, row.session_id, owner_id)

    data = dict(row.storyboard_json)
    scenes = [s for s in data["scenes"] if s["id"] not in body.remove_scene_ids]
    for scene in scenes:
        if scene["id"] in body.caption_overrides:
            scene["caption"] = body.caption_overrides[scene["id"]]
    if len(scenes) < 3:
        raise HTTPException(status_code=400, detail="A storyboard needs at least 3 scenes")

    if body.theme:
        data["theme"] = body.theme
    data["scenes"] = scenes
    data["durationFrames"] = sum(s["durationFrames"] for s in scenes)

    from pydantic import ValidationError

    from app.schemas.storyboard import Storyboard

    try:
        # re-validate after the edit — never persist something the schema rejects
        validated = Storyboard.model_validate(data)
    except ValidationError as exc:
        raise HTTPException(status_code=400, detail=f"Edit produces an invalid storyboard: {exc}") from exc

    row.storyboard_json = validated.model_dump(by_alias=True, mode="json")
    row.version += 1
    db.commit()
    db.refresh(row)
    return {"id": row.id, "storyboard": row.storyboard_json, "version": row.version}
