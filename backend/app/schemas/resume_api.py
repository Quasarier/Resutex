import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator, model_validator

from app.schemas.resume import ResumeContent, ResumeDesign, TemplateId

ResumeStatus = Literal["draft", "active", "archived"]
ResumeSortOption = Literal["updated_desc", "updated_asc", "created_desc", "title_asc"]


class ResumeCreateRequest(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    status: ResumeStatus = "draft"
    template_id: TemplateId = "classic"

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Resume title cannot be blank.")
        return cleaned


class ResumeUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    status: ResumeStatus | None = None
    content: ResumeContent | None = None
    design: ResumeDesign | None = None
    expected_revision: int | None = Field(default=None, ge=1)

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Resume title cannot be blank.")
        return cleaned

    @model_validator(mode="after")
    def require_at_least_one_field(self) -> "ResumeUpdateRequest":
        if (
            self.title is None
            and self.status is None
            and self.content is None
            and self.design is None
        ):
            raise ValueError(
                "At least one of 'title', 'status', 'content', or 'design' must be provided."
            )
        return self


class ResumeSummaryResponse(BaseModel):
    id: uuid.UUID
    title: str
    status: ResumeStatus
    schema_version: str
    template_id: str
    page_size: str
    revision: int
    created_at: datetime
    updated_at: datetime


class ResumeDetailResponse(ResumeSummaryResponse):
    content: ResumeContent
    design: ResumeDesign
    version_count: int


class DashboardOverviewStats(BaseModel):
    total_resumes: int
    draft_count: int
    active_count: int
    archived_count: int
    last_modified_at: datetime | None


class ResumeListResponse(BaseModel):
    items: list[ResumeSummaryResponse]
    total: int
    stats: DashboardOverviewStats


class ResumeVersionCreateRequest(BaseModel):
    label: str | None = Field(default=None, max_length=120)

    @field_validator("label")
    @classmethod
    def strip_label(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class ResumeVersionRestoreRequest(BaseModel):
    expected_revision: int | None = Field(default=None, ge=1)


class ResumeVersionSummaryResponse(BaseModel):
    id: uuid.UUID
    resume_id: uuid.UUID
    version_number: int
    label: str | None
    created_at: datetime


class ResumeVersionDetailResponse(ResumeVersionSummaryResponse):
    content: ResumeContent
    design: ResumeDesign


class ResumeVersionListResponse(BaseModel):
    items: list[ResumeVersionSummaryResponse]
    total: int


class ResumeExportMetadata(BaseModel):
    resume_id: uuid.UUID
    title: str
    status: ResumeStatus
    revision: int


class ResumeExportEnvelope(BaseModel):
    exportFormat: Literal["resutex.resume.export.v1"] = "resutex.resume.export.v1"  # noqa: N815
    exportedAt: datetime  # noqa: N815
    schemaVersion: Literal["1.0.0"] = "1.0.0"  # noqa: N815
    metadata: ResumeExportMetadata
    content: ResumeContent
    design: ResumeDesign


class ResumeImportRequest(BaseModel):
    """Import wrapper supporting either raw resume.v1 or resutex.resume.export.v1."""

    document: dict[str, Any]
    title: str | None = Field(default=None, max_length=160)
    expected_revision: int | None = Field(default=None, ge=1)

    @field_validator("title")
    @classmethod
    def strip_import_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None
