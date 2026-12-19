"""
The closing award and the movie's small lines, built from what this person
actually gave us: when their photos were taken (busiest month, nights,
weekends, their biggest day), their videos, emojis, genre, plot twist and
song. Every award states something true about them; none is invented.

Used by the built-in storyboard (fallback.py) and to replace a missing or
stock award in an AI-written one (story_director.py). The AI also gets the
same photo facts (photo_facts) to write from.

Choices are seeded by the person's own photos, so two people with the same
genre don't get the same award, and regenerating one movie keeps its award.
"""

from __future__ import annotations

import hashlib
from collections import Counter
from datetime import datetime

from app.ai.photo_select import MONTH_NAMES

WEEKDAYS = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")

# Stock lines from earlier versions, and generic AI phrasing: never shown as an award.
STOCK_AWARD_TITLES = {
    "ceo of figuring things out",
    "main character of the year",
    "best year ever",
    "year in review",
    "most improved",
}


def seed_for(context_media: list[dict], first_name: str = "") -> int:
    ids = ",".join(sorted(str(m.get("id")) for m in context_media))
    return int(hashlib.sha256(f"{first_name}|{ids}".encode()).hexdigest()[:8], 16)


def pick(options: list | tuple, seed: int, salt: str = ""):
    """A stable choice: same person, same pick; different people, different picks."""
    if not options:
        return None
    if salt:
        seed = int(hashlib.sha256(f"{seed}|{salt}".encode()).hexdigest()[:8], 16)
    return options[seed % len(options)]


def _when(m: dict) -> datetime | None:
    raw = m.get("captured_at")
    if not raw:
        return None
    try:
        return datetime.fromisoformat(str(raw).replace("Z", "+00:00")).replace(tzinfo=None)
    except ValueError:
        return None


def _has_time(m: dict) -> bool:
    # A date-only file name is stored at noon: no real time to judge nights by.
    when = _when(m)
    return bool(when) and not (when.hour == 12 and when.minute == 0 and when.second == 0)


def photo_facts(media: list[dict]) -> dict:
    """Plain facts about when the photos were taken, for the AI and the awards."""
    visual = [m for m in media if m.get("media_type") in ("image", "video")]
    dated = [(m, _when(m)) for m in visual if _when(m)]
    timed = [w for m, w in dated if _has_time(m)]
    facts: dict = {
        "photos": sum(1 for m in visual if m.get("media_type") == "image"),
        "videos": sum(1 for m in visual if m.get("media_type") == "video"),
        "dated": len(dated),
    }
    if not dated:
        return facts
    months = Counter(w.month for _, w in dated)
    month, in_month = months.most_common(1)[0]
    days = Counter(w.date() for _, w in dated)
    day, on_day = days.most_common(1)[0]
    facts.update(
        {
            "busiest_month": MONTH_NAMES[month - 1],
            "photos_in_busiest_month": in_month,
            "months_with_photos": len(months),
            "busiest_day": f"{MONTH_NAMES[day.month - 1]} {day.day}",
            "busiest_day_weekday": WEEKDAYS[day.weekday()],
            "photos_on_busiest_day": on_day,
            "weekend_photos": sum(1 for _, w in dated if w.weekday() >= 5),
            "first_photo": f"{MONTH_NAMES[min(w for _, w in dated).month - 1]} {min(w for _, w in dated).day}",
            "last_photo": f"{MONTH_NAMES[max(w for _, w in dated).month - 1]} {max(w for _, w in dated).day}",
        }
    )
    if timed:
        facts["photos_with_time"] = len(timed)
        facts["night_photos"] = sum(1 for w in timed if w.hour >= 22 or w.hour < 5)
        facts["early_photos"] = sum(1 for w in timed if 5 <= w.hour < 9)
    return facts


