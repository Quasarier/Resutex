"""Strict Pydantic v2 schemas for canonical resume.v1 and rendering contracts."""

from __future__ import annotations

from enum import StrEnum
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError

DEFAULT_SECTION_ORDER: list[str] = [
    "summary",
    "education",
    "workExperience",
    "internships",
    "projects",
    "skills",
    "certifications",
    "achievements",
    "publications",
    "languages",
    "customSections",
]

TemplateId = Literal["classic", "academic", "modern", "minimal", "technical", "compact"]
FontFamilyId = Literal[
    "inter",
    "source-serif-4",
    "ibm-plex-sans",
    "jetbrains-mono",
    "liberation-serif",
    "tex-gyre-heros",
]
HeadingStyle = Literal["underline", "uppercase_rule", "left_bar", "clean", "pill"]
ContentDensity = Literal["comfortable", "balanced", "compact"]
DateFormat = Literal["month_year", "iso", "year_only"]
LocationFormat = Literal["inline", "right_aligned", "below"]
PageSize = Literal["A4", "Letter"]
CompilerName = Literal["xelatex", "tectonic"]


class StrictModel(BaseModel):
    """Base model enforcing strict parity with shared/schemas/resume.v1.schema.json."""

    model_config = ConfigDict(extra="forbid", populate_by_name=True)


class CustomLink(StrictModel):
    id: str = Field(min_length=1)
    label: str = ""
    url: str = ""


class PersonalInfo(StrictModel):
    fullName: str = ""  # noqa: N815
    headline: str = ""
    email: str = ""
    phone: str = ""
    location: str = ""
    website: str = ""
    linkedin: str = ""
    github: str = ""
    customLinks: list[CustomLink] = Field(default_factory=list)  # noqa: N815


class SummarySection(StrictModel):
    text: str = ""


class EducationEntry(StrictModel):
    id: str = Field(min_length=1)
    institution: str = ""
    degree: str = ""
    fieldOfStudy: str = ""  # noqa: N815
    location: str = ""
    startDate: str = ""  # noqa: N815
    endDate: str = ""  # noqa: N815
    current: bool = False
    gpa: str = ""
    highlights: list[str] = Field(default_factory=list)


class WorkExperienceEntry(StrictModel):
    id: str = Field(min_length=1)
    company: str = ""
    position: str = ""
    location: str = ""
    startDate: str = ""  # noqa: N815
    endDate: str = ""  # noqa: N815
    current: bool = False
    summary: str = ""
    highlights: list[str] = Field(default_factory=list)


class InternshipEntry(StrictModel):
    id: str = Field(min_length=1)
    company: str = ""
    role: str = ""
    location: str = ""
    startDate: str = ""  # noqa: N815
    endDate: str = ""  # noqa: N815
    current: bool = False
    summary: str = ""
    highlights: list[str] = Field(default_factory=list)


class ProjectEntry(StrictModel):
    id: str = Field(min_length=1)
    name: str = ""
    role: str = ""
    url: str = ""
    repositoryUrl: str = ""  # noqa: N815
    startDate: str = ""  # noqa: N815
    endDate: str = ""  # noqa: N815
    technologies: list[str] = Field(default_factory=list)
    description: str = ""
    highlights: list[str] = Field(default_factory=list)


class SkillGroup(StrictModel):
    id: str = Field(min_length=1)
    category: str = ""
    items: list[str] = Field(default_factory=list)


class CertificationEntry(StrictModel):
    id: str = Field(min_length=1)
    name: str = ""
    issuer: str = ""
    issueDate: str = ""  # noqa: N815
    expirationDate: str = ""  # noqa: N815
    credentialId: str = ""  # noqa: N815
    url: str = ""


class AchievementEntry(StrictModel):
    id: str = Field(min_length=1)
    title: str = ""
    issuer: str = ""
    date: str = ""
    description: str = ""


class PublicationEntry(StrictModel):
    id: str = Field(min_length=1)
    title: str = ""
    publisher: str = ""
    releaseDate: str = ""  # noqa: N815
    url: str = ""
    authors: list[str] = Field(default_factory=list)
    summary: str = ""


class LanguageEntry(StrictModel):
    id: str = Field(min_length=1)
    language: str = ""
    proficiency: str = ""


