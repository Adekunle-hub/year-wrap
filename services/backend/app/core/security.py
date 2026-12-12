"""
Guest session identity (PRD section 34: "secure anonymous sessions", no
mandatory registration). A visitor's browser gets a signed, httpOnly cookie
carrying an opaque owner id; every session/media/answer row is scoped to
that id and every endpoint re-checks ownership before returning or mutating
a row — see app/api/deps.py `get_owner_id`.
"""

import uuid

from itsdangerous import BadSignature, URLSafeTimedSerializer

from .config import get_settings

settings = get_settings()
_serializer = URLSafeTimedSerializer(settings.session_secret, salt="lw-guest-owner")


def new_owner_id() -> str:
    return str(uuid.uuid4())


def sign_owner_id(owner_id: str) -> str:
    return _serializer.dumps(owner_id)


def verify_owner_token(token: str) -> str | None:
    try:
        return _serializer.loads(token, max_age=settings.session_max_age_seconds)
    except BadSignature:
        return None
