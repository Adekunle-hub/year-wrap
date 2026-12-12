from fastapi import APIRouter

from . import sessions, media, answers, statistics, storyboards, renders, shares, consents, music, wall

router = APIRouter()
router.include_router(sessions.router, prefix="/sessions", tags=["sessions"])
router.include_router(media.router, prefix="/media", tags=["media"])
router.include_router(answers.router, prefix="/answers", tags=["answers"])
router.include_router(statistics.router, prefix="/statistics", tags=["statistics"])
router.include_router(storyboards.router, prefix="/storyboards", tags=["storyboards"])
router.include_router(renders.router, prefix="/renders", tags=["renders"])
router.include_router(shares.router, tags=["shares"])
router.include_router(consents.router, prefix="/consents", tags=["consents"])
router.include_router(music.router, prefix="/music", tags=["music"])
router.include_router(wall.router, prefix="/wall", tags=["wall"])
