<p align="center">
  <img src="apps/web/public/brand/yearwrapped-logo.svg" alt="YearWrapped" width="420">
</p>

<p align="center"><strong>Your year, as a movie.</strong><br>
Turn a year of photos, videos and voice notes into a short cinematic film you can watch, download and share.</p>

---

## Contents

- [What it does](#what-it-does)
- [How it works](#how-it-works)
- [Project layout](#project-layout)
- [Tech stack](#tech-stack)
- [Running it on your computer](#running-it-on-your-computer)
- [Settings (environment variables)](#settings-environment-variables)
- [Using Supabase for the database](#using-supabase-for-the-database)
- [Music and soundtracks](#music-and-soundtracks)
- [Everyday commands](#everyday-commands)
- [Deploying](#deploying)
- [Troubleshooting](#troubleshooting)
- [Status and known gaps](#status-and-known-gaps)
- [Brand assets](#brand-assets)

---

## What it does

YearWrapped is a mobile-first web app. A visitor picks one of three ways in, and a minute or two later gets a 9:16 MP4 movie of their year, made for phones and stories.

| Mode | What the visitor does |
|---|---|
| **My Camera Roll** | Picks photos and videos. Dates and places are read on the device; no questions asked. |
| **Tell My Story** | Answers six short, skippable chapters (genre, year in emojis, plot twist, real moments, next chapter…) by voice or text. |
| **Full Experience** | Both: photos plus the stories behind them. |

Along the way the app:

- scans uploads for dates, duplicates and quality, groups them into moments and months, and works out stats for the year;
- has an AI "Story Director" write the storyboard (titles, chapters, captions), with a non-AI fallback so a movie is always made;
- plays the movie **live in the browser while the MP4 is still rendering**, so nobody stares at a progress bar;
- lets the visitor pick a "song of the year" (Spotify search) or upload their own audio, which is mixed into the downloadable MP4;
- creates private share links (`/m/<token>`) and a public "wall" of short notes left by people who made a movie.

No account is needed. Each visitor gets a signed, private guest cookie, and a session is meant to last 7 days.

---

## How it works

```
 Browser (phone or desktop)
   │
   │  uploads, answers, storyboard, status            ┌──────────────────────────┐
   ▼                                                   │  Database                │
 apps/web  ── HTTP /api/v1/* ──►  services/backend  ──►│  SQLite (local) or       │
 Next.js website                  FastAPI              │  Postgres / Supabase     │
   ▲                                │      ▲           └──────────────────────────┘
   │  live preview (Remotion Player)│      │
   │                                │      │ claims a render job, downloads the
   │                       files on disk   │ photos, uploads the finished MP4
   │                     (.data/storage)   │
   │                                       │
   └────── finished MP4, share link ── services/renderer
                                          Remotion + Chrome + ffmpeg worker
```

1. **`apps/web`** is only the website. It owns no database and no AI calls; everything goes through the backend's REST API.
2. **`services/backend`** owns all the data: sessions, media, answers, statistics, storyboards, render jobs, shares and the wall. It stores uploaded files on disk (`.data/storage`) and the records in the database.
3. **`services/renderer`** is a separate worker. It asks the backend for the next queued movie about once a second, renders it with Remotion in a headless Chrome, and uploads the MP4 back. It talks to the backend only over HTTP, so it can run on a different machine.
4. **`packages/contracts`** holds the storyboard JSON Schema that the backend (Pydantic), the renderer and the website each mirror.

The same Remotion composition (`services/renderer/remotion`) is used twice: the worker renders it to MP4, and the website plays it live with `@remotion/player` (imported through the `@movie/*` path alias).

---

## Project layout

```
life-wrapped-2026/
├─ apps/
│  └─ web/                     Next.js 16 website (port 3000)
│     ├─ app/                  routes: / (landing), /start, /camera-roll/[id],
│     │                        /journey/[id], /preview/[id], /m/[token], /wall, /example
│     ├─ features/             screens grouped by area (landing, journey, camera-roll, preview…)
│     ├─ components/           shared UI (layout shells, pickers, BrandMark, ui/*)
│     ├─ lib/                  API client, upload pipeline, types, helpers
│     ├─ store/                Zustand stores
│     └─ public/               fonts and brand assets (public/brand/*)
├─ services/
│  ├─ backend/                 FastAPI API (port 8000)
│  │  ├─ app/api/v1/           sessions, media, answers, statistics, storyboards,
│  │  │                        renders, shares, music, consents, wall
│  │  ├─ app/memory_engine/    metadata, duplicates, quality, clustering, stats, highlights
│  │  ├─ app/ai/               Story Director: Gemini / OpenAI / mock + fallback
│  │  ├─ app/media/            storage and image/video processing
│  │  ├─ app/models/           SQLAlchemy models, one per table
│  │  ├─ app/schemas/          Pydantic models (incl. the storyboard contract)
│  │  └─ migrations/           Alembic table set-up steps (0001, 0002, 0003…)
│  └─ renderer/                Remotion render worker
│     ├─ render-worker.ts      polls the backend, renders, uploads
│     ├─ remotion/             the movie: compositions, scenes, types
│     └─ Dockerfile            container with Chrome's system libraries
├─ packages/
│  └─ contracts/               storyboard.schema.json
├─ PRD.md                      condensed product brief
└─ TASKS.md                    build log: what is done, verified or stubbed
```

---

## Tech stack

| Part | Built with |
|---|---|
| Website | Next.js 16 (App Router, Turbopack, `cacheComponents`), React 19, Tailwind CSS v4, Radix UI, Framer Motion, Zustand, `@remotion/player` |
| Backend | Python 3.12, FastAPI, SQLAlchemy 2, Alembic, Pydantic v2, Celery (runs in-process by default), itsdangerous for guest cookies |
| Movie | Remotion 4, headless Chrome, ffmpeg (bundled via `@ffmpeg-installer/ffmpeg`), x264 |
| AI | Google Gemini (default when a key is set), OpenAI, or a built-in mock |
| Database | SQLite for local work; Postgres (e.g. Supabase) in production |

---

## Running it on your computer

You need **Node.js 20 or newer** and **Python 3.12**. Nothing else: no Docker, no database server, no Redis. ffmpeg comes with the renderer's packages, and Remotion downloads its own Chrome the first time it renders.

Open three terminals, one per part. Start the backend first.

### 1. Backend (http://localhost:8000)

Windows (PowerShell):

```powershell
cd services/backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
copy .env.example .env
.\.venv\Scripts\python.exe -m alembic upgrade head      # creates the tables (in ./dev.db by default)
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

macOS / Linux:

```bash
cd services/backend
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
cp .env.example .env
.venv/bin/python -m alembic upgrade head
.venv/bin/python -m uvicorn app.main:app --reload --port 8000
```

Check it: http://localhost:8000/docs shows every API route.

### 2. Render worker

```powershell
cd services/renderer
npm install
copy .env.example .env                # macOS/Linux: cp .env.example .env
npm run worker
```

It logs `[worker] …` lines and waits for movies to render.

### 3. Website (http://localhost:3000)

```powershell
cd apps/web
npm install
copy .env.example .env.local          # macOS/Linux: cp .env.example .env.local
npm run dev
```

Open http://localhost:3000 and pick a mode.

> **Without any keys** everything still works: the AI uses the mock Story Director, and the song picker says Spotify isn't connected. Add keys to `services/backend/.env` when you want the real thing.

---

## Settings (environment variables)

Each part reads its own file. **Never commit these files**; they are in `.gitignore`. The `.env.example` files next to them are the templates.

### Backend: `services/backend/.env`

| Name | Default | What it is |
|---|---|---|
| `APP_ENV` | `development` | Set to `production` when deployed. This makes the guest cookie `Secure` (HTTPS only). |
| `DATABASE_URL` | `sqlite:///./dev.db` | Database address. Use a `postgresql://…` URL for Postgres/Supabase. |
| `CORS_ALLOW_ORIGINS` | `http://localhost:3000` | The website's address(es), comma-separated. |
| `SESSION_SECRET` | dev value | Signs guest cookies. **Must be a long random value in production.** |
| `LOCAL_STORAGE_DIR` | `./.data/storage` | Where uploads and finished movies are saved. |
| `GEMINI_API_KEY` | unset | Turns on the Gemini Story Director and voice-note transcription. |
| `GEMINI_MODEL` | `gemini-3.5-flash` | Model for storyboards. |
| `GEMINI_TRANSCRIBE_MODEL` | `gemini-3.5-flash-lite` | Model for voice notes (a separate free-tier quota). |
| `OPENAI_API_KEY` / `OPENAI_MODEL` | unset / `gpt-4o-mini` | Alternative AI provider. |
| `AI_PROVIDER` | auto | Force `mock`, `gemini` or `openai`. By default: Gemini if its key is set, else OpenAI, else mock. |
| `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` | unset | Turns on "song of your year" search. Get them from developer.spotify.com. |
| `RENDERER_INTERNAL_TOKEN` | dev value | Shared secret between backend and render worker. **Random value in production; must match the worker's.** |
| `SESSION_EXPIRY_DAYS` | `7` | How long a session is kept. |
| `REDIS_URL` / `CELERY_EAGER` | unset / `true` | Optional: a real Celery queue. Not needed; tasks run in-process by default. |
| `STORAGE_BACKEND`, `S3_*` | `local` | S3-compatible storage. **Not finished yet** (see [Status](#status-and-known-gaps)); keep `local`. |

Make a random secret with:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

### Render worker: `services/renderer/.env`

| Name | Default | What it is |
|---|---|---|
| `BACKEND_BASE_URL` | `http://localhost:8000` | Where the backend is. |
| `RENDERER_INTERNAL_TOKEN` | dev value | Must match the backend's. |
| `WORKER_POLL_INTERVAL_MS` | `1000` | How often an idle worker checks for new movies. |
| `RENDER_CONCURRENCY` | number of CPU threads | Parallel Chrome tabs per render. |
| `RENDER_X264_PRESET` / `RENDER_CRF` | `veryfast` / `20` | Encoder speed and quality. |
| `RENDER_GL` | `angle` on Windows, Chrome default elsewhere | Chrome's graphics mode. |
| `RENDER_TIMEOUT_MS` / `RENDER_MS_PER_FRAME` | `300000` / `900` | Time allowed per render (the larger of the two applies). |
| `WORKER_ID` | host name + process id | Name shown on claimed jobs. |

### Website: `apps/web/.env.local`

| Name | Default | What it is |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:8000` | Where the browser reaches the backend. It is baked in at build time, so rebuild after changing it. |

---

## Using Supabase for the database

The backend works with any Postgres, including Supabase. The driver (`psycopg2`) is already installed.

1. In Supabase, open your project and click **Connect**, then **Direct**, then pick the **Session pooler** method.
   Don't use "Direct connection": on the free plan it only works over IPv6, which Render and many home networks can't reach.
2. Put the address in `services/backend/.env` on one line:
   ```
   DATABASE_URL=postgresql://postgres.<project-id>:<password>@aws-1-<region>.pooler.supabase.com:5432/postgres
   ```
   - Use a database password with **letters and numbers only**. Symbols like `@ # / :` break the address.
   - There must be exactly **one** `@`, between the password and the host.
3. Create the tables:
   ```powershell
   cd services/backend
   .\.venv\Scripts\python.exe -m alembic upgrade head
   ```
   It should end with `Running upgrade 0002 -> 0003`. The tables then appear in Supabase's **Table Editor**.
4. Restart the backend. It reads `.env` only when it starts.

Only the **database** moves to Supabase. Uploaded photos and movies still live in `LOCAL_STORAGE_DIR` on the backend's disk.

---

## Music and soundtracks

- **Spotify ("song of your year").** Search uses Spotify's metadata only. **Spotify's terms forbid putting its audio into a video**, so the downloaded MP4 has no Spotify audio. The movie shows the song, and the web pages play it beside the video with Spotify's own embed.
- **Your own audio.** A visitor can upload an audio file they have the rights to (up to 200 MB), such as a recitation or their own music, and choose where it starts. That audio **is mixed into the MP4**, with a fade in and out, so it travels with the downloaded and shared video.

Don't add code that downloads, records or rips audio from Spotify or similar services.

---

## Everyday commands

**Website** (`apps/web`)

| Command | Does |
|---|---|
| `npm run dev` | Development server on port 3000 |
| `npm run build` / `npm start` | Production build / serve it |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check |
| `npm test` / `npm run test:e2e` | Vitest / Playwright (no test files yet) |

**Render worker** (`services/renderer`)

| Command | Does |
|---|---|
| `npm run worker` | Run the worker, restarting on code changes |
| `npm run worker:once` | Render one queued job, then exit |
| `npm run remotion:studio` | Open Remotion Studio to work on the movie visually |
| `npm run typecheck` | TypeScript check |

**Backend** (`services/backend`; on Windows `python` below means `.\.venv\Scripts\python.exe`, on macOS/Linux `.venv/bin/python`)

| Command | Does |
|---|---|
| `python -m uvicorn app.main:app --reload --port 8000` | Run the API |
| `python -m alembic upgrade head` | Apply all table set-up steps (safe to repeat) |
| `python -m alembic revision --autogenerate -m "add x"` | Create a new step after changing `app/models` (check the generated file before using it) |
| `python -m alembic current` | Show which step the database is on |

---

## Deploying

No Docker is needed on your computer; the hosting services build everything from GitHub. Here is one setup that works with the code as it is today:

| Part | Where | Notes |
|---|---|---|
| Website | **Vercel** | Free to start |
| Backend | **Render**, as a Web Service | Paid plan with a Persistent Disk |
| Render worker | **Render**, as a Background Worker (Docker) | Needs strong CPU; this is the main cost |
| Database | **Supabase** | Postgres |
| Domain | any registrar | Required, see below |

### Before you start

- **Put the code on GitHub**, in a private repository. Check `git status` first: no `.env` files, `dev.db` or `.data/` should be listed.
- **Buy a domain** and use one address family for everything, e.g. `yearwrapped.app` for the website and `api.yearwrapped.app` for the backend. The guest cookie is `SameSite=Lax`, so the browser only sends it when the website and backend share a registrable domain. With `*.vercel.app` + `*.onrender.com`, sessions break.
- **Build the website once on your own computer** (`cd apps/web && npm run build`). It imports the movie from `services/renderer`, so make sure the production build passes before deploying.

### Backend on Render (Web Service)

| Setting | Value |
|---|---|
| Root directory | `services/backend` |
| Runtime | Python. Add the environment variable `PYTHON_VERSION=3.12.8` |
| Region | Nearest to your Supabase region (Frankfurt for EU West) |
| Build command | `pip install -r requirements.txt` |
| Start command | `python -m alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Persistent Disk | Mount path `/var/data` |
| Environment | `APP_ENV=production`, `DATABASE_URL`, `SESSION_SECRET` (random), `RENDERER_INTERNAL_TOKEN` (random), `CORS_ALLOW_ORIGINS=https://yearwrapped.app`, `LOCAL_STORAGE_DIR=/var/data/storage`, plus your AI and Spotify keys |

Then add the custom domain `api.yearwrapped.app` in Render.

### Render worker on Render (Background Worker)

| Setting | Value |
|---|---|
| Root directory | `services/renderer` |
| Runtime | Docker (uses `services/renderer/Dockerfile`; Render builds it, not you) |
| Environment | `BACKEND_BASE_URL=https://api.yearwrapped.app`, `RENDERER_INTERNAL_TOKEN` (the same value as the backend) |
| Size | 4 CPUs recommended. A 60-photo, 30-second movie takes about 75 s on 4 threads; fewer CPUs is proportionally slower. |

The worker only talks to the backend over HTTPS, so it can also run on any cheaper Linux server instead.

### Website on Vercel

| Setting | Value |
|---|---|
| Root directory | `apps/web` (keep "Include files outside the root directory" on; the movie lives in `services/renderer`) |
| Environment | `NEXT_PUBLIC_API_BASE_URL=https://api.yearwrapped.app` |
| Domain | `yearwrapped.app` |

### After deploying

- **Make one movie end to end:** upload, preview, wait for the MP4, download, and open the share link.
- **Back up regularly:** the database, through Supabase's backups, and the disk at `/var/data`.
- **Licensing:** Remotion needs a paid company licence for companies above a small size; check remotion.dev/license before launch.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `Python-dotenv could not parse statement starting at line N` | Line N of `.env` is malformed and its setting is ignored. Use `NAME=value`: no spaces around `=`, all on one line, quotes matched. |
| `could not translate host name …` when connecting to Supabase | The `DATABASE_URL` is wrong: a placeholder left in, or an extra `@`. See [Using Supabase](#using-supabase-for-the-database). |
| `The module '.venv' could not be loaded` | You're not in `services/backend`. `cd` there first, and run `.\.venv\Scripts\python.exe …`. |
| Backend keeps serving old code after an edit (Windows) | uvicorn's `--reload` sometimes stalls after "Reloading". Stop it and start it again. |
| Movie never starts rendering | Is the worker running? Does its `RENDERER_INTERNAL_TOKEN` match the backend's? Does `BACKEND_BASE_URL` point at the backend? |
| Sessions reset on every page in production | The website and backend aren't on the same domain, or `APP_ENV=production` is set while serving over plain HTTP. |
| Song search says it isn't connected | Set `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` and restart the backend. |
| Storyboards look generic | No AI key is set, so the mock Story Director is in use; or the Gemini free-tier quota ran out for the day. |

---

## Status and known gaps

See **[TASKS.md](TASKS.md)** for the full build log and what has been verified. The main open items:

- **No automated tests yet.** `pytest`, Vitest and Playwright are installed, but there are no test files.
- **S3 / Supabase Storage is half-built.** Thumbnails and render output still assume local files, and `boto3` isn't in `requirements.txt`. Until that's finished, the backend needs a persistent disk.
- **Expired sessions aren't purged automatically.** The cleanup task exists but nothing schedules it.
- **Real AI media analysis isn't implemented.** Image understanding by Gemini/OpenAI is still a stub; storyboards, captions and transcription work.
- **The storyboard shape is copied by hand** in three places: the JSON Schema, Pydantic and the renderer types. Change all three together.

---

## Brand assets

In `apps/web/public/brand/`:

| File | Use |
|---|---|
| `yearwrapped-logo.svg` | Full logo for light backgrounds |
| `yearwrapped-logo-dark.svg` | Full logo for dark or green backgrounds |
| `yearwrapped-icon.svg` | App icon (green rounded tile) |
| `yearwrapped-mark.svg` / `yearwrapped-mark-dark.svg` | The mark alone, for light / dark backgrounds |

The site's icons are `apps/web/app/favicon.ico`, `app/icon.svg` and `app/apple-icon.tsx`. In the UI, use the `BrandMark` component (`components/shared/BrandMark.tsx`).

Brand colours: green `#1e4338`, cream `#faf8f3`, gold `#e8bb76`, terracotta `#c4704f` / `#b55d3c`. Typeface: Manrope.

---

<p align="center">Created by Mujeeb Ishola</p>