# Emoji -> (title, description). {year} is filled in.
EMOJI_AWARDS: dict[str, tuple[str, str]] = {
    "🔥": ("Certified Heat", "You picked the fire emoji, and the year backed it up."),
    "✈️": ("Frequent Flyer", "Bags packed, camera ready, always somewhere new."),
    "🌍": ("Citizen of Everywhere", "The world was the backdrop this year."),
    "❤️": ("Loved Loudly", "A year with your whole heart in it."),
    "😍": ("Heart Eyes All Year", "You found things worth staring at."),
    "🥰": ("Soft Life Ambassador", "Warm, close and full of your people."),
    "😂": ("Chief Laughter Officer", "If it was funny, you were probably there."),
    "🤣": ("Chief Laughter Officer", "If it was funny, you were probably there."),
    "💪": ("Built Different", "You carried a lot this year, and kept going."),
    "🎓": ("Class of {year}", "Cap, gown, done. Officially."),
    "💼": ("Corner Office Energy", "Big moves, serious work, real progress."),
    "🎉": ("Party Headliner", "Every celebration needed you there."),
    "🥳": ("Party Headliner", "Every celebration needed you there."),
    "😴": ("Rest Is Productive", "You finally learned the art of slowing down."),
    "🙏": ("Grateful and Grounded", "A year you didn't take for granted."),
    "🎵": ("Soundtrack Curator", "Your year came with its own playlist."),
    "🎶": ("Soundtrack Curator", "Your year came with its own playlist."),
    "⚽": ("Matchday Legend", "Ninety minutes at a time."),
    "📚": ("Bookworm Laureate", "Chapter after chapter."),
    "🍕": ("Snack Connoisseur", "Food was a love language this year."),
    "🍔": ("Snack Connoisseur", "Food was a love language this year."),
    "👶": ("New Chapter Award", "Somebody small changed everything."),
    "💍": ("Said Yes", "The kind of year that comes with a ring."),
    "🏠": ("Keys to the Kingdom", "Home looked different by the end of it."),
    "🚀": ("Launch Season", "You went from idea to liftoff."),
    "🌱": ("Growth Spurt", "Quietly becoming someone new."),
    "😎": ("Coolest in the Room", "Unbothered. Moisturised. In your lane."),
    "💔": ("Survived It", "Some chapters hurt. You turned the page anyway."),
    "😅": ("Somehow Pulled It Off", "Nervous laughter, real results."),
    "🤯": ("Mind Officially Blown", "A year that kept surprising you."),
}

# Phones send emojis with or without the variation selector (U+FE0F).
_EMOJI_LOOKUP = {k.replace("\ufe0f", ""): v for k, v in EMOJI_AWARDS.items()}

GENRE_AWARDS: dict[str, list[tuple[str, str]]] = {
    "comedy": [
        ("Chief Chaos Officer", "For turning an ordinary year into a running bit."),
        ("Funniest Plot Holes", "The year made no sense, and you made it funny."),
        ("Best Comedic Timing", "Right place, wrong moment, great story."),
    ],
    "chaos": [
        ("Professional Chaos Coordinator", "No notes. Several incidents."),
        ("Most Unpredictable Season", "Even the writers didn't see it coming."),
        ("Survived the Plot", "It was a lot. You were more."),
    ],
    "romantic": [
        ("Hopeless Romantic of the Year", "For loving loudly and on purpose."),
        ("Best Love Story Subplot", "The kind of scenes people rewatch."),
    ],
    "adventure": [
        ("Professional Explorer", "For saying yes to the detour."),
        ("Passport Stamp Collector", "Always one more place to see."),
        ("Off the Beaten Path", "The long way round was the best part."),
    ],
    "drama": [
        ("Best Lead Performance", "Every scene, fully committed."),
        ("Standing Ovation", "A year with real stakes, played all the way through."),
    ],
    "comeback": [
        ("Comeback of the Year", "Down, never out."),
        ("Greatest Second Act", "The turnaround everyone will talk about."),
    ],
    "survival": [
        ("Still Standing", "Survived it. Filmed it."),
        ("Endurance Award", "Every day counted, even the hard ones."),
    ],
}

