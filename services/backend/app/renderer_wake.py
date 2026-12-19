"""
Keeps a render worker on a sleep-when-idle host (a free Hugging Face Space)
awake, and wakes it when someone asks for a movie.

The worker pulls jobs from this backend, so it never needs to be reachable
for rendering itself; but a free Space goes to sleep after about 48 hours
without visits, and a sleeping worker stops pulling. Visiting its status page
counts as a visit and also starts a sleeping Space again (that takes a minute
or two, during which the job simply waits in the queue).

Off unless RENDERER_WAKE_URL is set. Never blocks a request: every visit runs
on a background thread and failures are only logged.
"""

import logging
import threading
import time

import httpx

from app.core.config import get_settings

log = logging.getLogger(__name__)

KEEPALIVE_INTERVAL_SEC = 6 * 60 * 60  # well inside the host's 48h idle limit
MIN_GAP_SEC = 60  # many movie requests in a burst cause one visit, not many

_lock = threading.Lock()
_last_visit = 0.0
_keepalive_started = False


def _visit(reason: str) -> None:
    settings = get_settings()
    url = settings.renderer_wake_url
    if not url:
        return
    headers = {"Authorization": f"Bearer {settings.renderer_wake_token}"} if settings.renderer_wake_token else {}
    try:
        # A sleeping Space can take a while to answer; the visit has done its
        # job (started it) even if this times out.
        res = httpx.get(url.rstrip("/") + "/health", headers=headers, timeout=90, follow_redirects=True)
        log.info("render worker visit (%s): HTTP %s", reason, res.status_code)
    except httpx.HTTPError as exc:
        log.warning("render worker visit (%s) failed: %s", reason, exc)


def wake_renderer(reason: str) -> None:
    """Visit the worker's status page in the background, at most once a minute."""
    global _last_visit
    if not get_settings().renderer_wake_url:
        return
    with _lock:
        now = time.monotonic()
        if now - _last_visit < MIN_GAP_SEC:
            return
        _last_visit = now
    threading.Thread(target=_visit, args=(reason,), daemon=True, name="renderer-wake").start()


def start_keepalive() -> None:
    """Visit now and then every few hours for as long as this process runs."""
    global _keepalive_started
    if not get_settings().renderer_wake_url:
        return
    with _lock:
        if _keepalive_started:
            return
        _keepalive_started = True

    def loop() -> None:
        while True:
            wake_renderer("keepalive")
            time.sleep(KEEPALIVE_INTERVAL_SEC)

    threading.Thread(target=loop, daemon=True, name="renderer-keepalive").start()
