import uuid
from datetime import datetime

from pydantic import BaseModel


class ShareCreate(BaseModel):
    session_id: uuid.UUID
    render_job_id: uuid.UUID


class ShareOut(BaseModel):
    id: uuid.UUID
    public_token: str
    share_url_path: str
    created_at: datetime

    model_config = {"from_attributes": True}


class PublicMovieOut(BaseModel):
    first_name: str | None
    theme: str | None
    created_at: datetime
    download_url: str | None
    soundtrack: dict | None = None
