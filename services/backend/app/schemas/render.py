import uuid
from datetime import datetime

from pydantic import BaseModel


class RenderCreate(BaseModel):
    session_id: uuid.UUID


class RenderOut(BaseModel):
    id: uuid.UUID
    session_id: uuid.UUID
    storyboard_id: uuid.UUID
    status: str
    progress: float
    attempts: int
    error_code: str | None
    error_message: str | None
    created_at: datetime
    started_at: datetime | None
    completed_at: datetime | None

    model_config = {"from_attributes": True}


class RenderStatusOut(RenderOut):
    download_url: str | None = None


class RenderClaimOut(BaseModel):
    """What services/renderer receives when it claims a job — includes the full storyboard + media URLs."""

    render_job_id: uuid.UUID
    session_id: uuid.UUID
    storyboard: dict
    media: list[dict]
    statistics: dict
    callback_token: str
