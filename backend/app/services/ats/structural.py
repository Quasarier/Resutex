"""Deterministic structural validation checks for canonical resume content & design."""

from __future__ import annotations

import re
from collections import Counter
from datetime import UTC, datetime
from urllib.parse import urlparse

from app.schemas.ats_api import AtsFinding
from app.schemas.resume import ResumeContent, ResumeDesign

_EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")
_UNSAFE_SCHEMES = ("javascript:", "data:", "vbscript:", "file:")
_ISO_FULL_RE = re.compile(r"^(\d{4})-(\d{2})-(\d{2})$")
_ISO_MONTH_RE = re.compile(r"^(\d{4})-(\d{2})$")
_YEAR_RE = re.compile(r"^(\d{4})$")
_SLASH_MONTH_RE = re.compile(r"^(\d{1,2})/(\d{4})$")
_WORD_MONTH_RE = re.compile(
    r"^(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{4})$",
    re.IGNORECASE,
)
_MONTH_MAP: dict[str, int] = {
    "jan": 1,
    "feb": 2,
    "mar": 3,
    "apr": 4,
    "may": 5,
    "jun": 6,
    "jul": 7,
    "aug": 8,
    "sep": 9,
    "sept": 9,
    "oct": 10,
    "nov": 11,
    "dec": 12,
}
_CORE_SECTIONS = ("summary", "education", "workExperience", "internships", "projects", "skills")


def _parse_date(raw: str) -> tuple[tuple[int, int] | None, str | None]:
    """Return ((year, month), format_name) for a resume date string."""
    val = raw.strip()
    if not val:
        return (None, None)

    m = _ISO_FULL_RE.match(val)
    if m:
        year, month, day = int(m.group(1)), int(m.group(2)), int(m.group(3))
        if 1900 <= year <= 2100 and 1 <= month <= 12 and 1 <= day <= 31:
            return ((year, month), "iso_full")
        return (None, "invalid")

    m = _ISO_MONTH_RE.match(val)
    if m:
        year, month = int(m.group(1)), int(m.group(2))
        if 1900 <= year <= 2100 and 1 <= month <= 12:
            return ((year, month), "iso_month")
        return (None, "invalid")

    m = _YEAR_RE.match(val)
    if m:
        year = int(m.group(1))
        if 1900 <= year <= 2100:
            return ((year, 1), "year_only")
        return (None, "invalid")

    m = _SLASH_MONTH_RE.match(val)
    if m:
        month, year = int(m.group(1)), int(m.group(2))
        if 1900 <= year <= 2100 and 1 <= month <= 12:
            return ((year, month), "slash_month")
        return (None, "invalid")

    m = _WORD_MONTH_RE.match(val)
    if m:
        month = _MONTH_MAP.get(m.group(1)[:4].lower()) or _MONTH_MAP[m.group(1)[:3].lower()]
        year = int(m.group(2))
        if 1900 <= year <= 2100:
            return ((year, month), "month_year")
        return (None, "invalid")

    if val.lower() in {"present", "current", "now", "ongoing"}:
        now = datetime.now(UTC)
        return ((now.year, now.month), "keyword_present")

    return (None, "invalid")


def _months_between(start: tuple[int, int], end: tuple[int, int]) -> int:
    return (end[0] - start[0]) * 12 + (end[1] - start[1])


def _normalize_text(value: str) -> str:
    return re.sub(r"\s+", " ", value.strip().lower())


def _is_section_non_empty(content: ResumeContent, key: str) -> bool:
    if key == "summary":
        return bool(content.summary.text.strip())
    attr = getattr(content, key, None)
    return isinstance(attr, list) and len(attr) > 0


