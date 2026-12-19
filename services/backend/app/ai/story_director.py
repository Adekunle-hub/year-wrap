"""
Orchestrates storyboard generation: try the configured AI provider, run its
output through the Pydantic schema AND a semantic validator (media ids /
statistic ids actually exist, animation ids are in the allowed enum), and
fall back to the deterministic builder on ANY failure — schema error,
semantic error, provider error, or timeout. This function is the one and
only place the rest of the backend should call to get a storyboard; it
never lets an AI failure surface as a 500 to the user.
"""

import logging

from pydantic import ValidationError

from app.ai.awards import build_personal_award, is_stock_award
from app.ai.fallback import build_fallback_storyboard
from app.ai.photo_plan import fit_length
from app.ai.photo_plan import apply_photo_plan
from app.ai.provider import get_ai_provider
from app.ai.types import StoryContext
from app.schemas.storyboard import Storyboard

logger = logging.getLogger(__name__)


class StoryboardSemanticError(ValueError):
    pass


def _semantic_validate(storyboard: Storyboard, context: StoryContext) -> None:
    known_media_ids = {m["id"] for m in context.available_media}
    known_statistic_keys = {s.get("statistic_key") for s in context.statistics}

    for scene in storyboard.scenes:
        unknown_media = set(scene.media_ids) - known_media_ids
        if unknown_media:
            raise StoryboardSemanticError(f"scene {scene.id} references unknown mediaIds: {unknown_media}")
        unknown_stats = set(scene.statistic_ids) - known_statistic_keys
        if unknown_stats:
            raise StoryboardSemanticError(f"scene {scene.id} references unknown statisticIds: {unknown_stats}")


def ensure_personal_award(storyboard: Storyboard, context: StoryContext) -> Storyboard:
    """Every movie ends on an award that's about this person: when the AI left
    it out or used a stock one, build one from their photos and answers, and
    make sure the award scene exists and shows it."""
    try:
        data = storyboard.model_dump(by_alias=True, mode="json")
        award = data.get("personalAward")
        if is_stock_award(award):
            from app.ai.fallback import _genre, _story

            genre, _ = _genre(context)
            twist = _story(context.answers, "plot_twist").get("headline")
            award = build_personal_award(context.available_media, context.answers, year=context.year, first_name=context.first_name or "", genre=genre, plot_twist_headline=twist)
            data["personalAward"] = award
        scenes = data["scenes"]
        scene = next((s for s in scenes if s["animation"] == "award-reveal"), None)
        if scene is None and len(scenes) < 11:
            scene = {"id": "scene_award", "type": "plot-twist", "durationFrames": 105, "headline": None, "caption": None, "voiceoverText": None, "animation": "award-reveal", "mediaIds": [], "statisticIds": [], "sourceInputIds": []}
            while scene["id"] in {s["id"] for s in scenes}:
                scene["id"] += "x"
            at = next((i for i, s in enumerate(scenes) if s["animation"] == "finale"), len(scenes))
            scenes.insert(at, scene)
            hero = next((s["mediaIds"][0] for s in scenes if s["animation"] == "moment-cuts" and s["mediaIds"]), None)
            scene["mediaIds"] = [hero] if hero else []
        if scene is not None:
            scene["headline"] = award["title"]
            scene["caption"] = award["description"]
        if not any(s["animation"] == "finale" for s in scenes) and len(scenes) < 11:
            from app.ai.awards import pick, seed_for
            from app.ai.fallback import FINALE_LINES

            ending = data.get("closingMessage") or pick(FINALE_LINES, seed_for(context.available_media, context.first_name or ""), "finale")
            finale = {"id": "scene_finale", "type": "next-chapter", "durationFrames": 96, "headline": "See you in", "caption": str(ending)[:220], "voiceoverText": None, "animation": "finale", "mediaIds": [], "statisticIds": [], "sourceInputIds": []}
            while finale["id"] in {s["id"] for s in scenes}:
                finale["id"] += "x"
            finale["mediaIds"] = next((s["mediaIds"][-5:] for s in scenes if s["animation"] == "moment-cuts" and s["mediaIds"]), [])
            scenes.append(finale)
        fit_length(scenes)
        data["durationFrames"] = sum(s["durationFrames"] for s in scenes)
        return Storyboard.model_validate(data)
    except Exception as exc:  # noqa: BLE001 — never lose a valid storyboard over the award
        logger.warning("personal award not applied (%s)", exc)
        return storyboard


def generate_storyboard(context: StoryContext) -> tuple[Storyboard, bool]:
    """Returns (storyboard, is_fallback)."""
    provider = get_ai_provider()

    if provider.name != "mock":
        try:
            raw = provider.generate_storyboard_draft(context)
            storyboard = Storyboard.model_validate(raw)
            _semantic_validate(storyboard, context)
            # The AI writes the words; which photos are featured follows the
            # same rules as the built-in planner (spread, quality, favourites).
            return ensure_personal_award(apply_photo_plan(storyboard, context), context), False
        except (ValidationError, StoryboardSemanticError, Exception) as exc:  # noqa: BLE001 — any failure here must fall back, never 500
            logger.warning("AI storyboard generation failed (%s); using deterministic fallback", exc)

    fallback_raw = build_fallback_storyboard(context)
    storyboard = Storyboard.model_validate(fallback_raw)
    return storyboard, True
