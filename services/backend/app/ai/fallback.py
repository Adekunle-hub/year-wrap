"""
Deterministic, AI-free storyboard builder (PRD section 22: "Implement
deterministic templates when the AI service is unavailable").

Builds a short, fast recap (about 20-30 seconds) from the high-energy
"wrapped" scenes: a title slam, the person's photos as fast date-stamped
cuts in capture order, their numbers, a photo mosaic, their own words if
they typed any, an award, and a finale. A scene that would need material
the person doesn't have is left out rather than filled with an invented
placeholder; every number shown is computed by the renderer from the
uploaded media itself.
"""

from app.ai.awards import build_personal_award, pick, seed_for
from app.ai.photo_select import chronological, month_chapters, photo_score, select_heroes
from app.ai.types import StoryContext

FPS = 30
FRAMES_PER_PHOTO = 45  # 1.5s: long enough to actually see each featured photo
MAX_MONTAGE_PHOTOS = 12
# With many photos, fewer heroes leave room for month chapters.
HEROES_WITH_CHAPTERS = 10
MAX_MONTH_CHAPTERS = 4
CHAPTER_FRAMES = 66
MIN_FRAMES, MAX_FRAMES = 600, 2250

GENRE_TITLES = {
    "comedy": "A comedy",
    "romantic": "A love story",
    "romance": "A love story",
    "adventure": "An adventure",
    "drama": "A drama",
    "comeback": "A comeback story",
    "chaos": "Beautiful chaos",
    "survival": "A survival documentary",
    "mixed": "A bit of everything",
}

# The web app's genre ids (apps/web/lib/theme.ts GENRES) -> the keys above.
GENRE_ALIASES = {
    "rom_com": "romantic",
    "survival_documentary": "survival",
    "comeback_story": "comeback",
    "absolute_chaos": "chaos",
    "a_little_bit_of_everything": "mixed",
}
GENRE_TONE = {"survival": "drama", "romance": "romantic"}
TONES = ("comedy", "romantic", "adventure", "drama", "comeback", "chaos")

# Awards are built from the person's own photos and answers: app/ai/awards.py.


# Story answers shown as quote scenes, in order: headlines to choose from
# when there's no AI-written one (varied per person, never one stock line),
# and the upload categories of the photo that goes with the story.
OWN_WORDS = [
    ("real_moment", ("Still thinking about this", "Core memory", "This one stays", "Remember this?", "The part you'd replay"), ("real_moment",)),
    ("secret_story_note", ("Behind the photo", "The untold part", "Off the record", "What the photo doesn't say"), ("secret_story", "favourite_photo")),
]

WALL_LINES = ("Every frame, accounted for", "The whole camera roll, in one shot", "Zero skips", "Proof of a full year", "All of this happened")
FINALE_LINES = ("Sequel already in production.", "Same lead, new season.", "To be continued.", "The next chapter starts now.", "Watch this space.")


def _story(answers: dict, key: str) -> dict:
    """The AI-written movie line for an answer (app/ai/transcribe.py), if any."""
    value = answers.get(key)
    story = value.get("story") if isinstance(value, dict) else None
    return story if isinstance(story, dict) else {}


def _answer_text(answers: dict, key: str) -> str | None:
    """The line to show for an answer: the AI-written caption when there is
    one, otherwise what the person typed or said."""
    value = answers.get(key)
    if isinstance(value, str):
        return value.strip() or None
    caption = _story(answers, key).get("caption")
    if isinstance(caption, str) and caption.strip():
        return caption.strip()
    if isinstance(value, dict):
        for field in ("text", key):
            inner = value.get(field)
            if isinstance(inner, str) and inner.strip():
                return inner.strip()
    return None


def _genre(context: StoryContext) -> tuple[str | None, str | None]:
    """Returns (genre key, the person's own words if they typed a genre)."""
    value = context.answers.get("genre")
    if isinstance(value, dict) and isinstance(value.get("text"), str) and value["text"].strip():
        return "custom", value["text"].strip()
    raw = context.tone_hint or (value.get("genre") if isinstance(value, dict) else value)
    if not isinstance(raw, str) or not raw.strip():
        return None, None
    key = raw.strip().lower()
    return GENRE_ALIASES.get(key, key), None


