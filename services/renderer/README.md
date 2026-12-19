---
title: YearWrapped Render Worker
sdk: docker
app_port: 7860
pinned: false
short_description: Renders YearWrapped movies for the YearWrapped backend.
---

# YearWrapped render worker

Turns a storyboard and a person's photos into their YearWrapped movie (MP4).

It asks the YearWrapped backend for queued movies, renders each one with
Remotion (`remotion/`, headless Chrome), and sends the finished file back.
It only makes outgoing requests, so it can run anywhere Docker runs.

- **Run locally:** `npm install`, then `npm run worker` (needs the backend on
  `http://localhost:8000`).
- **Hosting the worker** (only with `MOVIE_RENDERER=worker`; by default visitors' browsers make the movies, see `DEPLOY.md` at the repo root): [DEPLOY-HUGGINGFACE.md](DEPLOY-HUGGINGFACE.md).
- **Settings:** see [.env.example](.env.example). The two that matter in
  production are `BACKEND_BASE_URL` and `RENDERER_INTERNAL_TOKEN`.

The block at the top of this file is read by Hugging Face Spaces
(`sdk: docker` builds the `Dockerfile`; `app_port` is the status page).
