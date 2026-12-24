"""Canonical resume normalization shared across all six LaTeX templates."""

from __future__ import annotations

import re
from collections.abc import Sequence
from dataclasses import dataclass, field

from resutex_render.escaper import sanitize_hex_color, strip_dangerous_chars, validate_url
from resutex_render.registry import FontSpec, TemplateRegistry
from resutex_render.schemas import (
    DEFAULT_SECTION_ORDER,
    ContentDensity,
    DateFormat,
    HeadingStyle,
    LocationFormat,
    PageSize,
    ResumeContent,
    ResumeDesign,
    TemplateId,
)

MONTH_NAMES: tuple[str, ...] = (
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
)

SIDEBAR_SECTION_KEYS: frozenset[str] = frozenset({"skills", "languages", "certifications"})

SECTION_TITLES: dict[str, str] = {
    "summary": "Summary",
    "education": "Education",
    "workExperience": "Work Experience",
    "internships": "Internships",
    "projects": "Projects",
    "skills": "Technical Skills",
    "certifications": "Certifications",
    "achievements": "Achievements",
    "publications": "Publications",
    "languages": "Languages",
    "customSections": "Additional Sections",
}

_ISO_MONTH_RE = re.compile(r"^(\d{4})-(\d{2})(?:-\d{2})?$")


def format_resume_date(raw: str, fmt: DateFormat) -> str:
    """Format a YYYY-MM or YYYY-MM-DD date string matching Phase 4 frontend behavior."""
    trimmed = strip_dangerous_chars(raw).strip()
    if not trimmed:
        return ""
    match = _ISO_MONTH_RE.match(trimmed)
    if not match:
        return trimmed

    year, month_str = match.group(1), match.group(2)
    if fmt == "year_only":
        return year
    if fmt == "iso":
        return f"{year}-{month_str}"
    month_idx = int(month_str) - 1
    if 0 <= month_idx < 12:
        return f"{MONTH_NAMES[month_idx]} {year}"
    return f"{year}-{month_str}"


def format_date_range(start: str, end: str, current: bool, fmt: DateFormat) -> str:
    """Format a start/end date range with Present fallback for current roles."""
    formatted_start = format_resume_date(start, fmt)
    formatted_end = "Present" if current else format_resume_date(end, fmt)
    if formatted_start and formatted_end:
        return f"{formatted_start} \u2013 {formatted_end}"
    return formatted_start or formatted_end or ""


def normalize_section_order(
    section_order: Sequence[str],
    hidden_sections: Sequence[str],
) -> list[str]:
    """Return ordered, deduplicated, visible canonical section keys."""
    valid_keys = set(DEFAULT_SECTION_ORDER)
    hidden = {k for k in hidden_sections if k in valid_keys}
    ordered: list[str] = []
    seen: set[str] = set()

    for key in section_order:
        if key in valid_keys and key not in seen:
            seen.add(key)
            if key not in hidden:
                ordered.append(key)

    for key in DEFAULT_SECTION_ORDER:
        if key not in seen:
            seen.add(key)
            if key not in hidden:
                ordered.append(key)

    return ordered


def _clean_list(items: Sequence[str]) -> list[str]:
    cleaned: list[str] = []
    for item in items:
        val = strip_dangerous_chars(item).strip()
        if val:
            cleaned.append(val)
    return cleaned


def _density_metrics(density: ContentDensity) -> tuple[float, float, float]:
    """Return (entry_gap_pt, bullet_gap_pt, header_gap_pt) matching Phase 4."""
    if density == "compact":
        return (4.5, 1.0, 6.0)
    if density == "comfortable":
        return (9.5, 2.8, 12.0)
    return (6.5, 1.8, 9.0)


@dataclass(frozen=True, slots=True)
class ContactItem:
    label: str
    display: str
    href: str | None = None


@dataclass(frozen=True, slots=True)
class NormalizedDesign:
    template_id: TemplateId
    template_version: str
    page_size: PageSize
    paper_option: str
    font_spec: FontSpec
    font_size_pt: float
    baseline_skip_pt: float
    heading_pt: float
    name_pt: float
    heading_scale: float
    line_spacing: float
    section_gap_pt: float
    entry_gap_pt: float
    bullet_gap_pt: float
    header_gap_pt: float
    margin_top_mm: float
    margin_right_mm: float
    margin_bottom_mm: float
    margin_left_mm: float
    primary_hex: str
    accent_hex: str
    text_hex: str
    heading_style: HeadingStyle
    density: ContentDensity
    date_format: DateFormat
    location_format: LocationFormat


@dataclass(frozen=True, slots=True)
class NormalizedEducation:
    institution: str
    subtitle: str
    date_range: str
    location: str
    highlights: list[str]