def _clip(text: str, limit: int) -> str:
    return text if len(text) <= limit else text[: limit - 1].rstrip() + "…"


def _scene(scene_id: str, scene_type: str, animation: str, frames: int, **fields) -> dict:
    return {
        "id": scene_id,
        "type": scene_type,
        "durationFrames": frames,
        "headline": fields.get("headline"),
        "caption": fields.get("caption"),
        "animation": animation,
        "mediaIds": fields.get("mediaIds", []),
        "statisticIds": fields.get("statisticIds", []),
        "sourceInputIds": fields.get("sourceInputIds", []),
    }


def build_fallback_storyboard(context: StoryContext) -> dict:
    visual = chronological([m for m in context.available_media if m.get("media_type") in ("image", "video")])
    ids = [m["id"] for m in visual]
    # Many photos: feature a few (spread over the year, best shot of each
    # stretch, favourites always in), group the busiest months into collages,
    # and let the closing wall show everything. See app/ai/photo_select.py.
    many = len(visual) > MAX_MONTAGE_PHOTOS + 4
    heroes = select_heroes(visual, HEROES_WITH_CHAPTERS if many else MAX_MONTAGE_PHOTOS)
    montage = [m["id"] for m in heroes]
    seed = seed_for(context.available_media, context.first_name or "")
    # The person's own words (typed, or voice notes turned into text).
    own_words = [
        (key, _story(context.answers, key).get("headline") or pick(headlines, seed, key), text, categories)
        for key, headlines, categories in OWN_WORDS
        if (text := _answer_text(context.answers, key))
    ]
    plot_twist = _answer_text(context.answers, "plot_twist")
    # Stay within 12 scenes (one is kept free for the soundtrack card): title,
    # montage, numbers, wall, award and finale are always planned for, then
    # the answers; month chapters get whatever room is left.
    room_for_chapters = max(0, 11 - 6 - len(own_words) - (1 if plot_twist else 0))
    chapters = month_chapters(visual, set(montage), min(MAX_MONTH_CHAPTERS, room_for_chapters)) if many else []
    genre, own_genre = _genre(context)
    name = (context.first_name or "").strip()

    scenes: list[dict] = []

    photo_count = f"{len(ids)} {'photo' if len(ids) == 1 else 'photos'}"
    if own_genre:
        subtitle = f"{own_genre}, in {photo_count}" if ids else own_genre
    elif genre and genre in GENRE_TITLES and ids:
        subtitle = f"{GENRE_TITLES[genre]} in {photo_count}"
    elif genre and genre in GENRE_TITLES:
        subtitle = GENRE_TITLES[genre]
    else:
        subtitle = "Your year, wrapped"
    scenes.append(
        _scene(
            "scene_title",
            "intro",
            "title-slam",
            75 if montage else 60,
            headline=_clip(f"{name}’s" if name else "Your", 80),
            caption=_clip(subtitle, 220),
            mediaIds=montage[:4],
            sourceInputIds=["genre"] if genre else [],
        )
    )

    if montage:
        scenes.append(
            _scene(
                "scene_moments",
                "monthly-montage",
                "moment-cuts",
                min(600, max(60, FRAMES_PER_PHOTO * len(montage))),
                headline="The moments",
                mediaIds=montage,
            )
        )
        for i, chapter in enumerate(chapters):
            scenes.append(
                _scene(
                    f"scene_month_{i + 1}",
                    "monthly-montage",
                    "month-chapter",
                    CHAPTER_FRAMES,
                    headline=chapter["label"],
                    caption=f"{chapter['count']} photos",
                    mediaIds=chapter["ids"],
                )
            )
        scenes.append(
            _scene(
                "scene_numbers",
                "statistic",
                "year-numbers",
                105,
                headline="Your year in numbers",
                statisticIds=[
                    k for k in ("total_photos", "total_videos") if any(s.get("statistic_key") == k for s in context.statistics)
                ],
            )
        )

    if len(ids) >= 3:
        scenes.append(
            _scene(
                "scene_mosaic",
                "highlight",
                "photo-mosaic",
                105 if many else 84,
                headline=pick(WALL_LINES, seed, "wall"),
                # The wall itself shows every photo in the movie; these are its anchors.
                caption=f"{len(ids)} photos. Every one of them." if many else None,
                mediaIds=montage[:12],
            )
        )

    for key, headline, text, categories in own_words:
        # The photo they added for this story, if any, appears with the line.
        photo = next(
            (m["id"] for category in categories for m in visual if m.get("category") == category),
            None,
        )
        scenes.append(
            _scene(
                f"scene_{key}",
                "highlight",
                "quote-slam",
                min(240, 75 + 7 * len(text.split())),
                headline=_clip(headline, 80),
                caption=_clip(text, 220),
                mediaIds=[photo] if photo else [],
                sourceInputIds=[key],
            )
        )

    if plot_twist:
        scenes.append(
            _scene(
                "scene_plot_twist",
                "plot-twist",
                "quote-slam",
                min(240, 60 + 6 * len(plot_twist.split())),
                headline=_clip(_story(context.answers, "plot_twist").get("headline") or "The plot twist", 80),
                caption=_clip(plot_twist, 220),
                sourceInputIds=["plot_twist"],
            )
        )

    plot_twist_story = _story(context.answers, "plot_twist").get("headline")
    short_twist = plot_twist if plot_twist and len(plot_twist.split()) <= 8 else None
    award = build_personal_award(
        context.available_media,
        context.answers,
        year=context.year,
        first_name=name,
        genre=genre,
        plot_twist_headline=plot_twist_story or short_twist,
    )
    scenes.append(
        _scene(
            "scene_award",
            "plot-twist",
            "award-reveal",
            105,
            headline=award["title"],
            caption=award["description"],
            mediaIds=[max(heroes, key=photo_score)["id"]] if heroes else [],
            sourceInputIds=["genre"] if genre else [],
        )
    )

    next_chapter = _answer_text(context.answers, "next_chapter")
    finale_line = pick(FINALE_LINES, seed, "finale")
    scenes.append(
        _scene(
            "scene_finale",
            "next-chapter",
            "finale",
            96,
            headline="See you in",
            caption=_clip(next_chapter, 220) if next_chapter else finale_line,
            mediaIds=montage[-5:],
            sourceInputIds=["next_chapter"] if next_chapter else [],
        )
    )

    total_frames = sum(s["durationFrames"] for s in scenes)
    if total_frames < MIN_FRAMES:
        # Too little material for 20 seconds: give the extra time to the
        # photo montage first (slower cuts), then spread the rest evenly.
        shortfall = MIN_FRAMES - total_frames
        for s in scenes:
            if s["animation"] == "moment-cuts":
                extra = min(shortfall, 600 - s["durationFrames"], len(s["mediaIds"]) * 20)
                s["durationFrames"] += extra
                shortfall -= extra
        if shortfall > 0:
            per_scene, remainder = divmod(shortfall, len(scenes))
            for i, s in enumerate(scenes):
                s["durationFrames"] += per_scene + (1 if i < remainder else 0)
    elif total_frames > MAX_FRAMES:
        scale = MAX_FRAMES / total_frames
        for s in scenes:
            s["durationFrames"] = max(FPS, int(s["durationFrames"] * scale))
    total_frames = sum(s["durationFrames"] for s in scenes)

    return {
        "schemaVersion": "1.0",
        "year": context.year,
        "movieTitle": _clip(f"{context.year}: {name or 'My'} Year", 80),
        "theme": context.theme or "cinematic",
        "tone": GENRE_TONE.get(genre or "", genre) if GENRE_TONE.get(genre or "", genre) in TONES else "mixed",
        "fps": FPS,
        "width": 720,
        "height": 1280,
        "durationFrames": total_frames,
        "scenes": scenes,
        "personalAward": award,
        "closingMessage": _clip(next_chapter, 400) if next_chapter else finale_line,
    }
