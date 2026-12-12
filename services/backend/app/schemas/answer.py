import uuid
from typing import Literal

from pydantic import BaseModel


class AnswerCreate(BaseModel):
    session_id: uuid.UUID
    question_id: str
    answer_type: Literal["text", "voice", "choice", "emoji", "skip"]
    answer_value: dict


class AnswerOut(BaseModel):
    id: uuid.UUID
    question_id: str
    answer_type: str
    answer_value: dict

    model_config = {"from_attributes": True}
