import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class WallNoteCreate(BaseModel):
    first_name: str = Field(min_length=1, max_length=40)
    message: str = Field(min_length=1, max_length=280)
    session_id: uuid.UUID | None = None


class WallNoteOut(BaseModel):
    id: uuid.UUID
    first_name: str
    message: str
    created_at: datetime
    # True for notes written from this browser, so it can offer "Delete".
    mine: bool = False


class WallPage(BaseModel):
    notes: list[WallNoteOut]
    # Pass back as ?before= for the next (older) page; None when there are no more.
    next_before: datetime | None
