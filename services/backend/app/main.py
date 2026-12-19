"""
FastAPI app entrypoint. `uvicorn app.main:app --reload` for local dev
(SQLite + eager Celery + mock AI + local storage, all zero-infra defaults
from app.core.config — see README.md "Running locally" and the repo-root
TASKS.md "Verified vs. Stubbed" for exactly what has and hasn't been
exercised).
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.gzip import GZipMiddleware
from starlette.types import Receive, Scope, Send

from app.api.v1 import router as v1_router
from app.core.config import get_settings

settings = get_settings()

@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Load the image/AI libraries now, not on the first person's first upload
    # (cv2 + numpy + Celery took ~0.5-1s to import there).
    import app.memory_engine.quality  # noqa: F401
    import app.tasks.render_tasks  # noqa: F401
    from app.renderer_wake import start_keepalive

    start_keepalive()  # no-op unless RENDERER_WAKE_URL is set

    yield


app = FastAPI(title="YearWrapped API", version="1.0.0", lifespan=lifespan)


class JsonGZipMiddleware(GZipMiddleware):
    """Compresses API data (media lists, storyboards, wall pages) but not
    /media/file: photos and videos are already compressed, and gzip would
    break video range requests."""

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http" and scope["path"].endswith("/media/file"):
            await self.app(scope, receive, send)
            return
        await super().__call__(scope, receive, send)


app.add_middleware(JsonGZipMiddleware, minimum_size=1024)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    max_age=7200,  # browsers reuse a preflight for 2h instead of 10 min
)

app.include_router(v1_router, prefix=settings.api_v1_prefix)


@app.get("/health")
def health():
    return {"status": "ok"}
