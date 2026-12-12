"""
Spotify Web API client for the "song of your year" picker.

Uses the client-credentials flow (app-level token, no user login), which is
enough for catalogue search. Only metadata leaves this module: Spotify's
developer terms forbid synchronising its audio with video, so the movie
shows the chosen song and the web pages play it through Spotify's own
embed player beside the video.
"""

import base64
import re
import threading
import time
import unicodedata
from concurrent.futures import Future, ThreadPoolExecutor

import httpx

from app.core.config import get_settings

TOKEN_URL = "https://accounts.spotify.com/api/token"
SEARCH_URL = "https://api.spotify.com/v1/search"


class SpotifyNotConfigured(RuntimeError):
    pass


class SpotifyUnavailable(RuntimeError):
    pass


_token_lock = threading.Lock()
_token: dict[str, float | str] = {"value": "", "expires_at": 0.0}


def is_configured() -> bool:
    settings = get_settings()
    return bool(settings.spotify_client_id and settings.spotify_client_secret)


def _access_token(client: httpx.Client) -> str:
    settings = get_settings()
    if not is_configured():
        raise SpotifyNotConfigured("SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET are not set")

    with _token_lock:
        if _token["value"] and time.time() < float(_token["expires_at"]) - 60:
            return str(_token["value"])

        basic = base64.b64encode(f"{settings.spotify_client_id}:{settings.spotify_client_secret}".encode()).decode()
        response = client.post(
            TOKEN_URL,
            data={"grant_type": "client_credentials"},
            headers={"Authorization": f"Basic {basic}"},
        )
        if response.status_code != 200:
            raise SpotifyUnavailable(f"Spotify token request failed ({response.status_code})")
        payload = response.json()
        _token["value"] = payload["access_token"]
        _token["expires_at"] = time.time() + int(payload.get("expires_in", 3600))
        return str(_token["value"])


def _track_out(item: dict) -> dict | None:
    track_id = item.get("id")
    if not track_id:
        return None
    album = item.get("album") or {}
    images = sorted(album.get("images") or [], key=lambda i: i.get("width") or 0, reverse=True)
    return {
        "provider": "spotify",
        "trackId": track_id,
        "title": item.get("name") or "",
        "artist": ", ".join(a.get("name", "") for a in item.get("artists") or [] if a.get("name")),
        "album": album.get("name"),
        "imageUrl": images[0]["url"] if images else None,
        "thumbUrl": images[-1]["url"] if images else None,
        "externalUrl": (item.get("external_urls") or {}).get("spotify") or f"https://open.spotify.com/track/{track_id}",
        "durationMs": item.get("duration_ms"),
        "explicit": bool(item.get("explicit")),
    }


# Spotify caps a search at 10 results per request (development-mode apps), so
# one request can't show "all of an artist". We ask several pages at once and
# put the songs of the artist the person typed first.
PAGE = 10
GENERAL_PAGES = 2  # 20 general results
ARTIST_PAGES = 3  # up to 30 songs per matching artist
MAX_RESULTS = 40
_cache: dict[str, tuple[float, list[dict]]] = {}
CACHE_SECONDS = 600
_pool = ThreadPoolExecutor(max_workers=8, thread_name_prefix="spotify")


def _words(text: str) -> set[str]:
    # Drop accents (Beyoncé -> beyonce) but keep every script (Arabic, Yoruba...).
    text = "".join(c for c in unicodedata.normalize("NFKD", text or "") if not unicodedata.combining(c)).lower()
    return {w for w in re.split(r"[\W_]+", text) if len(w) > 1}


def _get(client: httpx.Client, params: dict) -> dict:
    response = client.get(SEARCH_URL, params=params, headers={"Authorization": f"Bearer {_access_token(client)}"})
    if response.status_code == 401:  # token expired early: fetch a new one once
        _token["value"] = ""
        response = client.get(SEARCH_URL, params=params, headers={"Authorization": f"Bearer {_access_token(client)}"})
    if response.status_code != 200:
        raise SpotifyUnavailable(f"Spotify search failed ({response.status_code})")
    return response.json()


def _pages(client: httpx.Client, q: str, pages: int) -> list[Future]:
    return [_pool.submit(_get, client, {"q": q, "type": "track", "limit": PAGE, "offset": i * PAGE}) for i in range(pages)]


def _items(futures: list[Future]) -> list[dict]:
    items: list[dict] = []
    for future in futures:
        try:
            items += (future.result().get("tracks") or {}).get("items") or []
        except Exception:  # one page failing shouldn't lose the others
            if not items and future is futures[0]:
                raise
    return items


def search_tracks(query: str, limit: int = MAX_RESULTS) -> list[dict]:
    key = " ".join(sorted(_words(query))) or query.lower()
    cached = _cache.get(key)
    if cached and time.monotonic() - cached[0] < CACHE_SECONDS:
        return cached[1][:limit]

    wanted = _words(query)
    with httpx.Client(timeout=8.0) as client:
        _access_token(client)  # once, before the parallel requests
        # One round of parallel requests: Spotify's general match, and the
        # songs of the artist named like the query (Spotify matches the
        # artist loosely: "yasser al dosari" -> "Al Sheikh Yasser Al-dosari",
        # and also his entries under his Arabic name).
        general_f = _pages(client, query, GENERAL_PAGES)
        artist_f = _pages(client, f'artist:"{query}"', ARTIST_PAGES) if wanted else []
        general_items = _items(general_f)
        try:
            artist_items = _items(artist_f) if artist_f else []
        except Exception:
            artist_items = []

    def words_of(item: dict) -> set[str]:
        return _words(" ".join([item.get("name", ""), (item.get("album") or {}).get("name", ""), *(a.get("name", "") for a in item.get("artists") or [])]))

    def relevant(item: dict) -> bool:
        return bool(words_of(item) & wanted)

    # Did they type a song ("blinding lights", "burna boy last last")? Then
    # Spotify's best match leads. Otherwise (an artist's name) all of that
    # artist comes first.
    song_typed = any((t := _words(i.get("name", ""))) and t <= wanted for i in general_items[:3])
    if song_typed:
        ordered = general_items + [i for i in artist_items if relevant(i)]
        trusted: set[str] = set()
    else:
        ordered = artist_items + general_items
        trusted = {i.get("id") for i in artist_items}

    results: list[dict] = []
    leftovers: list[dict] = []  # unrelated hits, shown only if little else was found
    seen_ids: set[str] = set()
    seen_songs: set[tuple[str, str]] = set()
    for item in ordered:
        track = _track_out(item)
        if not track or track["trackId"] in seen_ids:
            continue
        # Arabic, Yoruba-accented etc. titles: compare the title itself when it
        # has no Latin words, or every such title would look the same.
        song = (" ".join(sorted(_words(track["title"]))) or track["title"].strip().lower(), track["artist"].lower())
        if song in seen_songs:  # same song on a single and an album
            continue
        # Drop unrelated noise ("Díselo" for "yasser al dosari") once there are real matches.
        if item.get("id") not in trusted and not relevant(item):
            leftovers.append(track)
            continue
        seen_ids.add(track["trackId"])
        seen_songs.add(song)
        results.append(track)
        if len(results) >= MAX_RESULTS:
            break

    if len(results) < 5:
        results += leftovers[: 5 - len(results)]

    if len(_cache) > 500:
        _cache.clear()
    _cache[key] = (time.monotonic(), results)
    return results[:limit]
