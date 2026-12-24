from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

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


class StrictModel(BaseModel):
    """Base Pydantic model enforcing strict schema parity with shared JSON Schema."""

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
    pageSize: Literal["A4", "Letter"] = "A4"  # noqa: N815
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


def create_empty_resume_document(
    template_id: TemplateId = "classic",
    design: ResumeDesign | None = None,
) -> ResumeDocumentV1:
    """Create a canonical empty resume document conforming to schemaVersion 1.0.0."""
    return ResumeDocumentV1(
        schemaVersion="1.0.0",
        content=ResumeContent(
            personalInfo=PersonalInfo(),
            summary=SummarySection(),
        ),
        design=design.model_copy(deep=True)
        if design is not None
        else ResumeDesign(
            templateId=template_id,
            marginsMm=MarginsMm(),
        ),
    )
