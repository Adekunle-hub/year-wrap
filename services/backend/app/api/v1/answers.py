import uuid

from fastapi import APIRouter, BackgroundTasks, Depends
from sqlalchemy.orm import Session as DbSession

from app.api.deps import get_session_or_404, owner_id_dependency
from app.ai.transcribe import needs_polish, start_polish
from app.core.db import get_db
from app.models.answer import Answer
from app.schemas.answer import AnswerCreate, AnswerOut

router = APIRouter()


@router.post("", response_model=AnswerOut)
def upsert_answer(
    body: AnswerCreate,
    background_tasks: BackgroundTasks,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    get_session_or_404(db, body.session_id, owner_id)

    existing = (
        db.query(Answer)
        .filter(Answer.session_id == body.session_id, Answer.question_id == body.question_id)
        .one_or_none()
    )
    if existing:
        existing.answer_type = body.answer_type
        existing.answer_value = body.answer_value
        db.commit()
        db.refresh(existing)
        if needs_polish(existing):
            background_tasks.add_task(start_polish, existing.id)
        return existing

    answer = Answer(
        session_id=body.session_id,
        question_id=body.question_id,
        answer_type=body.answer_type,
        answer_value=body.answer_value,
    )
    db.add(answer)
    db.commit()
    db.refresh(answer)
    if needs_polish(answer):
        background_tasks.add_task(start_polish, answer.id)
    return answer


@router.get("/{session_id}", response_model=list[AnswerOut])
def list_answers(
    session_id: uuid.UUID,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    get_session_or_404(db, session_id, owner_id)
    return db.query(Answer).filter(Answer.session_id == session_id).all()
