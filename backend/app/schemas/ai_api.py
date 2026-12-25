"""Strict Pydantic schemas for the human-controlled AI Resume Assistant API."""

from __future__ import annotations

import uuid
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.ats_api import JobDescriptionComparison

AiTargetSection = Literal["summary", "workExperience", "internships", "projects", "skills"]
AiWritingGoal = Literal["general", "clarity", "conciseness", "action_verbs", "grammar"]
AiSuggestionField = Literal["text", "summary", "description", "highlight", "items"]

AI_DISCLAIMER = (
    "AI suggestions are generated drafts that require your verification. "
    "Never apply claims, skills, or metrics you cannot substantiate."
)


class AiUsageQuotaSnapshot(BaseModel):
    model_config = ConfigDict(extra="forbid")

    used_today: int = Field(ge=0)
    daily_quota: int = Field(ge=1)
    remaining_today: int = Field(ge=0)
    rate_limit_per_minute: int = Field(ge=1)


class AiStatusResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    enabled: bool
    configured: bool
    provider: str
    model: str
    quota: AiUsageQuotaSnapshot
    disclaimer: str = AI_DISCLAIMER


class AiWritingRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    target_section: AiTargetSection
    entry_id: str | None = Field(default=None, max_length=120)
    goal: AiWritingGoal = "general"
    user_context: str | None = Field(default=None, max_length=1000)
    expected_revision: int | None = Field(default=None, ge=1)


class AiTailorRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    job_description: str = Field(min_length=20, max_length=20000)
    expected_revision: int | None = Field(default=None, ge=1)


class AiSuggestion(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    target_section: AiTargetSection
    entry_id: str | None = None
    entry_label: str
    field: AiSuggestionField
    highlight_index: int | None = Field(default=None, ge=0)
    original_text: str
    proposed_text: str
    rationale: str
    unverified_additions: list[str] = Field(default_factory=list)
    factual_warning: str | None = None


class AiWritingResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    resume_id: uuid.UUID
    resume_revision: int
    target_section: AiTargetSection
    goal: AiWritingGoal
    model: str
    suggestions: list[AiSuggestion] = Field(default_factory=list)
    clarifying_questions: list[str] = Field(default_factory=list)
    injection_signals_detected: bool = False
    disclaimer: str = AI_DISCLAIMER
    quota: AiUsageQuotaSnapshot


class AiTailorResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    resume_id: uuid.UUID
    resume_revision: int
    model: str
    deterministic_comparison: JobDescriptionComparison
    suggestions: list[AiSuggestion] = Field(default_factory=list)
    clarifying_questions: list[str] = Field(default_factory=list)
    requirements_not_evidenced: list[str] = Field(default_factory=list)
    injection_signals_detected: bool = False
    disclaimer: str = AI_DISCLAIMER
    quota: AiUsageQuotaSnapshot


# ---------------------------------------------------------------------------
# Internal strict models for validating untrusted LLM JSON responses
# ---------------------------------------------------------------------------


class RawLlmSuggestion(BaseModel):
    model_config = ConfigDict(extra="forbid")

    target_section: AiTargetSection
    entry_id: str | None = Field(default=None, max_length=120)
    field: AiSuggestionField
    highlight_index: int | None = Field(default=None, ge=0, le=50)
    proposed_text: str = Field(min_length=1, max_length=2000)
    rationale: str = Field(min_length=1, max_length=500)


class RawLlmWritingOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    suggestions: list[RawLlmSuggestion] = Field(default_factory=list, max_length=8)
    clarifying_questions: list[str] = Field(default_factory=list, max_length=6)


class RawLlmTailorOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    suggestions: list[RawLlmSuggestion] = Field(default_factory=list, max_length=8)
    clarifying_questions: list[str] = Field(default_factory=list, max_length=6)
    requirements_not_evidenced: list[str] = Field(default_factory=list, max_length=15)
