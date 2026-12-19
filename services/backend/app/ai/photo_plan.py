"""
Gives AI-written storyboards the same photo choices as the built-in planner.

The AI writes the words (titles, captions, scene order); which photos are
featured is decided here, from facts the AI never sees well (quality scores,
favourites, burst duplicates): the moment-cuts montage gets the hero picks,
and busy months get month-chapter collages right after it. Any problem and
the AI's storyboard is returned unchanged.
"""

from __future__ import annotations

import logging
import math

from app.ai.fallback import (
    CHAPTER_FRAMES,
    FPS,
    FRAMES_PER_PHOTO,
    HEROES_WITH_CHAPTERS,
    MAX_FRAMES,
    MAX_MONTAGE_PHOTOS,
    MAX_MONTH_CHAPTERS,
)
from app.ai.photo_select import chronological, month_chapters, select_heroes
from app.ai.types import StoryContext
from app.schemas.storyboard import Storyboard

logger = logging.getLogger(__name__)

MAX_SCENES = 12
# apply_soundtrack() adds one more scene afterwards; leave it room.
SCENES_BEFORE_SOUNDTRACK = MAX_SCENES - 1


def _blank_scene(scene_id: str, scene_type: str, animation: str, frames: int, **fields) -> dict:
    return {
        "id": scene_id,
        "type": scene_type,
        "durationFrames": frames,
        "headline": fields.get("headline"),
        "caption": fields.get("caption"),
        "voiceoverText": None,
        "animation": animation,
        "mediaIds": fields.get("mediaIds", []),
        "statisticIds": [],
        "sourceInputIds": [],
    }


MIN_FRAMES = 600


def fit_length(scenes: list[dict]) -> None:
    """Stretch or squeeze scene lengths so the movie is 20 to 75 seconds."""
    total = sum(s["durationFrames"] for s in scenes)
    if total > MAX_FRAMES:
        scale = MAX_FRAMES / total
        for s in scenes:
            s["durationFrames"] = max(FPS, int(s["durationFrames"] * scale))
    elif 0 < total < MIN_FRAMES:
        scale = MIN_FRAMES / total
        for s in scenes:
            s["durationFrames"] = min(600, math.ceil(s["durationFrames"] * scale))
        short = MIN_FRAMES - sum(s["durationFrames"] for s in scenes)
        if short > 0:
            scenes[-1]["durationFrames"] = min(600, scenes[-1]["durationFrames"] + short)


def apply_photo_plan(storyboard: Storyboard, context: StoryContext) -> Storyboard:
    try:
        visual = chronological([m for m in context.available_media if m.get("media_type") in ("image", "video")])
        if not visual:
            return storyboard
        many = len(visual) > MAX_MONTAGE_PHOTOS + 4
        heroes = [m["id"] for m in select_heroes(visual, HEROES_WITH_CHAPTERS if many else MAX_MONTAGE_PHOTOS)]
        chapters = month_chapters(visual, set(heroes), MAX_MONTH_CHAPTERS) if many else []

        data = storyboard.model_dump(by_alias=True, mode="json")
        scenes = [s for s in data["scenes"] if s["animation"] != "month-chapter"]
        montage_frames = min(600, max(60, FRAMES_PER_PHOTO * len(heroes)))

        at = next((i for i, s in enumerate(scenes) if s["animation"] == "moment-cuts"), None)
        if at is None:
            at = 1 if scenes else 0
            scenes.insert(at, _blank_scene("scene_moments", "monthly-montage", "moment-cuts", montage_frames, headline="The moments", mediaIds=heroes))
        else:
            scenes[at]["mediaIds"] = heroes
            scenes[at]["durationFrames"] = montage_frames

        taken = {s["id"] for s in scenes}
        room = max(0, SCENES_BEFORE_SOUNDTRACK - len(scenes))
        chapter_scenes = []
        for i, chapter in enumerate(chapters[:room]):
            scene_id = f"scene_month_{i + 1}"
            while scene_id in taken:
                scene_id += "x"
            chapter_scenes.append(
                _blank_scene(scene_id, "monthly-montage", "month-chapter", CHAPTER_FRAMES, headline=chapter["label"], caption=f"{chapter['count']} photos", mediaIds=chapter["ids"])
            )
        scenes[at + 1 : at + 1] = chapter_scenes

        # A big upload should end on the wall of every photo, even if the AI left it out.
        if many and not any(s["animation"] == "photo-mosaic" for s in scenes) and len(scenes) < SCENES_BEFORE_SOUNDTRACK:
            wall_at = next((i for i, s in enumerate(scenes) if s["animation"] in ("award-reveal", "finale")), len(scenes))
            scene_id = "scene_wall"
            while scene_id in {s["id"] for s in scenes}:
                scene_id += "x"
            scenes.insert(wall_at, _blank_scene(scene_id, "highlight", "photo-mosaic", 105, headline="Every frame, accounted for", caption=f"{len(visual)} photos. Every one of them.", mediaIds=heroes[:MAX_MONTAGE_PHOTOS]))

        fit_length(scenes)
        data["scenes"] = scenes
        data["durationFrames"] = sum(s["durationFrames"] for s in scenes)
        return Storyboard.model_validate(data)
    except Exception as exc:  # noqa: BLE001 — never lose a valid AI storyboard over photo picking
        logger.warning("photo plan not applied to AI storyboard (%s)", exc)
        return storyboard
