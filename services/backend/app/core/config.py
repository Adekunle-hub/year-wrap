"""
Central settings object. Everything here has a working default so the
backend runs with zero external services (SQLite instead of Postgres, Celery
in eager/synchronous mode instead of a real Redis broker, the mock AI
provider instead of Gemini/OpenAI) — see TASKS.md "Verified vs. Stubbed".
"""

from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_env: Literal["development", "test", "production"] = "development"
    api_v1_prefix: str = "/api/v1"

    # Postgres in production; defaults to a local SQLite file so the backend
    # runs with no external DB for development. SQLAlchemy's generic Uuid/JSON
    # types (used throughout app/models) work against both dialects.
    database_url: str = "sqlite:///./dev.db"

    # Redis broker for Celery. When unset, celery_eager below governs
    # whether tasks run synchronously in-process instead (the path actually
    # exercised without a Redis instance running).
    redis_url: str | None = None
    celery_eager: bool = True

    # CORS: the Next.js frontend's origin(s), comma-separated.
    cors_allow_origins: str = "http://localhost:3000"

    # Guest session signing (itsdangerous). Generate a real secret for
    # production; this default is fine for local dev only.
    session_secret: str = "dev-only-insecure-secret-change-me"
    session_cookie_name: str = "yw_session"
    session_max_age_seconds: int = 60 * 60 * 24 * 30

    # Where uploads and movies are kept (see app/media/storage.py): "local"
    # disk by default; "supabase" for a private Supabase Storage bucket, needed
    # on hosts that wipe their disk on restart (Render's free plan).
    storage_backend: Literal["local", "supabase"] = "local"
    local_storage_dir: str = "./.data/storage"
    supabase_url: str | None = None  # https://<project>.supabase.co
    supabase_secret_key: str | None = None  # secret (sb_secret_...) or legacy service_role key; server only
    supabase_bucket: str = "media"

    # AI provider — "mock" | "gemini" | "openai"; unset picks whichever key
    # is present, else mock (same pattern as apps/web's TS AI layer had).
    ai_provider: Literal["mock", "gemini", "openai"] | None = None
    gemini_api_key: str | None = None
    # Google retires models for new keys often (2.0 and 2.5 already); override with GEMINI_MODEL if Google moves on again.
    gemini_model: str = "gemini-3.5-flash"
    # Voice notes -> text. Free-tier quotas are per model (20 requests/day), so
    # transcription uses a different model from storyboards.
    gemini_transcribe_model: str = "gemini-3.5-flash-lite"
    # Storyboards try these in order (comma-separated; GEMINI_MODEL first if it
    # isn't listed). Each model has its own free daily quota, and their speed
    # varies a lot from hour to hour; a slow or exhausted one is skipped for a while.
    gemini_storyboard_models: str = "gemini-3.5-flash,gemini-flash-lite-latest,gemini-3.5-flash-lite"
    openai_api_key: str | None = None
    openai_model: str = "gpt-4o-mini"

    # Spotify Web API (client-credentials flow, no user login): powers the
    # "song of your year" search. Unset -> /music/search answers 503 and the
    # picker says song search isn't connected. Metadata only: Spotify's
    # developer terms forbid putting its audio into a video, so the movie
    # shows the song and the web pages play it beside the video.
    spotify_client_id: str | None = None
    spotify_client_secret: str | None = None

    # Where the renderer service reaches this backend for job claiming /
    # status callbacks, and vice versa.
    renderer_callback_base_url: str = "http://localhost:8000"
    renderer_internal_token: str = "dev-only-insecure-renderer-token"

    # Where the render worker's status page lives when it runs on a host that
    # sleeps when idle (a free Hugging Face Space). The backend visits it on
    # startup, every few hours and whenever a movie is requested, which keeps
    # the worker awake or wakes it. Leave unset when the worker always runs.
    # Who makes the movie file: "browser" (the default) has the visitor's own
    # browser render it with @remotion/web-renderer and upload the MP4, so no
    # render server is needed; "worker" queues it for services/renderer.
    movie_renderer: Literal["browser", "worker"] = "browser"
    renderer_wake_url: str | None = None
    # Hugging Face access token (read-only is enough) when that Space is private.
    renderer_wake_token: str | None = None

    session_expiry_days: int = 7

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_allow_origins.split(",") if o.strip()]

    @property
    def resolved_ai_provider(self) -> Literal["mock", "gemini", "openai"]:
        if self.ai_provider:
            return self.ai_provider
        if self.gemini_api_key:
            return "gemini"
        if self.openai_api_key:
            return "openai"
        return "mock"


@lru_cache
def get_settings() -> Settings:
    return Settings()
