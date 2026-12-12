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

from app.ai.fallback import build_fallback_storyboard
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
            return apply_photo_plan(storyboard, context), False
        except (ValidationError, StoryboardSemanticError, Exception) as exc:  # noqa: BLE001 — any failure here must fall back, never 500
            logger.warning("AI storyboard generation failed (%s); using deterministic fallback", exc)

    fallback_raw = build_fallback_storyboard(context)
    storyboard = Storyboard.model_validate(fallback_raw)
    return storyboard, True
