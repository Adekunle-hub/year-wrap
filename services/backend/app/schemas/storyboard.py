"""
Pydantic mirror of packages/contracts/storyboard.schema.json — this IS the
authoritative shape at runtime (the JSON Schema file documents it for the
TypeScript side, which hand-mirrors these same enums — see
packages/contracts/README.md "Known gaps").
"""

from typing import Literal

from pydantic import BaseModel, Field, model_validator

SceneType = Literal[
    "intro", "statistic", "monthly-montage", "highlight", "plot-twist", "people", "reflection", "next-chapter"
]
AnimationId = Literal[
    "cinematic-reveal",
    "animated-counter",
    "film-strip",
    "polaroid-fall",
    "kinetic-type",
    "newspaper-reveal",
    "parallax-zoom",
    "split-screen",
    "film-burn",
    "scrapbook",
    "calendar-flip",
    "timeline",
    "beat-sync",
    "confetti",
    "crossfade",
    "credits-sequence",
    "photo-wall",
    "countdown",
    "title-slam",
    "moment-cuts",
    "year-numbers",
    "photo-mosaic",
    "award-reveal",
    "quote-slam",
    "finale",
    "soundtrack-card",
    "month-chapter",
]
ThemeId = Literal["cinematic", "beautiful_chaos", "nostalgic", "minimal"]
Tone = Literal["comedy", "romantic", "adventure", "drama", "comeback", "chaos", "mixed"]

FPS = 30


class Scene(BaseModel):
    id: str = Field(max_length=64)
    type: SceneType
    duration_frames: int = Field(ge=30, le=600, alias="durationFrames")
    headline: str | None = Field(default=None, max_length=80)
    caption: str | None = Field(default=None, max_length=220)
    voiceover_text: str | None = Field(default=None, max_length=400, alias="voiceoverText")
    animation: AnimationId
    media_ids: list[str] = Field(default_factory=list, max_length=12, alias="mediaIds")
    statistic_ids: list[str] = Field(default_factory=list, max_length=6, alias="statisticIds")
    source_input_ids: list[str] = Field(default_factory=list, max_length=6, alias="sourceInputIds")

    model_config = {"populate_by_name": True}


class PersonalAward(BaseModel):
    title: str = Field(max_length=60)
    description: str = Field(max_length=200)


class Soundtrack(BaseModel):
    """The person's "song of the year".

    provider "spotify": picked from Spotify. Metadata only: Spotify's terms
    forbid putting its audio in a video, so the movie shows it and web pages
    play it through Spotify's embed beside the video.
    provider "upload": an audio file the person uploaded (audio_asset_id).
    The chosen part is mixed into the movie file itself, so it plays in the
    download and wherever the video is shared."""

    provider: Literal["spotify", "upload"] = "spotify"
    # Spotify track id, or for uploads the audio asset's id.
    track_id: str = Field(pattern=r"^[A-Za-z0-9-]{22,36}$", alias="trackId")
    audio_asset_id: str | None = Field(default=None, pattern=r"^[0-9a-f-]{36}$", alias="audioAssetId")
    title: str = Field(min_length=1, max_length=120)
    artist: str = Field(default="", max_length=160)
    album: str | None = Field(default=None, max_length=160)
    # Only Spotify's image CDN: the renderer fetches this URL.
    image_url: str | None = Field(default=None, pattern=r"^https://i\.scdn\.co/image/[A-Za-z0-9]+$", alias="imageUrl")
    external_url: str | None = Field(default=None, pattern=r"^https://open\.spotify\.com/track/[A-Za-z0-9]{22}", alias="externalUrl")
    # The part of the song the person chose to play with the movie (max 30s).
    # Pages seek Spotify's player to start_ms and loop clip_ms; listeners who
    # only get Spotify's 30s preview hear that preview instead.
    # Up to 24h: long recitations, DJ sets and albums-as-one-track exist.
    duration_ms: int | None = Field(default=None, ge=0, le=86_400_000, alias="durationMs")
    start_ms: int | None = Field(default=None, ge=0, le=86_400_000, alias="startMs")
    clip_ms: int | None = Field(default=None, ge=5_000, le=30_000, alias="clipMs")

    model_config = {"populate_by_name": True}

    @model_validator(mode="after")
    def _clip_inside_song(self) -> "Soundtrack":
        if self.provider == "spotify" and (len(self.track_id) != 22 or "-" in self.track_id or not self.external_url):
            raise ValueError("a Spotify soundtrack needs its 22-character track id and link")
        if self.provider == "upload":
            if not self.audio_asset_id:
                raise ValueError("an uploaded soundtrack needs its audio file")
            self.image_url = None  # no cover art for uploads
            self.external_url = None
        if self.start_ms is not None and self.clip_ms is None:
            self.clip_ms = 30_000
        if self.start_ms is not None and self.duration_ms:
            self.start_ms = max(0, min(self.start_ms, self.duration_ms - (self.clip_ms or 0)))
        return self


class Storyboard(BaseModel):
    schema_version: Literal["1.0"] = Field(default="1.0", alias="schemaVersion")
    year: int = Field(ge=2000, le=2100)
    movie_title: str = Field(max_length=80, alias="movieTitle")
    theme: ThemeId
    tone: Tone
    fps: Literal[30] = FPS
    width: Literal[720, 1080]
    height: Literal[1280, 1920]
    duration_frames: int = Field(ge=600, le=2250, alias="durationFrames")
    scenes: list[Scene] = Field(min_length=3, max_length=12)
    personal_award: PersonalAward | None = Field(default=None, alias="personalAward")
    closing_message: str = Field(default="", max_length=400, alias="closingMessage")
    soundtrack: Soundtrack | None = None

    model_config = {"populate_by_name": True}

    @model_validator(mode="after")
    def _scenes_fit_total_duration(self) -> "Storyboard":
        total = sum(s.duration_frames for s in self.scenes)
        if abs(total - self.duration_frames) > FPS * 2:  # 2s tolerance
            raise ValueError(
                f"durationFrames ({self.duration_frames}) doesn't match sum of scene durations ({total})"
            )
        return self
