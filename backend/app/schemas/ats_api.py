"""Strict Pydantic schemas for the read-only ATS analysis and validation API."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

AtsSeverity = Literal["critical", "warning", "info"]
AtsCategory = Literal[
    "structure",
    "contact",
    "dates",
    "duplicates",
    "links",
    "content_quality",
    "job_description",
    "pdf_extraction",
]
PdfAnalysisStatus = Literal[
    "analyzed",
    "stale_pdf_analyzed",
    "not_available",
    "extraction_failed",
]


class AtsFinding(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    severity: AtsSeverity
    category: AtsCategory
    code: str
    title: str
    explanation: str
    suggestion: str
    section: str | None = None
    entry_id: str | None = None
    evidence: str | None = None


class AtsDimensionScore(BaseModel):
    model_config = ConfigDict(extra="forbid")

    score: int = Field(ge=0, le=100)
    label: str
    summary: str
    weight_when_no_jd: float
    weight_with_jd: float


class RelatedKeywordMatch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    jd_term: str
    matched_term: str
    relationship: str


class JobDescriptionComparison(BaseModel):
    model_config = ConfigDict(extra="forbid")

    jd_excerpt: str
    total_extracted_terms: int = Field(ge=0)
    exact_matches: list[str] = Field(default_factory=list)
    related_matches: list[RelatedKeywordMatch] = Field(default_factory=list)
    missing_keywords: list[str] = Field(default_factory=list)
    qualification_notes: list[str] = Field(default_factory=list)
    coverage_percent: int = Field(ge=0, le=100)
    guidance_note: str


class PdfInspectionSummary(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: PdfAnalysisStatus
    render_job_id: uuid.UUID | None = None
    rendered_revision: int | None = None
    page_count: int | None = None
    word_count: int | None = None
    char_count: int | None = None
    fonts_embedded: list[str] = Field(default_factory=list)
    non_embedded_fonts: list[str] = Field(default_factory=list)
    multi_column_risk: bool = False
    extraction_reliable: bool = False
    missing_expected_fields: list[str] = Field(default_factory=list)
    decorative_glyph_count: int = 0
    notes: list[str] = Field(default_factory=list)


class AtsMethodology(BaseModel):
    model_config = ConfigDict(extra="forbid")

    engine_version: str = "1.0.0"
    disclaimer: str
    formula: str
    limitations: list[str] = Field(default_factory=list)


class AtsAnalyzeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    expected_revision: int | None = Field(default=None, ge=1)
    job_description: str | None = Field(default=None, max_length=30000)
    render_job_id: uuid.UUID | None = None
    include_pdf: bool = True


class AtsAnalysisSummary(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: uuid.UUID
    resume_id: uuid.UUID
    resume_revision: int
    template_id: str
    render_job_id: uuid.UUID | None = None
    pdf_analyzed: bool
    pdf_status: PdfAnalysisStatus
    structural_score: int = Field(ge=0, le=100)
    content_quality_score: int = Field(ge=0, le=100)
    jd_relevance_score: int | None = Field(default=None, ge=0, le=100)
    overall_index: int = Field(ge=0, le=100)
    critical_count: int = Field(ge=0)
    warning_count: int = Field(ge=0)
    info_count: int = Field(ge=0)
    has_job_description: bool
    created_at: datetime


class AtsAnalysisResponse(AtsAnalysisSummary):
    dimensions: dict[str, AtsDimensionScore]
    findings: list[AtsFinding]
    job_description_comparison: JobDescriptionComparison | None = None
    pdf_inspection: PdfInspectionSummary
    methodology: AtsMethodology
    is_stale: bool
    current_revision: int


class LatestAtsAnalysisResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    analysis: AtsAnalysisResponse | None = None
    current_revision: int
    is_stale: bool


class AtsHistoryResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    items: list[AtsAnalysisSummary]
    total: int
