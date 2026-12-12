"""
Adds the person's Spotify "song of the year" to a generated storyboard.

The pick is stored as the "soundtrack" answer (see apps/web SoundtrackPicker).
It is applied after generation, AI or fallback alike, so the song is never
something the AI chose or invented: it is exactly what the person picked.
"""

import logging

from pydantic import ValidationError

from app.schemas.storyboard import Soundtrack, Storyboard

logger = logging.getLogger(__name__)

SOUNDTRACK_SCENE_ID = "scene_soundtrack"
SOUNDTRACK_FRAMES = 75
MAX_FRAMES = 2250
MAX_SCENES = 12


def soundtrack_from_answers(answers: dict) -> Soundtrack | None:
    value = answers.get("soundtrack")
    if not isinstance(value, dict) or not value.get("trackId"):
        return None
    # Never lose the song over a detail: try as saved, then without the chosen
    # part, then also without the cover (only Spotify's CDN is allowed).
    part_fields = ("durationMs", "startMs", "clipMs")
    attempts = (
        value,
        {k: v for k, v in value.items() if k not in part_fields},
        {**{k: v for k, v in value.items() if k not in part_fields}, "imageUrl": None},
    )
    for attempt in attempts:
        try:
            return Soundtrack.model_validate(attempt)
        except ValidationError as exc:
            logger.warning("soundtrack answer rejected (%s); trying with less", exc.errors()[0].get("msg"))
    return None


def apply_soundtrack(storyboard: Storyboard, answers: dict) -> Storyboard:
    soundtrack = soundtrack_from_answers(answers)
    if soundtrack is None:
        return storyboard

    data = storyboard.model_dump(by_alias=True, mode="json")
    data["soundtrack"] = soundtrack.model_dump(by_alias=True, mode="json")
    scenes = [s for s in data["scenes"] if s["id"] != SOUNDTRACK_SCENE_ID and s["animation"] != "soundtrack-card"]
    total = sum(s["durationFrames"] for s in scenes)

    if len(scenes) < MAX_SCENES and total + SOUNDTRACK_FRAMES <= MAX_FRAMES:
        # Right after the opening title: "this year sounded like..."
        scenes.insert(
            min(1, len(scenes)),
            {
                "id": SOUNDTRACK_SCENE_ID,
                "type": "highlight",
                "durationFrames": SOUNDTRACK_FRAMES,
                "headline": "Soundtrack of the year",
                "caption": None,
                "voiceoverText": None,
                "animation": "soundtrack-card",
                "mediaIds": [],
                "statisticIds": [],
                "sourceInputIds": ["soundtrack"],
            },
        )
        total += SOUNDTRACK_FRAMES

    data["scenes"] = scenes
    data["durationFrames"] = total
    try:
        return Storyboard.model_validate(data)
    except ValidationError:
        return storyboard