class CustomSectionItem(StrictModel):
    id: str = Field(min_length=1)
    title: str = ""
    subtitle: str = ""
    dateRange: str = ""  # noqa: N815
    location: str = ""
    url: str = ""
    description: str = ""
    highlights: list[str] = Field(default_factory=list)


class CustomSection(StrictModel):
    id: str = Field(min_length=1)
    title: str = ""
    items: list[CustomSectionItem] = Field(default_factory=list)


class ResumeContent(StrictModel):
    personalInfo: PersonalInfo  # noqa: N815
    summary: SummarySection
    education: list[EducationEntry] = Field(default_factory=list)
    workExperience: list[WorkExperienceEntry] = Field(default_factory=list)  # noqa: N815
    internships: list[InternshipEntry] = Field(default_factory=list)
    projects: list[ProjectEntry] = Field(default_factory=list)
    skills: list[SkillGroup] = Field(default_factory=list)
    certifications: list[CertificationEntry] = Field(default_factory=list)
    achievements: list[AchievementEntry] = Field(default_factory=list)
    publications: list[PublicationEntry] = Field(default_factory=list)
    languages: list[LanguageEntry] = Field(default_factory=list)
    customSections: list[CustomSection] = Field(default_factory=list)  # noqa: N815


class MarginsMm(StrictModel):
    top: float = Field(default=15, ge=10, le=25)
    right: float = Field(default=15, ge=10, le=25)
    bottom: float = Field(default=15, ge=10, le=25)
    left: float = Field(default=15, ge=10, le=25)


class ResumeDesign(StrictModel):
    templateId: TemplateId = "classic"  # noqa: N815
    pageSize: PageSize = "A4"  # noqa: N815
    fontFamily: FontFamilyId = "inter"  # noqa: N815
    fontSizePt: float = Field(default=10, ge=8.5, le=12)  # noqa: N815
    headingScale: float = Field(default=1.2, ge=1.0, le=1.6)  # noqa: N815
    lineSpacing: float = Field(default=1.15, ge=1.0, le=1.6)  # noqa: N815
    sectionSpacingPt: float = Field(default=12, ge=6, le=24)  # noqa: N815
    marginsMm: MarginsMm  # noqa: N815
    accentColor: str = Field(default="#1E3A8A", pattern=r"^#[0-9A-Fa-f]{6}$")  # noqa: N815
    primaryColor: str = Field(default="#0F172A", pattern=r"^#[0-9A-Fa-f]{6}$")  # noqa: N815
    textColor: str = Field(default="#1E293B", pattern=r"^#[0-9A-Fa-f]{6}$")  # noqa: N815
    headingStyle: HeadingStyle = "underline"  # noqa: N815
    density: ContentDensity = "balanced"
    dateFormat: DateFormat = "month_year"  # noqa: N815
    locationFormat: LocationFormat = "right_aligned"  # noqa: N815
    sectionOrder: list[str] = Field(  # noqa: N815
        default_factory=lambda: list(DEFAULT_SECTION_ORDER)
    )
    hiddenSections: list[str] = Field(default_factory=list)  # noqa: N815


class ResumeDocumentV1(StrictModel):
    """Canonical versioned resume document (schemaVersion 1.0.0)."""

    schemaVersion: Literal["1.0.0"]  # noqa: N815
    content: ResumeContent
    design: ResumeDesign


class RenderErrorCode(StrEnum):
    VALIDATION_ERROR = "VALIDATION_ERROR"
    TEMPLATE_NOT_FOUND = "TEMPLATE_NOT_FOUND"
    FONT_MISSING = "FONT_MISSING"
    TIMEOUT = "TIMEOUT"
    COMPILE_ERROR = "COMPILE_ERROR"
    COMPILER_UNAVAILABLE = "COMPILER_UNAVAILABLE"
    OUTPUT_MISSING = "OUTPUT_MISSING"
    PDF_INVALID = "PDF_INVALID"
    INTERNAL_ERROR = "INTERNAL_ERROR"


class RenderMetadata(BaseModel):
    """Optional correlation metadata carried through to Phase 6 async jobs."""

    model_config = ConfigDict(extra="forbid")

    resume_id: str | None = None
    resume_version_id: str | None = None
    job_id: str | None = None
    request_id: str | None = None