@dataclass(frozen=True, slots=True)
class NormalizedRole:
    title: str
    company: str
    date_range: str
    location: str
    summary: str
    highlights: list[str]


@dataclass(frozen=True, slots=True)
class NormalizedProject:
    name: str
    role: str
    date_range: str
    link_display: str
    link_href: str | None
    technologies: list[str]
    description: str
    highlights: list[str]


@dataclass(frozen=True, slots=True)
class NormalizedSkillGroup:
    category: str
    items: list[str]


@dataclass(frozen=True, slots=True)
class NormalizedCertification:
    name: str
    issuer: str
    issue_date: str
    expiration_date: str
    credential_id: str
    href: str | None


@dataclass(frozen=True, slots=True)
class NormalizedAchievement:
    title: str
    issuer: str
    date: str
    description: str


@dataclass(frozen=True, slots=True)
class NormalizedPublication:
    title: str
    publisher: str
    release_date: str
    authors: list[str]
    summary: str
    href: str | None


@dataclass(frozen=True, slots=True)
class NormalizedLanguage:
    language: str
    proficiency: str


@dataclass(frozen=True, slots=True)
class NormalizedCustomItem:
    title: str
    subtitle: str
    date_range: str
    location: str
    href: str | None
    description: str
    highlights: list[str]


@dataclass(frozen=True, slots=True)
class NormalizedCustomSection:
    title: str
    items: list[NormalizedCustomItem]


@dataclass(frozen=True, slots=True)
class NormalizedResume:
    full_name: str
    headline: str
    contacts: list[ContactItem]
    summary_text: str
    education: list[NormalizedEducation]
    work_experience: list[NormalizedRole]
    internships: list[NormalizedRole]
    projects: list[NormalizedProject]
    skills: list[NormalizedSkillGroup]
    certifications: list[NormalizedCertification]
    achievements: list[NormalizedAchievement]
    publications: list[NormalizedPublication]
    languages: list[NormalizedLanguage]
    custom_sections: list[NormalizedCustomSection]
    visible_sections: list[str]
    sidebar_sections: list[str]
    main_sections: list[str]
    design: NormalizedDesign
    expected_text_tokens: list[str] = field(default_factory=list)

    def has_section_data(self, key: str) -> bool:
        mapping: dict[str, bool] = {
            "summary": bool(self.summary_text),
            "education": bool(self.education),
            "workExperience": bool(self.work_experience),
            "internships": bool(self.internships),
            "projects": bool(self.projects),
            "skills": bool(self.skills),
            "certifications": bool(self.certifications),
            "achievements": bool(self.achievements),
            "publications": bool(self.publications),
            "languages": bool(self.languages),
            "customSections": bool(self.custom_sections),
        }
        return mapping.get(key, False)


def _display_url(url: str) -> str:
    stripped = strip_dangerous_chars(url).strip()
    if stripped.startswith("https://"):
        return stripped[len("https://") :].rstrip("/")
    if stripped.startswith("http://"):
        return stripped[len("http://") :].rstrip("/")
    return stripped


