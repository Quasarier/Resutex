"""Pydantic v2 API contracts for async PDF rendering jobs."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator

RenderJobStatus = Literal["queued", "processing", "completed", "failed", "cancelled"]


class RenderJobCreateRequest(BaseModel):
    """Request body for creating or reusing a cached PDF render job."""

    resume_id: uuid.UUID
    expected_revision: int | None = Field(default=None, ge=1)
    resume_version_id: uuid.UUID | None = None
    force_refresh: bool = False
    idempotency_key: str | None = Field(default=None, max_length=128)

    @field_validator("idempotency_key")
    @classmethod
    def normalize_idempotency_key(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class RenderJobResponse(BaseModel):
    """Serialized render job status, metadata, and sanitized diagnostics."""

    id: uuid.UUID
    resume_id: uuid.UUID
    resume_version_id: uuid.UUID | None
    source_job_id: uuid.UUID | None
    resume_revision: int
    status: RenderJobStatus
    progress: int
    input_hash: str
    template_id: str
    template_version: str
    renderer_version: str
    font_build_version: str
    compiler: str
    cache_hit: bool
    attempts: int
    max_attempts: int
    pdf_sha256: str | None
    page_count: int | None
    size_bytes: int | None
    duration_ms: int | None
    error_code: str | None
    error_message: str | None
    diagnostics: dict[str, Any] | None
    pdf_url: str | None
    download_url: str | None
    created_at: datetime
    started_at: datetime | None
    completed_at: datetime | None
    cancelled_at: datetime | None
    updated_at: datetime


class LatestRenderResponse(BaseModel):
    """Latest and last completed render status for a specific resume."""

    latest_job: RenderJobResponse | None
    last_completed_job: RenderJobResponse | None
    current_revision: int
    is_stale: bool
