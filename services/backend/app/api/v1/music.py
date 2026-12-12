from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.deps import owner_id_dependency
from app.music import spotify

router = APIRouter()


@router.get("/status")
def music_status():
    """Whether song search is connected (Spotify keys configured)."""
    return {"provider": "spotify", "enabled": spotify.is_configured()}


@router.get("/search")
def search_music(
    q: str = Query(min_length=1, max_length=100),
    _owner_id: str = Depends(owner_id_dependency),
):
    try:
        return {"provider": "spotify", "tracks": spotify.search_tracks(q.strip())}
    except spotify.SpotifyNotConfigured as exc:
        raise HTTPException(status_code=503, detail="spotify_not_configured") from exc
    except (spotify.SpotifyUnavailable, Exception) as exc:  # network errors, Spotify outages
        raise HTTPException(status_code=502, detail="spotify_unavailable") from exc
