# Run the render worker on Hugging Face Spaces (optional, paid)

> **You probably don't need this.** By default visitors' browsers make the
> movies (`MOVIE_RENDERER=browser`, see `DEPLOY.md` at the top of the repo),
> so no render worker runs at all. This guide is only for
> `MOVIE_RENDERER=worker`. Since late 2026 Hugging Face's Docker Spaces need
> a PRO plan (about $9 a month); the steps are otherwise unchanged.

The render worker makes the movies on a server. It needs about 2 GB of
memory (it runs Chrome), which is more than Render's free plan gives, so it
runs on a Hugging Face Space instead: 2 CPUs and 16 GB of memory.

You don't need Docker on your PC. Hugging Face builds the worker on its own
servers from the `Dockerfile` in this folder.

How the pieces talk: your backend (on Render) keeps a list of movies to make.
The worker asks the backend for the next one every second, renders it, and
sends the MP4 back. The worker only sends requests out, so nothing has to be
able to reach it, except the wake-up visits in step 6.

---

## 1. Create a Hugging Face account

Sign up at https://huggingface.co/join (free). Confirm your email.

## 2. Create the Space

1. Go to https://huggingface.co/new-space
2. **Space name:** `yearwrapped-worker` (any name works).
3. **Space SDK:** choose **Docker**, then the **Blank** template.
4. **Space hardware:** **CPU basic** (the free one).
5. **Visibility:** **Private**, so nobody else can see it.
6. Click **Create Space**.

Your Space is now `yourname/yearwrapped-worker` (your username, a slash,
the Space name). You need that name in step 4.

## 3. Add the worker's settings

In the Space, open **Settings**, then **Variables and secrets**.

Add these as **New secret** (hidden values):

| Name | Value |
|---|---|
| `BACKEND_BASE_URL` | Your backend's address on Render, e.g. `https://yearwrapped-api.onrender.com` (no slash at the end) |
| `RENDERER_INTERNAL_TOKEN` | Exactly the same value as `RENDERER_INTERNAL_TOKEN` on your Render backend. Make up a long random one if you haven't (e.g. from https://1password.com/password-generator), and set it in both places. |

Add these as **New variable** (not secret):

| Name | Value | Why |
|---|---|---|
| `RENDER_MS_PER_FRAME` | `1500` | Free CPUs are slower than a PC; gives each movie more time before it counts as stuck. |
| `RENDER_DELAY_TIMEOUT_MS` | `90000` | Photos come from far away; gives them longer to load. |

## 4. Upload the worker

You need an access token so your PC can upload to the Space:

1. Go to https://huggingface.co/settings/tokens, click **Create new token**.
2. Choose **Write**, name it `upload`, create it and copy it.

Then in PowerShell:

```powershell
cd C:\Users\MUJEE\Desktop\life-wrapped-2026\services\renderer
.\deploy-huggingface.ps1 -Space yourname/yearwrapped-worker
```

The first time, a sign-in window (or prompt) appears: the username is your
Hugging Face username and the password is the token you just copied.
Windows remembers it.

If PowerShell says running scripts is disabled, run this once and try again:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

## 5. Check it's running

Open your Space page. It shows **Building** for about 5 to 10 minutes the
first time (the **Logs** button shows progress), then **Running**.

The Space page then shows the worker's status:

- **"Running and connected to the backend."** All good.
- **"Running, but it can't reach the backend: ..."** The message after the
  colon says why:
  - `403 ... Invalid internal token`: the token in step 3 doesn't match the backend's.
  - `fetch failed` or `404`: check `BACKEND_BASE_URL`.

After that, make a movie on your website: the status page counts it under
"Movies made since start".

## 6. Keep it awake

A free Space goes to sleep after about 48 hours without visitors, and a
sleeping worker makes no movies. The backend can visit it for you: on start,
every 6 hours, and whenever someone asks for a movie. A visit also wakes a
Space that's already asleep (the movie then starts 1 to 3 minutes later).

1. Find the Space's own address: on the Space page click the **⋮** menu,
   then **Embed this Space**, and copy the **Direct URL**. It looks like
   `https://yourname-yearwrapped-worker.hf.space`.
2. Create another token at https://huggingface.co/settings/tokens, this
   time with **Read** permission (it lets the backend open your private Space).
3. On Render, in your backend's **Environment**, add:

| Name | Value |
|---|---|
| `RENDERER_WAKE_URL` | The Direct URL from 1 |
| `RENDERER_WAKE_TOKEN` | The Read token from 2 |

Save; Render restarts the backend with the new settings.

---

## Updating the worker later

Whenever the movie code in `services/renderer` changes, run the same command
as in step 4 again. The Space rebuilds itself and picks up the new code.

## Good to know

- **Speed:** on the free 2 CPUs, expect roughly 4 to 8 minutes for a
  30-second movie. One movie is made at a time; others wait in line.
- **Render's free backend also sleeps** after 15 minutes without visitors.
  The worker asking for jobs every second keeps it awake while the worker
  runs.
- **Photos and movies must not live on Render's disk:** Render's free plan
  wipes it on every restart. Use Supabase Storage for them (see `DEPLOY.md`).
- On the backend, set `MOVIE_RENDERER=worker`, or the worker gets no jobs.
- Nothing secret is in this folder or the Space's files: the backend's
  address and token live only in the Space's secrets.

