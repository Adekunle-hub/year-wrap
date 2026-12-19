import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class LocalMediaDescriptor(BaseModel):
    """One entry of the client's bulk-selection manifest (PRD section 32) — never the file itself."""

    local_id: str
    filename: str
    media_type: Literal["image", "video"]
    size_bytes: int
    captured_at_local: datetime | None = None
    timezone_offset: int | None = None
    date_source: Literal["exif_original", "filename", "file_modified", "other_uncertain", "unknown"] = "unknown"
    width: int | None = None
    height: int | None = None
    content_hash: str | None = Field(default=None, description="client-computed hash, for cheap exact-duplicate pre-filtering")


class ManifestCreate(BaseModel):
    session_id: uuid.UUID
    items: list[LocalMediaDescriptor] = Field(max_length=2000)


class ManifestOut(BaseModel):
    id: uuid.UUID
    session_id: uuid.UUID
    total_selected: int
    processing_summary: dict
    date_coverage: dict
    created_at: datetime

    model_config = {"from_attributes": True}


class UploadUrlRequest(BaseModel):
    session_id: uuid.UUID
    filename: str
    media_type: Literal["image", "video", "audio"]
    category: str | None = None
    local_id: str | None = None


class UploadUrlResponse(BaseModel):
    asset_id: uuid.UUID
    storage_path: str
    upload_url: str
    upload_method: Literal["PUT"] = "PUT"


class MediaCompleteRequest(BaseModel):
    session_id: uuid.UUID
    asset_id: uuid.UUID
    storage_path: str
    media_type: Literal["image", "video", "audio"]
    captured_at_local: datetime | None = None
    timezone_offset: int | None = None
    date_source: Literal["exif_original", "filename", "file_modified", "other_uncertain", "unknown"] = "unknown"
    width: int | None = None
    height: int | None = None
    duration: float | None = None
    category: str | None = None


class MediaAnalyzeRequest(BaseModel):
    session_id: uuid.UUID
    asset_ids: list[uuid.UUID] = Field(min_length=1, max_length=40)
    consent: bool


class MediaApprovalRequest(BaseModel):
    asset_ids: list[uuid.UUID] = Field(min_length=1, max_length=2000)
    approval_status: Literal["approved", "removed"]


class MediaFavoriteRequest(BaseModel):
    asset_ids: list[uuid.UUID] = Field(min_length=1, max_length=2000)
    is_favorite: bool


class MediaAssetOut(BaseModel):
    id: uuid.UUID
    media_type: str
    storage_path: str
    thumbnail_path: str | None
    captured_at_local: datetime | None
    date_source: str
    date_confidence: str
    quality_score: float | None
    is_favorite: bool = False
    duplicate_group_id: str | None
    processing_status: str
    approval_status: str
    category: str | None

    model_config = {"from_attributes": True}