def normalize_resume(
    content: ResumeContent,
    design: ResumeDesign,
    registry: TemplateRegistry,
) -> NormalizedResume:
    """Transform validated resume content + design into normalized render data."""
    template_spec = registry.get_template(design.templateId)
    font_spec = registry.get_font(design.fontFamily)

    entry_gap_pt, bullet_gap_pt, header_gap_pt = _density_metrics(design.density)
    baseline_skip_pt = round(design.fontSizePt * design.lineSpacing, 2)
    heading_pt = round(design.fontSizePt * design.headingScale, 2)
    name_scale = {
        "classic": 2.1,
        "academic": 1.95,
        "modern": 1.95,
        "minimal": 2.25,
        "technical": 1.9,
        "compact": 1.8,
    }.get(design.templateId, 2.0)
    name_pt = round(design.fontSizePt * name_scale, 2)

    normalized_design = NormalizedDesign(
        template_id=design.templateId,
        template_version=registry.registry_version,
        page_size=design.pageSize,
        paper_option="letterpaper" if design.pageSize == "Letter" else "a4paper",
        font_spec=font_spec,
        font_size_pt=design.fontSizePt,
        baseline_skip_pt=baseline_skip_pt,
        heading_pt=heading_pt,
        name_pt=name_pt,
        heading_scale=design.headingScale,
        line_spacing=design.lineSpacing,
        section_gap_pt=design.sectionSpacingPt,
        entry_gap_pt=entry_gap_pt,
        bullet_gap_pt=bullet_gap_pt,
        header_gap_pt=header_gap_pt,
        margin_top_mm=design.marginsMm.top,
        margin_right_mm=design.marginsMm.right,
        margin_bottom_mm=design.marginsMm.bottom,
        margin_left_mm=design.marginsMm.left,
        primary_hex=sanitize_hex_color(design.primaryColor),
        accent_hex=sanitize_hex_color(design.accentColor),
        text_hex=sanitize_hex_color(design.textColor),
        heading_style=design.headingStyle,
        density=design.density,
        date_format=design.dateFormat,
        location_format=design.locationFormat,
    )

    pi = content.personalInfo
    full_name = strip_dangerous_chars(pi.fullName).strip()
    headline = strip_dangerous_chars(pi.headline).strip()

    contacts: list[ContactItem] = []
    email = strip_dangerous_chars(pi.email).strip()
    if email:
        contacts.append(
            ContactItem(label="Email", display=email, href=validate_url(f"mailto:{email}"))
        )
    phone = strip_dangerous_chars(pi.phone).strip()
    if phone:
        contacts.append(ContactItem(label="Phone", display=phone))
    location = strip_dangerous_chars(pi.location).strip()
    if location:
        contacts.append(ContactItem(label="Location", display=location))
    for label, raw_url in (
        ("Web", pi.website),
        ("LinkedIn", pi.linkedin),
        ("GitHub", pi.github),
    ):
        cleaned_url = strip_dangerous_chars(raw_url).strip()
        if cleaned_url:
            safe_href = validate_url(cleaned_url)
            if safe_href is not None:
                contacts.append(
                    ContactItem(
                        label=label,
                        display=_display_url(safe_href),
                        href=safe_href,
                    )
                )
    for link in pi.customLinks:
        link_label = strip_dangerous_chars(link.label).strip()
        link_url = strip_dangerous_chars(link.url).strip()
        safe_href = validate_url(link_url) if link_url else None
        if link_url and safe_href is None:
            continue
        if link_label or safe_href:
            contacts.append(
                ContactItem(
                    label=link_label or "Link",
                    display=link_label or _display_url(safe_href or ""),
                    href=safe_href,
                )
            )

    summary_text = strip_dangerous_chars(content.summary.text).strip()
    fmt = design.dateFormat

    education: list[NormalizedEducation] = []
    for edu in content.education:
        deg = strip_dangerous_chars(edu.degree).strip()
        field_name = strip_dangerous_chars(edu.fieldOfStudy).strip()
        deg_part = " in ".join(p for p in (deg, field_name) if p)
        gpa = strip_dangerous_chars(edu.gpa).strip()
        gpa_part = f"GPA: {gpa}" if gpa else ""
        subtitle = " · ".join(p for p in (deg_part, gpa_part) if p)
        education.append(
            NormalizedEducation(
                institution=strip_dangerous_chars(edu.institution).strip() or "Institution",
                subtitle=subtitle,
                date_range=format_date_range(edu.startDate, edu.endDate, edu.current, fmt),
                location=strip_dangerous_chars(edu.location).strip(),
                highlights=_clean_list(edu.highlights),
            )
        )

    work_experience = [
        NormalizedRole(
            title=strip_dangerous_chars(w.position).strip() or "Position",
            company=strip_dangerous_chars(w.company).strip(),
            date_range=format_date_range(w.startDate, w.endDate, w.current, fmt),
            location=strip_dangerous_chars(w.location).strip(),
            summary=strip_dangerous_chars(w.summary).strip(),
            highlights=_clean_list(w.highlights),
        )
        for w in content.workExperience
    ]

    internships = [
        NormalizedRole(
            title=strip_dangerous_chars(i.role).strip() or "Role",
            company=strip_dangerous_chars(i.company).strip(),
            date_range=format_date_range(i.startDate, i.endDate, i.current, fmt),
            location=strip_dangerous_chars(i.location).strip(),
            summary=strip_dangerous_chars(i.summary).strip(),
            highlights=_clean_list(i.highlights),
        )
        for i in content.internships
    ]

    projects: list[NormalizedProject] = []
    for p in content.projects:
        repo_or_url = strip_dangerous_chars(p.repositoryUrl or p.url).strip()
        projects.append(
            NormalizedProject(
                name=strip_dangerous_chars(p.name).strip() or "Project",
                role=strip_dangerous_chars(p.role).strip(),
                date_range=format_date_range(p.startDate, p.endDate, False, fmt),
                link_display=_display_url(repo_or_url) if repo_or_url else "",
                link_href=validate_url(repo_or_url),
                technologies=_clean_list(p.technologies),
                description=strip_dangerous_chars(p.description).strip(),
                highlights=_clean_list(p.highlights),
            )
        )

    skills = [
        NormalizedSkillGroup(
            category=strip_dangerous_chars(g.category).strip() or "Skills",
            items=_clean_list(g.items),
        )
        for g in content.skills
        if strip_dangerous_chars(g.category).strip() or _clean_list(g.items)
    ]

    certifications = [
        NormalizedCertification(
            name=strip_dangerous_chars(c.name).strip() or "Certification",
            issuer=strip_dangerous_chars(c.issuer).strip(),
            issue_date=format_resume_date(c.issueDate, fmt),
            expiration_date=format_resume_date(c.expirationDate, fmt),
            credential_id=strip_dangerous_chars(c.credentialId).strip(),
            href=validate_url(c.url),
        )
        for c in content.certifications
    ]

    achievements = [
        NormalizedAchievement(
            title=strip_dangerous_chars(a.title).strip() or "Achievement",
            issuer=strip_dangerous_chars(a.issuer).strip(),
            date=format_resume_date(a.date, fmt),
            description=strip_dangerous_chars(a.description).strip(),
        )
        for a in content.achievements
    ]

    publications = [
        NormalizedPublication(
            title=strip_dangerous_chars(pub.title).strip() or "Publication",
            publisher=strip_dangerous_chars(pub.publisher).strip(),
            release_date=format_resume_date(pub.releaseDate, fmt),
            authors=_clean_list(pub.authors),
            summary=strip_dangerous_chars(pub.summary).strip(),
            href=validate_url(pub.url),
        )
        for pub in content.publications
    ]

    languages = [
        NormalizedLanguage(
            language=strip_dangerous_chars(lang.language).strip(),
            proficiency=strip_dangerous_chars(lang.proficiency).strip(),
        )
        for lang in content.languages
        if strip_dangerous_chars(lang.language).strip()
    ]

    custom_sections: list[NormalizedCustomSection] = []
    for cs in content.customSections:
        items = [
            NormalizedCustomItem(
                title=strip_dangerous_chars(it.title).strip() or "Item",
                subtitle=strip_dangerous_chars(it.subtitle).strip(),
                date_range=strip_dangerous_chars(it.dateRange).strip(),
                location=strip_dangerous_chars(it.location).strip(),
                href=validate_url(it.url),
                description=strip_dangerous_chars(it.description).strip(),
                highlights=_clean_list(it.highlights),
            )
            for it in cs.items
        ]
        if items or strip_dangerous_chars(cs.title).strip():
            custom_sections.append(
                NormalizedCustomSection(
                    title=strip_dangerous_chars(cs.title).strip() or "Custom Section",
                    items=items,
                )
            )

    ordered_visible = normalize_section_order(design.sectionOrder, design.hiddenSections)
    temp_resume = NormalizedResume(
        full_name=full_name,
        headline=headline,
        contacts=contacts,
        summary_text=summary_text,
        education=education,
        work_experience=work_experience,
        internships=internships,
        projects=projects,
        skills=skills,
        certifications=certifications,
        achievements=achievements,
        publications=publications,
        languages=languages,
        custom_sections=custom_sections,
        visible_sections=[],
        sidebar_sections=[],
        main_sections=[],
        design=normalized_design,
        expected_text_tokens=[],
    )

    visible_sections = [k for k in ordered_visible if temp_resume.has_section_data(k)]
    sidebar_sections = [k for k in visible_sections if k in SIDEBAR_SECTION_KEYS]
    main_sections = [k for k in visible_sections if k not in SIDEBAR_SECTION_KEYS]

    # Collect high-signal expected tokens to validate PDF text extraction accuracy.
    expected_tokens: list[str] = []
    if full_name:
        expected_tokens.append(full_name)
    if email:
        expected_tokens.append(email)
    if "workExperience" in visible_sections and work_experience:
        if work_experience[0].company:
            expected_tokens.append(work_experience[0].company)
        else:
            expected_tokens.append(work_experience[0].title)
    if "education" in visible_sections and education:
        expected_tokens.append(education[0].institution)
    if "projects" in visible_sections and projects:
        expected_tokens.append(projects[0].name)

    _ = template_spec  # Confirmed present in registry.

    return NormalizedResume(
        full_name=full_name,
        headline=headline,
        contacts=contacts,
        summary_text=summary_text,
        education=education,
        work_experience=work_experience,
        internships=internships,
        projects=projects,
        skills=skills,
        certifications=certifications,
        achievements=achievements,
        publications=publications,
        languages=languages,
        custom_sections=custom_sections,
        visible_sections=visible_sections,
        sidebar_sections=sidebar_sections,
        main_sections=main_sections,
        design=normalized_design,
        expected_text_tokens=expected_tokens,
    )
