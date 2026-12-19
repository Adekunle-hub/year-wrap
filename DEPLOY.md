# Put YearWrapped online for free

What runs where:

| Piece | Where | Cost |
|---|---|---|
| Website (`apps/web`) | Any Next.js host | Free tier |
| Backend (`services/backend`) | Render, free web service | Free |
| Database | Supabase Postgres | Free |
| Photos, voice notes, movies | Supabase Storage | Free (1 GB) |
| Making the movie file | The visitor's own browser | Free |

## How movies get made

There is no render server. When someone's movie is ready to make, the movie
page draws it frame by frame in their own browser (Remotion's web renderer,
the same movie code the preview player uses) and uploads the finished MP4 to
the backend. It works in up-to-date Chrome, Edge and Firefox, and in Safari
on iOS 26 or newer. A 30-second movie takes about 3 to 5 minutes on a
laptop; the page asks people to keep the tab open, and they can look around
the site meanwhile. Older browsers get a message saying which browsers work.

This is the backend's default (`MOVIE_RENDERER=browser`). The old render
worker (`services/renderer`) still works with `MOVIE_RENDERER=worker`, but it
needs a machine with about 2 GB of memory: see
`services/renderer/DEPLOY-HUGGINGFACE.md` (Hugging Face now charges for that).

---

## 1. Supabase: database and file storage

1. Sign up at https://supabase.com and click **New project** (free plan).
   Pick a region close to your users. Save the database password it shows
   somewhere safe.
2. **Database address:** click **Connect** at the top of the project and copy
   the **Session pooler** connection string. Put your database password in
   place of `[YOUR-PASSWORD]`. This is `DATABASE_URL` below.
3. **File storage:** open **Storage**, click **New bucket**, name it `media`,
   leave **Public bucket** OFF (private), and create it.
4. **Keys:** open **Project Settings**, then **API Keys**:
   - copy the **Project URL** (`https://xxxx.supabase.co`), and
   - under **Secret keys**, create or reveal a secret key (`sb_secret_...`)
     and copy it. Never put this key in the website or share it: it can read
     and delete every file.

Photos go from the browser straight to Supabase, not through Render, and the
website loads them through the backend's `/api/v1/media/file` links, which
send it on to Supabase.

The free plan's 1 GB holds roughly 700 photos at the size the website sends,
or about 15 people's 40-photo movies at once. Files of deleted or expired
sessions are deleted from the bucket.

Supabase pauses a free project after about a week with no activity. Restore
it from the Supabase dashboard if that happens; while people use the site it
stays active.

## 2. Render: the backend

Create a **Web Service** from this repository on the free plan:

- **Root directory:** `services/backend`
- **Build command:** `pip install -r requirements.txt`
- **Start command:** `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`

In **Environment**, add:

| Name | Value |
|---|---|
| `APP_ENV` | `production` |
| `DATABASE_URL` | The Session pooler string from Supabase step 2 |
| `STORAGE_BACKEND` | `supabase` |
| `SUPABASE_URL` | The Project URL from Supabase step 4 |
| `SUPABASE_SECRET_KEY` | The secret key from Supabase step 4 |
| `SUPABASE_BUCKET` | `media` |
| `CORS_ALLOW_ORIGINS` | Your website's address, e.g. `https://yearwrapped.vercel.app` (no slash at the end) |
| `SESSION_SECRET` | A long random value (e.g. from https://1password.com/password-generator) |

Plus your AI and Spotify keys, as in `services/backend/.env.example`.
`MOVIE_RENDERER` can stay unset (it defaults to `browser`).

Render's free plan sleeps after 15 minutes without visitors; the first visit
after that takes about a minute to wake it.

## 3. The website

Deploy `apps/web` on a Next.js host with one setting:

| Name | Value |
|---|---|
| `API_PROXY_TARGET` | Your Render backend's address, e.g. `https://yearwrapped-api.onrender.com` (no slash at the end) |

The website forwards everything under `/api/v1/` to that address, so
browsers only ever talk to the website. That matters: the backend remembers
each visitor with a cookie, and browsers don't send a site's cookies to a
different domain (`vercel.app` → `onrender.com`), so calling the backend
directly would fail for every visitor. Photos and the finished movie still go
straight to Supabase, not through the website.

The setting is read when the site is built: after changing it, redeploy.
Leave `NEXT_PUBLIC_API_BASE_URL` unset (it skips the forwarding).

Forwarded requests may take up to 2 minutes, enough for Render's free
backend to wake up from sleep.
