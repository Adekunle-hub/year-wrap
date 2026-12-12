# YearWrapped — PRD (condensed, v2.0)

This is a working condensation of the full PRD v2.0 the product team provided, kept in sync with what's actually being built. The full prose PRD is the source of truth for product/UX details not repeated here; this file tracks architecture and build-relevant decisions.

## Vision

A mobile-first web app that turns a user's year of photos, videos, and voice notes into a ~45-75s cinematic 9:16 MP4 "movie" — Spotify-Wrapped-meets-documentary. Entertainment first, minimal typing, voice input, no mandatory registration, private by default, effortless sharing.

## Three experience modes

- **My Camera Roll** (flagship): bulk photo/video selection, local metadata scanning, no mandatory questions.
- **Tell My Story**: interactive Q&A journey (6 chapters: Opening/genre, Year in Emojis, Camera Roll Challenge, Plot Twist, Real Moments, Next Chapter — all skippable, voice/text/upload).
- **Full Experience**: combines both.

## Architecture (as of this build)

```
apps/web/          Next.js 16 + React 19 + Tailwind v4 + Framer Motion + Zustand.
                    Frontend/client-side-processing ONLY — owns no database,
                    no business logic, no AI calls. Talks to services/backend
                    over HTTP (lib/api-client.ts -> /api/v1/*).

services/backend/  Python 3 + FastAPI + SQLAlchemy 2.0 + Alembic + Celery + Redis
                    + Pydantic v2. Owns: sessions, media manifests/assets,
                    memory clustering, statistics, storyboards, render job
                    orchestration, consents, shares. See its own README.md.

services/renderer/ Remotion v4 + FFmpeg, a standalone Node/TS process.
                    Polls services/backend's /api/v1/renders/queue/next (or
                    is nudged by a Celery task), claims a job, renders the
                    shared composition, uploads the finished MP4 back.

packages/contracts/ The storyboard JSON Schema — the one shape apps/web,
                    services/backend (Pydantic) and services/renderer (TS)
                    each hand-mirror. No codegen between them yet (see its
                    README "Known gaps").

infrastructure/     docker-compose for local multi-service dev (not yet written).
```

This is a deliberate pivot from an earlier all-Next.js build: the product brief was expanded (PRD v2.0) to require a Python/FastAPI/Celery/Redis backend with real media-intelligence algorithms (duplicate detection, quality scoring, clustering, statistics), while keeping Next.js as the frontend only.

## Memory Intelligence Engine (services/backend/app/memory_engine/)

- `metadata.py` — EXIF/video metadata extraction, date-source provenance (exif_original > other_uncertain > unknown — never trusts file-mtime).
- `duplicates.py` — SHA-256 exact + perceptual-hash (imagehash) near-duplicate grouping.
- `quality.py` — sharpness/brightness/contrast heuristic score (OpenCV Laplacian variance when available, Pillow-only fallback otherwise) — for ranking only, never auto-exclusion.
- `clustering.py` — time-window clustering only in this build; visual-embedding clustering explicitly deferred per the PRD.
- `statistics.py` — the Core Statistics list, purely computed, each with an `applicable`/`denominator` so sparse data suppresses a stat rather than faking one.
- `highlights.py` — bounded, diverse, quality-ranked highlight selection; never silently un-selects something the user already approved.

## Storyboard contract (packages/contracts/storyboard.schema.json)

`schemaVersion`, `year`, `movieTitle`, `theme` (cinematic/beautiful_chaos/nostalgic/minimal), `tone`, `fps` (30), `width`/`height`, `durationFrames` (900-2250), `scenes[]` (3-12; `type`, `durationFrames`, `headline`/`caption`/`voiceoverText`, `animation` — 18-value closed enum, `mediaIds`/`statisticIds`/`sourceInputIds`), optional `personalAward`, `closingMessage`.

The AI layer (`services/backend/app/ai/`) can only ever select an `animation` id from that closed enum and reference media/statistic ids that already exist — it never emits markup or code, and a deterministic fallback (`app/ai/fallback.py`) covers any AI failure, missing API key, or validation failure.

## MVP scope exclusions

Surprise Ending (friend contributions — DB table `contributions` reserved but unwired), native apps, paid subscriptions, auto gallery/social access, AI-generated video footage, advanced timeline editing, social networking.

## Safety/privacy constraints (threaded throughout)

Never fabricate facts/achievements/relationships; affectionate-only humor (never mocking grief, illness, hardship, appearance); consent-gated AI media analysis/voice transcription; capture dates carry source + confidence, never silently "confirmed"; no raw media/answers in logs; revocable unlisted share links; 7-day auto-expiry for unpublished sessions; full user-initiated deletion (cascades + storage cleanup).

## Open decision: Supabase

The user has flagged intent to use Supabase, scope not yet decided — either (a) just as the Postgres + Storage backing `services/backend` talks to (swap SQLite/local-disk for Supabase, keep all FastAPI/Celery business logic as-is — `app/core/config.py` already has a `storage_backend` setting and `database_url`, so this is a config change, not a rewrite), or (b) replacing `services/backend` entirely and having `apps/web` talk to Supabase directly, which would undo this build's Python/FastAPI/Celery pivot. **Do not assume either without asking** — confirm scope before touching the backend architecture again.

See TASKS.md for the actual build phases and what's been verified vs. stubbed.
