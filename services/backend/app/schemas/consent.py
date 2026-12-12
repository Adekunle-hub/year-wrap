import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel

ConsentType = Literal["ai_media_analysis", "voice_transcription", "public_sharing", "location_insights"]


class ConsentCreate(BaseModel):
    session_id: uuid.UUID
    consent_type: ConsentType
    consent_version: str = "1.0"


class ConsentOut(BaseModel):
    id: uuid.UUID
    consent_type: str
    consent_version: str
    granted_at: datetime
    revoked_at: datetime | None

    model_config = {"from_attributes": True}
