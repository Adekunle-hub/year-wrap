import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

ExperienceMode = Literal["camera_roll", "tell_my_story", "full"]
ThemeId = Literal["cinematic", "beautiful_chaos", "nostalgic", "minimal"]


class SessionCreate(BaseModel):
    target_year: int | None = None
    experience_mode: ExperienceMode = "tell_my_story"


class SessionPatch(BaseModel):
    first_name: str | None = Field(default=None, max_length=60)
    experience_mode: ExperienceMode | None = None
    selected_theme: ThemeId | None = None
    status: str | None = None


class SessionOut(BaseModel):
    id: uuid.UUID
    first_name: str | None
    target_year: int
    experience_mode: str
    selected_theme: str | None
    status: str
    created_at: datetime
    updated_at: datetime
    expires_at: datetime

    model_config = {"from_attributes": True}
