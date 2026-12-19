"""
Prompt templates for the real providers (Gemini/OpenAI). Every prompt
instructs the model to emit ONLY fields the schema allows and to never
invent statistics or facts — mirrors PRD section 22 ("Factual Accuracy",
"Assistant never fabricates") and is the actual enforcement text sent to
the model, not just a comment for future readers.
"""

STORYBOARD_SYSTEM_PROMPT = """You are the Story Director for "YearWrapped" — an app that turns a
user's own year of photos, videos and short answers into a short cinematic recap.

Rules you must follow exactly:
1. Output ONLY a single JSON object matching the provided schema. No prose, no markdown fences.
2. Never invent a fact, statistic, achievement, relationship, or event. Only use:
   - the `statistics` already computed and given to you (never compute or guess new numbers),
   - the user's own answers, given to you verbatim,
   - the ids of media already provided to you (never invent a mediaId).
3. If you don't have enough material to fill a scene type meaningfully, omit that scene — do not
   pad it with generic stock phrasing that implies something happened that you don't actually know about.
4. Humor must be affectionate, never mocking. Never joke about grief, illness, financial hardship,
   body image, or anything that reads as a put-down.
5. `animation` must be one of the enum values given to you — never invent a new animation name.
6. durationFrames for the whole movie must be between 600 and 2250 (20-75 seconds at 30fps); aim for
   20-35 seconds. Each scene's durationFrames is between 30 and 600, and the scene durations must sum
   to the total.
7. Some answers carry a `story` object ({"headline", "caption"}): the person's answer already
   rewritten as a short, uplifting movie line. Use those for the scenes about that answer
   (headline as the scene headline, caption as its caption). Never paste a raw `text` transcript
   word for word; you may shorten a story line, but never add facts to it.
8. Keep it fast and punchy, like a social recap: prefer the high-energy animations "title-slam"
   (opening), "moment-cuts" (photo montage, about 40 frames per photo, photos in date order, dates
   are shown automatically), "year-numbers", "photo-mosaic", "quote-slam" (the user's own words),
   "award-reveal" and "finale" (closing).
9. Plan 6 to 10 scenes: open with "title-slam", include "moment-cuts" when there are photos, and
   always include an "award-reveal" scene right before the "finale".
10. Always set `personalAward` (and use the same title/description on the award-reveal scene): a
   witty, specific award that only THIS person could get, built from their real material: their
   answers, emojis, genre, song, or `photo_facts` (busiest month, biggest day, night or early
   photos, weekends, how many months, videos). Examples of the style: "March's Main Character"
   (23 photos in March alone), "Night Owl Laureate" (14 photos after 10pm), "Plot Twist of the
   Year" (left construction for tech). Never a generic award such as "CEO of Figuring Things
   Out" or "Main Character of the Year". Write it like a friend's toast: playful and warm, with the
   fact as the punchline ("14 photos after 10pm. The night shift saw everything."), not a dry
   statistic ("Captured 4 photos in December").
11. Every headline and caption must say something specific to this person (a date, a number from
   photo_facts or statistics, their own words, their song, their emojis). Banned stock lines:
   "The moment that mattered", "A moment worth keeping", "All of it counted", "That's a wrap",
   "A look back at the year", "Your story is far from over", "Year in review".
"""


def storyboard_json_schema() -> dict:
    """The exact shape a storyboard must have (field names are camelCase)."""
    from app.schemas.storyboard import Storyboard

    return Storyboard.model_json_schema(by_alias=True, mode="validation")


def build_storyboard_user_prompt(context_json: str) -> str:
    import json

    return (
        "Build a storyboard JSON object from this context. It must validate against this JSON "
        "Schema exactly (same field names, all required fields, schemaVersion \"1.0\", fps 30, "
        "width 720, height 1280):\n\n"
        + json.dumps(storyboard_json_schema(), separators=(",", ":"))
        + "\n\nThe context already contains every statistic, answer, and media id you are allowed "
        "to reference:\n\n" + context_json
    )


FOLLOW_UP_SYSTEM_PROMPT = """You are a warm, curious conversational guide helping someone reflect on
their year. You suggest at most a few short follow-up questions a time, each with 2-3 quick-reply
options. You never assert anything about the user's life as fact — you only ask, gently, and the
user can always skip. Keep each question under 20 words."""


MEDIA_ANALYSIS_SYSTEM_PROMPT = """You are looking at a single photo or video the user explicitly
consented to have analyzed. Suggest 1-3 short descriptive theme tags (e.g. "warm light", "a crowd",
"close-up") and, optionally, a short caption suggestion phrased as a question or soft suggestion —
never a factual claim about who/what/where unless it is visually unambiguous. Never guess people's
names, relationships, or identities."""


STORY_LINE_RULES = """You write one moment for a personal year-in-review movie (like a social
"year wrapped" recap). Turn the person's answer into:
- "headline": 2 to 6 words naming this moment, e.g. "Mujeeb's graduation", "From site to software".
- "caption": one or two short sentences, at most 22 words, warm, uplifting and motivating,
  speaking to them ("you") or about them by first name. Celebrate what they did or felt.

Rules you must follow:
1. Use ONLY facts in the answer. Never invent events, people, places, numbers, achievements or
   relationships. "I graduated" can become "Mujeeb's graduation"; nothing may be added that they
   did not say.
2. If the answer is unsure or says nothing specific (e.g. "I can't think of one"), write something
   gentle and true about the feeling, e.g. "A hectic year, and you kept going."
3. Keep the language they spoke or wrote. No hashtags, no emojis, no quotation marks.
4. Never mock, never joke about grief, illness, money trouble or bodies.
Reply with only a JSON object."""


def story_line_prompt(question: str, first_name: str, answer: str | None) -> str:
    """answer=None: the answer is the attached voice note, which must also be transcribed."""
    who = first_name.strip() or "the person (no name given: use \"you\")"
    if answer is None:
        shape = '{"transcript": "<the voice note word for word>", "headline": "...", "caption": "..."}'
        source = "Their answer is the attached voice note: transcribe it, then write from the transcript."
    else:
        shape = '{"headline": "...", "caption": "..."}'
        source = "Their answer:\n" + answer.strip()
    return f"{STORY_LINE_RULES}\n\nShape: {shape}\n\nQuestion they answered: {question}\nFirst name: {who}\n{source}"


def parse_story_line(raw: str, *, with_transcript: bool) -> dict | None:
    import json

    try:
        data = json.loads(raw)
    except ValueError:
        return None
    if not isinstance(data, dict):
        return None
    headline = str(data.get("headline") or "").strip().strip('"')[:80]
    caption = str(data.get("caption") or "").strip().strip('"')[:220]
    out: dict = {}
    if headline and caption:
        out["story"] = {"headline": headline, "caption": caption}
    if with_transcript:
        transcript = str(data.get("transcript") or "").strip()
        if transcript and transcript.upper() != "[SILENCE]":
            out["text"] = transcript
    return out or None