class RenderRequest(BaseModel):
    """Validated input contract for a single PDF render execution."""

    model_config = ConfigDict(extra="forbid")

    content: ResumeContent
    design: ResumeDesign
    template_id: TemplateId | None = None
    compiler: CompilerName = "xelatex"
    timeout_seconds: float = Field(default=20.0, ge=1.0, le=120.0)
    max_pages: int = Field(default=10, ge=1, le=25)
    min_pdf_bytes: int = Field(default=1024, ge=1)
    max_pdf_bytes: int = Field(default=10 * 1024 * 1024, ge=1024)
    strict_fonts: bool = False
    include_tex_source: bool = False
    metadata: RenderMetadata = Field(default_factory=RenderMetadata)

    def effective_design(self) -> ResumeDesign:
        if self.template_id is not None and self.template_id != self.design.templateId:
            return self.design.model_copy(update={"templateId": self.template_id})
        return self.design

    @classmethod
    def from_document_dict(
        cls,
        data: dict[str, Any],
        *,
        template_id: TemplateId | None = None,
        compiler: CompilerName = "xelatex",
        timeout_seconds: float = 20.0,
        max_pages: int = 10,
        strict_fonts: bool = False,
        include_tex_source: bool = False,
        metadata: RenderMetadata | None = None,
    ) -> RenderRequest:
        """Validate a canonical resume.v1 JSON dict and wrap it as a RenderRequest."""
        try:
            doc = ResumeDocumentV1.model_validate(data)
        except ValidationError as exc:
            raise RenderError(
                code=RenderErrorCode.VALIDATION_ERROR,
                message="Resume document failed schema validation.",
                details={"errors": exc.errors(include_url=False, include_input=False)},
            ) from exc

        return cls(
            content=doc.content,
            design=doc.design,
            template_id=template_id,
            compiler=compiler,
            timeout_seconds=timeout_seconds,
            max_pages=max_pages,
            strict_fonts=strict_fonts,
            include_tex_source=include_tex_source,
            metadata=metadata or RenderMetadata(),
        )


class RenderDiagnostics(BaseModel):
    """Sanitized diagnostics suitable for structured API and worker responses."""

    model_config = ConfigDict(extra="forbid")

    compiler: str
    compiler_version: str | None = None
    passes: int = 0
    warnings: list[str] = Field(default_factory=list)
    sanitized_log_excerpt: str | None = None
    fonts_embedded: list[str] = Field(default_factory=list)
    extracted_char_count: int = 0
    matched_expected_tokens: list[str] = Field(default_factory=list)


class RenderResult(BaseModel):
    """Validated artifact returned by RenderingEngine.render()."""

    model_config = ConfigDict(extra="forbid")

    pdf_bytes: bytes
    sha256: str
    page_count: int
    size_bytes: int
    duration_ms: int
    compiler: str
    template_id: TemplateId
    template_version: str
    page_size: PageSize
    diagnostics: RenderDiagnostics
    tex_source: str | None = None
    metadata: RenderMetadata = Field(default_factory=RenderMetadata)

    def to_summary_dict(self) -> dict[str, Any]:
        """Return JSON-serializable metadata summary without raw PDF bytes."""
        return {
            "sha256": self.sha256,
            "page_count": self.page_count,
            "size_bytes": self.size_bytes,
            "duration_ms": self.duration_ms,
            "compiler": self.compiler,
            "template_id": self.template_id,
            "template_version": self.template_version,
            "page_size": self.page_size,
            "diagnostics": self.diagnostics.model_dump(),
            "metadata": self.metadata.model_dump(),
        }


class RenderError(Exception):
    """Structured, sanitized error raised when rendering fails."""

    def __init__(
        self,
        code: RenderErrorCode,
        message: str,
        *,
        details: dict[str, Any] | None = None,
        diagnostics: RenderDiagnostics | None = None,
        duration_ms: int | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.details: dict[str, Any] = details or {}
        self.diagnostics = diagnostics
        self.duration_ms = duration_ms

    def to_dict(self) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "code": self.code.value,
            "message": self.message,
            "details": self.details,
        }
        if self.diagnostics is not None:
            payload["diagnostics"] = self.diagnostics.model_dump()
        if self.duration_ms is not None:
            payload["duration_ms"] = self.duration_ms
        return payload