# When there's nothing specific to go on: still not one fixed line for everyone.
GENERAL_AWARDS = [
    ("Most Likely to Make It a Movie", "And here we are."),
    ("Best Supporting Role in Everyone's Year", "You showed up for people. It showed."),
    ("Plot Armour Recipient", "Whatever the year threw, you walked out fine."),
    ("Lead Role, No Audition", "Nobody else could have played this part."),
    ("Keeper of the Camera Roll", "You noticed the moments other people missed."),
    ("Season Finale Energy", "Ending the year better than you started it."),
]


def _clip(text: str, limit: int) -> str:
    return text if len(text) <= limit else text[: limit - 1].rstrip() + "…"


def build_personal_award(
    media: list[dict],
    answers: dict,
    *,
    year: int,
    first_name: str = "",
    genre: str | None = None,
    plot_twist_headline: str | None = None,
) -> dict:
    """Returns {"title", "description"}: the most specific true award we can give."""
    seed = seed_for(media, first_name)
    facts = photo_facts(media)
    specific: list[tuple[str, str]] = []  # from their own photos and words
    flavour: list[tuple[str, str]] = []  # from their picks (emoji, genre, song)

    dated = facts.get("dated", 0)
    if dated >= 4 and facts.get("months_with_photos", 0) >= 2 and facts.get("photos_in_busiest_month", 0) >= max(4, dated * 0.4):
        month = facts["busiest_month"]
        specific.append((f"{month}'s Main Character", f"{facts['photos_in_busiest_month']} photos in {month} alone. That month was yours."))
    if facts.get("photos_on_busiest_day", 0) >= 5:
        specific.append(
            (
                f"Most Documented Day: {facts['busiest_day']}",
                f"{facts['photos_on_busiest_day']} photos on one {facts['busiest_day_weekday']}. Something big happened.",
            )
        )
    timed = facts.get("photos_with_time", 0)
    if timed >= 4 and facts.get("night_photos", 0) >= max(3, timed * 0.3):
        specific.append(("Night Owl Laureate", f"{facts['night_photos']} photos after 10pm. The night shift saw everything."))
    if timed >= 4 and facts.get("early_photos", 0) >= max(3, timed * 0.3):
        specific.append(("Golden Hour Regular", f"{facts['early_photos']} photos before 9am. Who does that? You do."))
    if dated >= 6 and facts.get("weekend_photos", 0) >= dated * 0.6:
        share = round(100 * facts["weekend_photos"] / dated)
        specific.append(("Weekend Warrior", f"{share}% of your photos happened on a Saturday or Sunday."))
    if facts.get("months_with_photos", 0) >= 9:
        specific.append(("Twelve-Month Storyteller", f"Photos from {facts['months_with_photos']} different months. You never stopped noticing."))
    if facts.get("videos", 0) >= 3 and facts["videos"] >= (facts["videos"] + facts["photos"]) * 0.3:
        specific.append(("Director's Cut Award", f"{facts['videos']} videos. You don't just take photos, you roll film."))
    if plot_twist_headline:
        specific.append(("Plot Twist of the Year", _clip(plot_twist_headline.rstrip(".") + ".", 200)))

    emojis = answers.get("emojis")
    emoji_list = emojis.get("emojis") if isinstance(emojis, dict) else emojis
    if isinstance(emoji_list, str):
        emoji_list = [e for e in emoji_list.split() if e]
    for emoji in emoji_list or []:
        award = _EMOJI_LOOKUP.get(str(emoji).replace("\ufe0f", ""))
        if award:
            flavour.append((award[0].format(year=year), award[1]))
    soundtrack = answers.get("soundtrack")
    if isinstance(soundtrack, dict) and soundtrack.get("title") and soundtrack.get("artist"):
        flavour.append((_clip(f"Official {soundtrack['artist']} Ambassador", 60), _clip(f"You picked “{soundtrack['title']}” as the sound of {year}.", 200)))
    flavour.extend(GENRE_AWARDS.get(genre or "", []))

    pool = specific or flavour or GENERAL_AWARDS
    title, description = pick(pool, seed, "award")
    return {"title": _clip(title, 60), "description": _clip(description, 200)}


def is_stock_award(award: dict | None) -> bool:
    if not award or not str(award.get("title") or "").strip():
        return True
    return str(award["title"]).strip().lower() in STOCK_AWARD_TITLES
