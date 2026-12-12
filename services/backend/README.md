# YearWrapped — backend (Python/FastAPI)

**Status: written, never executed.** No Python interpreter was available in the environment this was built in. Before trusting anything here, run it — see "Running locally" below, and `TASKS.md` at the repo root for the full verified/stubbed breakdown.

## Running locally (zero external services)

```
python -m venv .venv
.venv\Scripts\activate        # or: source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head          # creates ./dev.db (SQLite)
uvicorn app.main:app --reload --port 8000
```

Defaults (see `app/core/config.py`): SQLite instead of Postgres, Celery `task_always_eager` instead of a real Redis broker, the mock AI provider instead of Gemini/OpenAI, local-disk storage under `.data/storage`. Every one of these is overridable via environment variables / `.env` — see `.env.example` (not yet created — copy the `Settings` fields in `app/core/config.py`).

## Running with real infrastructure

Set `DATABASE_URL` to a Postgres URL, `REDIS_URL` to a Redis URL, `CELERY_EAGER=false`, and either `GEMINI_API_KEY` or `OPENAI_API_KEY`. Run a separate Celery worker:

```
celery -A app.core.celery_app worker --loglevel=info
```

None of this (Postgres, Redis, a real Celery worker process, a real Gemini/OpenAI call) has been exercised in this build.

## Structure

- `app/core/` — settings, DB session, guest-session signing (itsdangerous — no external auth provider), Celery app.
- `app/models/` — SQLAlchemy 2.0 models, one file per table (section 35 of the PRD).
- `app/schemas/` — Pydantic request/response models, including the storyboard contract mirror (`schemas/storyboard.py`, matching `packages/contracts/storyboard.schema.json`).
- `app/memory_engine/` — the Memory Intelligence Engine: metadata extraction, duplicate detection, quality scoring, clustering, statistics, highlight selection. Pure functions/dataclasses, no DB/HTTP — easy to unit test once there's a Python environment to test in.
- `app/ai/` — the Story Director: provider interface + mock/Gemini/OpenAI implementations, prompts, deterministic fallback, and the orchestrator (`story_director.py`) that always validates AI output and always has a non-AI path.
- `app/media/` — storage abstraction (local disk / S3-compatible) and image/video processing (thumbnails, normalization).
- `app/tasks/` — Celery tasks, run synchronously in-process by default (see `celery_eager` above).
- `app/api/v1/` — the REST surface. See `app/main.py` for how it's mounted.
- `migrations/` — Alembic. `versions/0001_init.py` is hand-written to mirror `app/models/*.py`; it has never been diffed against an actual `alembic revision --autogenerate` run. Do that before trusting it against Postgres.

## Known gaps

- No tests (pytest is in `requirements.txt`, unused).
- No Celery beat schedule wired for `cleanup_tasks.purge_expired_sessions` (the task exists, nothing calls it periodically).
- `render_tasks.run_render_job` only best-effort "nudges" the renderer over HTTP — the renderer is expected to also poll `GET /api/v1/renders/queue/next` on its own schedule, which is the path actually relied on.
- Real multimodal media analysis (`GeminiProvider.analyze_media` / `OpenAIProvider.analyze_media`) raises `NotImplementedError` — only the mock provider's placeholder suggestions work today.