def _check_url(
    raw: str,
    *,
    label: str,
    section: str,
    entry_id: str | None,
    findings: list[AtsFinding],
    counter: int,
) -> int:
    val = raw.strip()
    if not val:
        return counter
    lower = val.lower()
    if lower.startswith(_UNSAFE_SCHEMES):
        counter += 1
        findings.append(
            AtsFinding(
                id=f"link-{counter}",
                severity="critical",
                category="links",
                code="UNSAFE_URL_SCHEME",
                title=f"Unsafe URL scheme in {label}",
                explanation=(
                    f"The link in {label} uses a disallowed scheme that is stripped by "
                    "the PDF renderer and rejected by recruiters and ATS parsers."
                ),
                suggestion="Use a standard https:// or http:// URL.",
                section=section,
                entry_id=entry_id,
                evidence=val[:120],
            )
        )
        return counter

    if any(ch.isspace() for ch in val):
        counter += 1
        findings.append(
            AtsFinding(
                id=f"link-{counter}",
                severity="warning",
                category="links",
                code="MALFORMED_URL",
                title=f"Whitespace inside URL ({label})",
                explanation=f"The URL in {label} contains spaces and may not parse as a hyperlink.",
                suggestion="Remove any spaces and verify the URL begins with https://.",
                section=section,
                entry_id=entry_id,
                evidence=val[:120],
            )
        )
        return counter

    parsed = urlparse(val)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc or "." not in parsed.netloc:
        counter += 1
        findings.append(
            AtsFinding(
                id=f"link-{counter}",
                severity="warning",
                category="links",
                code="MALFORMED_URL",
                title=f"Malformed or incomplete URL ({label})",
                explanation=(
                    f"The link in {label} does not appear to be a complete http(s) URL, "
                    "so automated systems may ignore it."
                ),
                suggestion="Include the full domain with https:// (for example, https://example.com).",
                section=section,
                entry_id=entry_id,
                evidence=val[:120],
            )
        )
    return counter


