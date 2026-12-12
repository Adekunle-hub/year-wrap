import uuid

from fastapi import Cookie, Depends, HTTPException, Response
from sqlalchemy.orm import Session as DbSession

from app.core.config import get_settings
from app.core.db import get_db
from app.core.security import new_owner_id, sign_owner_id, verify_owner_token
from app.models.session import Session as SessionModel

settings = get_settings()


def get_owner_id_from_request(response: Response, session_token: str | None) -> str:
    """Resolves (or mints) the caller's guest owner id from a signed cookie, refreshing the cookie's expiry."""
    owner_id = verify_owner_token(session_token) if session_token else None
    if owner_id is None:
        owner_id = new_owner_id()
    response.set_cookie(
        settings.session_cookie_name,
        sign_owner_id(owner_id),
        httponly=True,
        samesite="lax",
        secure=settings.app_env == "production",
        max_age=settings.session_max_age_seconds,
    )
    return owner_id


async def owner_id_dependency(response: Response, request_cookie: str | None = Cookie(default=None, alias=settings.session_cookie_name)) -> str:
    return get_owner_id_from_request(response, request_cookie)


def get_session_or_404(db: DbSession, session_id: uuid.UUID, owner_id: str) -> SessionModel:
    session = db.get(SessionModel, session_id)
    if session is None or session.owner_id != owner_id:
        raise HTTPException(status_code=404, detail="Session not found")
    return session


DbDep = Depends(get_db)
OwnerDep = Depends(owner_id_dependency)
