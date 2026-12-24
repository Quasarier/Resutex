import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

from app.schemas.resume import ResumeContent, ResumeDesign

ResumeStatus = Literal["draft", "active", "archived"]
ResumeSortOption = Literal["updated_desc", "updated_asc", "created_desc", "title_asc"]


class ResumeCreateRequest(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    status: ResumeStatus = "draft"
    template_id: str = Field(default="classic", min_length=1, max_length=64)

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Resume title cannot be blank.")
        return cleaned

    @field_validator("template_id")
    @classmethod
    def strip_template_id(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Template ID cannot be blank.")
        return cleaned


class ResumeUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    status: ResumeStatus | None = None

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
        if self.title is None and self.status is None:
            raise ValueError("At least one of 'title' or 'status' must be provided.")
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