def run_structural_checks(content: ResumeContent, design: ResumeDesign) -> list[AtsFinding]:
    """Run deterministic structural, contact, date, link, and duplicate checks."""
    findings: list[AtsFinding] = []
    seq = 0

    def add(
        severity: str,
        category: str,
        code: str,
        title: str,
        explanation: str,
        suggestion: str,
        section: str | None = None,
        entry_id: str | None = None,
        evidence: str | None = None,
    ) -> None:
        nonlocal seq
        seq += 1
        findings.append(
            AtsFinding(
                id=f"struct-{seq}",
                severity=severity,
                category=category,
                code=code,
                title=title,
                explanation=explanation,
                suggestion=suggestion,
                section=section,
                entry_id=entry_id,
                evidence=evidence,
            )
        )

    # 1. Contact details
    info = content.personalInfo
    if not info.fullName.strip():
        add(
            "critical",
            "contact",
            "MISSING_NAME",
            "Missing full name",
            "Your resume has no full name in Personal Information. ATS parsers rely on the "
            "header name to identify your candidate record.",
            "Add your full name in Personal Information.",
            section="personalInfo",
        )

    email = info.email.strip()
    if not email:
        add(
            "critical",
            "contact",
            "MISSING_EMAIL",
            "Missing email address",
            "No email address was found in Personal Information, which prevents recruiters "
            "and automated systems from contacting you.",
            "Add a professional email address in Personal Information.",
            section="personalInfo",
        )
    elif not _EMAIL_RE.match(email):
        add(
            "critical",
            "contact",
            "INVALID_EMAIL",
            "Email address format looks invalid",
            "The provided email address does not match a standard format.",
            "Double-check for typos or stray whitespace in your email address.",
            section="personalInfo",
            evidence=email[:100],
        )

    phone = info.phone.strip()
    if not phone:
        add(
            "warning",
            "contact",
            "MISSING_PHONE",
            "Missing phone number",
            "Adding a phone number makes it easier for recruiters to reach you and is expected "
            "by many application tracking forms.",
            "Add a phone number with country/area code if you are comfortable sharing it.",
            section="personalInfo",
        )
    else:
        digit_count = sum(1 for ch in phone if ch.isdigit())
        if digit_count < 7 or digit_count > 15:
            add(
                "warning",
                "contact",
                "SUSPICIOUS_PHONE",
                "Phone number length looks unusual",
                "The phone number contains fewer than 7 or more than 15 digits.",
                "Verify your phone number includes the area code and no missing digits.",
                section="personalInfo",
                evidence=phone[:60],
            )

    if not info.location.strip():
        add(
            "info",
            "contact",
            "MISSING_LOCATION",
            "No location specified",
            "City/region (or 'Remote') helps recruiters filter for location eligibility.",
            "Consider adding your city and state/country in Personal Information.",
            section="personalInfo",
        )

    has_any_link = any(
        [
            info.website.strip(),
            info.linkedin.strip(),
            info.github.strip(),
            any(link.url.strip() for link in info.customLinks),
        ]
    )
    if not has_any_link:
        add(
            "info",
            "contact",
            "NO_PROFILE_LINKS",
            "No portfolio or profile links added",
            "Links to LinkedIn, GitHub, or a personal portfolio help technical recruiters "
            "verify your work quickly.",
            "Add relevant profile URLs in Personal Information if available.",
            section="personalInfo",
        )

    # 2. URL validation across all sections
    url_seq = 0
    url_seq = _check_url(
        info.website,
        label="Personal Website",
        section="personalInfo",
        entry_id=None,
        findings=findings,
        counter=url_seq,
    )
    url_seq = _check_url(
        info.linkedin,
        label="LinkedIn",
        section="personalInfo",
        entry_id=None,
        findings=findings,
        counter=url_seq,
    )
    url_seq = _check_url(
        info.github,
        label="GitHub",
        section="personalInfo",
        entry_id=None,
        findings=findings,
        counter=url_seq,
    )
    for cl in info.customLinks:
        url_seq = _check_url(
            cl.url,
            label=cl.label or "Custom Link",
            section="personalInfo",
            entry_id=cl.id,
            findings=findings,
            counter=url_seq,
        )
    for proj in content.projects:
        url_seq = _check_url(
            proj.url,
            label=f"Project '{proj.name or 'Untitled'}'",
            section="projects",
            entry_id=proj.id,
            findings=findings,
            counter=url_seq,
        )
        url_seq = _check_url(
            proj.repositoryUrl,
            label=f"Repository '{proj.name or 'Untitled'}'",
            section="projects",
            entry_id=proj.id,
            findings=findings,
            counter=url_seq,
        )
    for cert in content.certifications:
        url_seq = _check_url(
            cert.url,
            label=f"Certification '{cert.name or 'Untitled'}'",
            section="certifications",
            entry_id=cert.id,
            findings=findings,
            counter=url_seq,
        )
    for pub in content.publications:
        url_seq = _check_url(
            pub.url,
            label=f"Publication '{pub.title or 'Untitled'}'",
            section="publications",
            entry_id=pub.id,
            findings=findings,
            counter=url_seq,
        )
    for csec in content.customSections:
        for item in csec.items:
            url_seq = _check_url(
                item.url,
                label=f"{csec.title or 'Custom Section'} item",
                section="customSections",
                entry_id=item.id,
                findings=findings,
                counter=url_seq,
            )

    # 3. Required & recommended sections
    has_experience_signal = bool(content.workExperience or content.internships or content.projects)
    if not has_experience_signal:
        add(
            "critical",
            "structure",
            "NO_EXPERIENCE_SECTIONS",
            "No experience, internships, or projects listed",
            "Resumes without work experience, internships, or projects give automated "
            "and human reviewers almost no evidence of applied skills.",
            "Add at least one entry under Work Experience, Internships, or Projects.",
            section="workExperience",
        )
    if not content.education:
        add(
            "warning",
            "structure",
            "MISSING_EDUCATION",
            "Education section is empty",
            "Most ATS parsers expect an Education section with institution and degree details.",
            "Add your relevant education or training history in Education.",
            section="education",
        )
    non_empty_skills = [s for s in content.skills if any(item.strip() for item in s.items)]
    if not non_empty_skills:
        add(
            "warning",
            "structure",
            "MISSING_SKILLS",
            "Skills section is empty",
            "A dedicated Skills section helps keyword indexing and quick recruiter scanning.",
            "Group your genuine technical or domain skills in the Skills section.",
            section="skills",
        )
    if not content.summary.text.strip():
        add(
            "info",
            "structure",
            "MISSING_SUMMARY",
            "No professional summary",
            "A short 2-3 line summary clarifies your target role and strengths at the top.",
            "Consider adding a focused summary aligned with the roles you target.",
            section="summary",
        )

    hidden_set = set(design.hiddenSections)
    for key in _CORE_SECTIONS:
        if key in hidden_set and _is_section_non_empty(content, key):
            add(
                "warning",
                "structure",
                "HIDDEN_NON_EMPTY_SECTION",
                f"Section '{key}' has content but is hidden",
                "This core section contains data that will not appear in your compiled PDF "
                "because it is toggled hidden in your design settings.",
                "Unhide the section in Design/Section Navigation if it should be evaluated.",
                section=key,
            )

    for csec in content.customSections:
        if not csec.title.strip():
            add(
                "info",
                "structure",
                "UNTITLED_CUSTOM_SECTION",
                "Custom section is missing a heading",
                "Untitled custom sections can confuse readers and section classifiers.",
                "Give each custom section a clear, standard heading (e.g., Volunteering).",
                section="customSections",
                entry_id=csec.id,
            )
        elif not csec.items:
            add(
                "info",
                "structure",
                "EMPTY_CUSTOM_SECTION",
                f"Custom section '{csec.title}' has no items",
                "Empty sections add clutter without contributing information.",
                "Add items to this custom section or remove it.",
                section="customSections",
                entry_id=csec.id,
            )

    # 4. Incomplete entries & dates
    now = datetime.now(UTC)
    now_ym = (now.year, now.month)
    seen_date_formats: set[str] = set()
    all_bullets: list[tuple[str, str, str]] = []  # (normalized, section, entry_id)

    def inspect_entry_dates(
        *,
        section: str,
        entry_id: str,
        label: str,
        start_raw: str,
        end_raw: str,
        current: bool,
    ) -> tuple[tuple[int, int] | None, tuple[int, int] | None]:
        start_ym, start_fmt = _parse_date(start_raw)
        end_ym, end_fmt = _parse_date(end_raw)

        if start_fmt == "invalid":
            add(
                "warning",
                "dates",
                "INVALID_DATE_FORMAT",
                f"Unrecognized start date in {label}",
                f"Could not reliably parse start date '{start_raw}'.",
                "Use a standard format such as YYYY-MM or Mon YYYY (e.g., 2023-05 or May 2023).",
                section=section,
                entry_id=entry_id,
                evidence=start_raw[:50],
            )
        elif start_fmt and start_fmt != "keyword_present":
            seen_date_formats.add(start_fmt)

        if end_fmt == "invalid":
            add(
                "warning",
                "dates",
                "INVALID_DATE_FORMAT",
                f"Unrecognized end date in {label}",
                f"Could not reliably parse end date '{end_raw}'.",
                "Use a standard format such as YYYY-MM or Mon YYYY, or toggle 'Current'.",
                section=section,
                entry_id=entry_id,
                evidence=end_raw[:50],
            )
        elif end_fmt and end_fmt != "keyword_present":
            seen_date_formats.add(end_fmt)

        if current and end_raw.strip():
            add(
                "warning",
                "dates",
                "CURRENT_WITH_END_DATE",
                f"Entry marked current also has an end date ({label})",
                "Both 'Current' and an explicit end date are set, which can cause confusing "
                "date ranges.",
                "Clear the end date if this role is ongoing, or uncheck 'Current'.",
                section=section,
                entry_id=entry_id,
            )

        if start_ym and end_ym and start_ym > end_ym:
            add(
                "critical",
                "dates",
                "START_AFTER_END_DATE",
                f"Start date is after end date ({label})",
                f"Start date '{start_raw}' appears chronologically after '{end_raw}'.",
                "Correct the start or end date so the range runs forward in time.",
                section=section,
                entry_id=entry_id,
                evidence=f"{start_raw} → {end_raw}",
            )

        if start_ym and _months_between(now_ym, start_ym) > 1:
            add(
                "warning",
                "dates",
                "FUTURE_START_DATE",
                f"Start date is in the future ({label})",
                f"Start date '{start_raw}' is more than one month in the future.",
                "Confirm the start year is correct (or note 'Expected' where appropriate).",
                section=section,
                entry_id=entry_id,
                evidence=start_raw[:50],
            )

        effective_end = now_ym if current else end_ym
        return (start_ym, effective_end)

    work_ranges: list[tuple[tuple[int, int], tuple[int, int] | None, str]] = []
    seen_work_keys: set[tuple[str, str, str]] = set()
    for work in content.workExperience:
        label = work.position or work.company or "Work entry"
        if not work.company.strip() or not work.position.strip():
            add(
                "warning",
                "structure",
                "INCOMPLETE_WORK_ENTRY",
                f"Incomplete work experience entry ({label})",
                "Work experience entries should include both a company name and position title.",
                "Fill in both Company and Position.",
                section="workExperience",
                entry_id=work.id,
            )
        if not work.summary.strip() and not any(b.strip() for b in work.highlights):
            add(
                "warning",
                "structure",
                "EMPTY_WORK_DESCRIPTION",
                f"No description or highlights for {label}",
                "Listing a job title without responsibilities or outcomes gives reviewers "
                "no context about your contribution.",
                "Add 2-4 concise bullets describing what you built or achieved.",
                section="workExperience",
                entry_id=work.id,
            )
        dup_key = (
            _normalize_text(work.company),
            _normalize_text(work.position),
            _normalize_text(work.startDate),
        )
        if dup_key[0] and dup_key[1]:
            if dup_key in seen_work_keys:
                add(
                    "warning",
                    "duplicates",
                    "DUPLICATE_WORK_ENTRY",
                    f"Duplicate work experience entry ({label})",
                    "Another work experience entry has the same company, role, and start date.",
                    "Merge or remove the duplicate entry.",
                    section="workExperience",
                    entry_id=work.id,
                )
            seen_work_keys.add(dup_key)

        s_ym, e_ym = inspect_entry_dates(
            section="workExperience",
            entry_id=work.id,
            label=label,
            start_raw=work.startDate,
            end_raw=work.endDate,
            current=work.current,
        )
        if s_ym:
            work_ranges.append((s_ym, e_ym, work.id))

        for bullet in work.highlights:
            nb = _normalize_text(bullet)
            if len(nb) >= 12:
                all_bullets.append((nb, "workExperience", work.id))

    # Chronology and employment gaps (> 12 months)
    if len(work_ranges) >= 2:
        starts = [r[0] for r in work_ranges]
        if starts != sorted(starts, reverse=True):
            add(
                "info",
                "dates",
                "CHRONOLOGY_ORDER",
                "Work experience is not in reverse-chronological order",
                "Most recruiters and ATS timelines expect recent roles at the top.",
                "Consider sorting work experience from most recent to oldest.",
                section="workExperience",
            )
        chron = sorted(work_ranges, key=lambda r: r[0])
        for i in range(len(chron) - 1):
            prev_end = chron[i][1]
            next_start = chron[i + 1][0]
            if prev_end and _months_between(prev_end, next_start) > 12:
                gap_months = _months_between(prev_end, next_start)
                add(
                    "info",
                    "dates",
                    "EMPLOYMENT_GAP_NOTE",
                    f"Timeline gap detected ({gap_months} months)",
                    "There is a gap longer than 12 months between two work experience entries. "
                    "Gaps are completely normal (study, caregiving, sabbatical), but some "
                    "recruiters appreciate brief context if relevant.",
                    "Optionally verify the dates or note study/sabbatical periods if helpful.",
                    section="workExperience",
                    entry_id=chron[i + 1][2],
                )

    for intern in content.internships:
        label = intern.role or intern.company or "Internship entry"
        if not intern.company.strip() or not intern.role.strip():
            add(
                "warning",
                "structure",
                "INCOMPLETE_INTERNSHIP_ENTRY",
                f"Incomplete internship entry ({label})",
                "Internship entries should include both company and role.",
                "Fill in both Company and Role.",
                section="internships",
                entry_id=intern.id,
            )
        if not intern.summary.strip() and not any(b.strip() for b in intern.highlights):
            add(
                "info",
                "structure",
                "EMPTY_INTERNSHIP_DESCRIPTION",
                f"No description or highlights for {label}",
                "Adding concrete responsibilities helps demonstrate what you learned and "
                "delivered.",
                "Add 1-3 concise bullet points.",
                section="internships",
                entry_id=intern.id,
            )
        inspect_entry_dates(
            section="internships",
            entry_id=intern.id,
            label=label,
            start_raw=intern.startDate,
            end_raw=intern.endDate,
            current=intern.current,
        )
        for bullet in intern.highlights:
            nb = _normalize_text(bullet)
            if len(nb) >= 12:
                all_bullets.append((nb, "internships", intern.id))

    edu_starts: list[tuple[int, int]] = []
    seen_edu_keys: set[tuple[str, str]] = set()
    for edu in content.education:
        label = edu.institution or edu.degree or "Education entry"
        if not edu.institution.strip() or not edu.degree.strip():
            add(
                "warning",
                "structure",
                "INCOMPLETE_EDUCATION_ENTRY",
                f"Incomplete education entry ({label})",
                "Education entries should include both institution and degree.",
                "Fill in both Institution and Degree.",
                section="education",
                entry_id=edu.id,
            )
        ek = (_normalize_text(edu.institution), _normalize_text(edu.degree))
        if ek[0] and ek[1]:
            if ek in seen_edu_keys:
                add(
                    "warning",
                    "duplicates",
                    "DUPLICATE_EDUCATION_ENTRY",
                    f"Duplicate education entry ({label})",
                    "Another education entry lists the same institution and degree.",
                    "Merge or remove the duplicate entry.",
                    section="education",
                    entry_id=edu.id,
                )
            seen_edu_keys.add(ek)
        s_ym, _ = inspect_entry_dates(
            section="education",
            entry_id=edu.id,
            label=label,
            start_raw=edu.startDate,
            end_raw=edu.endDate,
            current=edu.current,
        )
        if s_ym:
            edu_starts.append(s_ym)

    if len(edu_starts) >= 2 and edu_starts != sorted(edu_starts, reverse=True):
        add(
            "info",
            "dates",
            "EDUCATION_ORDER",
            "Education is not in reverse-chronological order",
            "Listing your most recent degree first is standard convention.",
            "Consider placing your most recent education entry at the top.",
            section="education",
        )

    for proj in content.projects:
        label = proj.name or "Project"
        if not proj.name.strip():
            add(
                "warning",
                "structure",
                "INCOMPLETE_PROJECT_ENTRY",
                "Project is missing a name",
                "Each project entry should have a clear, descriptive title.",
                "Add a name for this project.",
                section="projects",
                entry_id=proj.id,
            )
        elif not proj.description.strip() and not any(b.strip() for b in proj.highlights):
            add(
                "warning",
                "structure",
                "EMPTY_PROJECT_DESCRIPTION",
                f"No description or highlights for project '{label}'",
                "Project titles without context or tech stack rarely help reviewers evaluate "
                "depth.",
                "Add a brief summary or 1-3 highlights describing the project.",
                section="projects",
                entry_id=proj.id,
            )
        inspect_entry_dates(
            section="projects",
            entry_id=proj.id,
            label=label,
            start_raw=proj.startDate,
            end_raw=proj.endDate,
            current=False,
        )
        for bullet in proj.highlights:
            nb = _normalize_text(bullet)
            if len(nb) >= 12:
                all_bullets.append((nb, "projects", proj.id))

    for group in content.skills:
        if not any(i.strip() for i in group.items):
            add(
                "info",
                "structure",
                "EMPTY_SKILL_GROUP",
                f"Skill group '{group.category or 'Untitled'}' is empty",
                "Empty skill categories clutter the editor without adding searchable skills.",
                "Add skills to this group or remove it.",
                section="skills",
                entry_id=group.id,
            )

    for cert in content.certifications:
        if not cert.name.strip() or not cert.issuer.strip():
            add(
                "info",
                "structure",
                "INCOMPLETE_CERTIFICATION",
                "Certification is missing name or issuer",
                "Including both credential name and issuing organization improves credibility.",
                "Fill in both Name and Issuer for this certification.",
                section="certifications",
                entry_id=cert.id,
            )

    if len(seen_date_formats) > 1:
        add(
            "info",
            "dates",
            "MIXED_DATE_FORMATS",
            "Inconsistent raw date formats across entries",
            "Your stored dates mix multiple input formats ("
            + ", ".join(sorted(seen_date_formats))
            + "). While the renderer formats display dates, consistent raw dates prevent "
            "parsing ambiguities.",
            "Standardize dates on YYYY-MM (e.g., 2024-03) across entries.",
            section="workExperience",
        )

    # 5. Duplicate bullets and skills
    bullet_counts = Counter(text for text, _, _ in all_bullets)
    reported_dups: set[str] = set()
    for text, section, entry_id in all_bullets:
        if bullet_counts[text] > 1 and text not in reported_dups:
            reported_dups.add(text)
            add(
                "warning",
                "duplicates",
                "DUPLICATE_BULLET",
                "Duplicate bullet text detected",
                f"The exact same bullet appears {bullet_counts[text]} times across your resume.",
                "Rewrite or remove repeated bullets so each point adds distinct value.",
                section=section,
                entry_id=entry_id,
                evidence=text[:110],
            )

    skill_counts: Counter[str] = Counter()
    for group in content.skills:
        for skill_item in group.items:
            ns = _normalize_text(skill_item)
            if ns:
                skill_counts[ns] += 1
    dup_skills = sorted(s for s, cnt in skill_counts.items() if cnt > 1)
    if dup_skills:
        add(
            "info",
            "duplicates",
            "DUPLICATE_SKILLS",
            "Repeated skills across skill groups",
            f"These skills appear more than once: {', '.join(dup_skills[:8])}.",
            "Keep each skill in the single most relevant category.",
            section="skills",
            evidence=", ".join(dup_skills[:8]),
        )

    return findings
