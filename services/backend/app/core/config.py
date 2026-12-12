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

    # Object storage: local disk by default (uploads/ dir, gitignored),
    # matching apps/web's own local-mock pattern. A real deployment points
    # this at S3-compatible or Supabase Storage — see docs in README.md.
    storage_backend: Literal["local", "s3"] = "local"
    local_storage_dir: str = "./.data/storage"
    s3_bucket: str | None = None
    s3_endpoint_url: str | None = None
    s3_access_key_id: str | None = None
    s3_secret_access_key: str | None = None

    # AI provider — "mock" | "gemini" | "openai"; unset picks whichever key
    # is present, else mock (same pattern as apps/web's TS AI layer had).
    ai_provider: Literal["mock", "gemini", "openai"] | None = None
    gemini_api_key: str | None = None
    # Google retires models for new keys often (2.0 and 2.5 already); override with GEMINI_MODEL if Google moves on again.
    gemini_model: str = "gemini-3.5-flash"
    # Voice notes -> text. Free-tier quotas are per model (20 requests/day), so
    # transcription uses a different model from storyboards.
    gemini_transcribe_model: str = "gemini-3.5-flash-lite"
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
