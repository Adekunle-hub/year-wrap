import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session as DbSession

from app.api.deps import get_session_or_404, owner_id_dependency
from app.core.db import get_db
from app.models.consent import ConsentRecord
from app.schemas.consent import ConsentCreate, ConsentOut

router = APIRouter()


@router.post("", response_model=ConsentOut)
def grant_consent(
    body: ConsentCreate,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    get_session_or_404(db, body.session_id, owner_id)
    record = ConsentRecord(
        session_id=body.session_id,
        consent_type=body.consent_type,
        consent_version=body.consent_version,
        granted_at=datetime.now(timezone.utc),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.delete("/{consent_id}")
def revoke_consent(
    consent_id: uuid.UUID,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    record = db.get(ConsentRecord, consent_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Consent record not found")
    get_session_or_404(db, record.session_id, owner_id)
    record.revoked_at = datetime.now(timezone.utc)
    db.commit()
    return {"revoked": True}


@router.get("/{session_id}", response_model=list[ConsentOut])
def list_consents(
    session_id: uuid.UUID,
    db: DbSession = Depends(get_db),
    owner_id: str = Depends(owner_id_dependency),
):
    get_session_or_404(db, session_id, owner_id)
    return db.query(ConsentRecord).filter(ConsentRecord.session_id == session_id).all()
