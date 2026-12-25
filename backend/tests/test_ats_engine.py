"""Unit tests for the deterministic ATS analysis engine (no database required)."""

from __future__ import annotations

import io
import uuid
from typing import Any

from pypdf import PdfWriter
from pypdf.generic import (
    DecodedStreamObject,
    DictionaryObject,
    NameObject,
    NumberObject,
)

from app.schemas.resume import (
    CertificationEntry,
    CustomLink,
    CustomSection,
    EducationEntry,
    InternshipEntry,
    MarginsMm,
    PersonalInfo,
    ProjectEntry,
    ResumeContent,
    ResumeDesign,
    SkillGroup,
    SummarySection,
    WorkExperienceEntry,
)
from app.services.ats import (
    METHODOLOGY,
    analyze_compiled_pdf,
    compare_job_description,
    compute_scores,
    run_content_quality_checks,
    run_structural_checks,
    sanitize_job_description,
)


def _make_design(**overrides: Any) -> ResumeDesign:
    base: dict[str, Any] = {"templateId": "classic", "marginsMm": MarginsMm()}
    base.update(overrides)
    return ResumeDesign(**base)


def _make_strong_content() -> ResumeContent:
    return ResumeContent(
        personalInfo=PersonalInfo(
            fullName="Ada Lovelace",
            headline="Senior Backend Engineer",
            email="ada@example.com",
            phone="+1 415 555 0199",
            location="San Francisco, CA",
            github="https://github.com/adalovelace",
            linkedin="https://linkedin.com/in/adalovelace",
        ),
        summary=SummarySection(
            text=(
                "Backend engineer focused on reliable distributed APIs, PostgreSQL data "
                "modeling, and automated CI/CD pipelines across high-traffic SaaS platforms."
            )
        ),
        education=[
            EducationEntry(
                id="edu-1",
                institution="Stanford University",
                degree="B.S.",
                fieldOfStudy="Computer Science",
                startDate="2016-09",
                endDate="2020-06",
            )
        ],
        workExperience=[
            WorkExperienceEntry(
                id="work-1",
                company="Acme Systems",
                position="Senior Software Engineer",
                startDate="2022-04",
                current=True,
                highlights=[
                    "Architected FastAPI microservices serving 120k daily requests at 99.95% "
                    "uptime.",
                    "Optimized PostgreSQL indexes and reduced p95 query latency by 48%.",
                    "Automated GitHub Actions CI/CD pipelines cutting release times from 40m "
                    "to 8m.",
                ],
            ),
            WorkExperienceEntry(
                id="work-2",
                company="Analytical Engines",
                position="Software Engineer",
                startDate="2020-07",
                endDate="2022-03",
                highlights=[
                    "Built React and TypeScript dashboards adopted by 150 enterprise analysts.",
                    "Deployed containerized services using Docker and Kubernetes across AWS.",
                ],
            ),
        ],
        skills=[
            SkillGroup(id="sk-1", category="Languages", items=["Python", "TypeScript", "SQL"]),
            SkillGroup(
                id="sk-2",
                category="Infrastructure",
                items=["PostgreSQL", "Docker", "Kubernetes", "Redis", "AWS"],
            ),
        ],
    )


def _make_minimal_pdf(text_lines: list[tuple[float, float, str]]) -> bytes:
    """Create a real valid PDF bytes buffer using pypdf with Helvetica text commands."""
    writer = PdfWriter()
    page = writer.add_blank_page(width=595, height=842)

    font = DictionaryObject(
        {
            NameObject("/Type"): NameObject("/Font"),
            NameObject("/Subtype"): NameObject("/Type1"),
            NameObject("/BaseFont"): NameObject("/Helvetica"),
        }
    )
    font_ref = writer._add_object(font)
    page[NameObject("/Resources")] = DictionaryObject(
        {NameObject("/Font"): DictionaryObject({NameObject("/F1"): font_ref})}
    )

    cmds: list[str] = ["BT", "/F1 10 Tf"]
    for x, y, text in text_lines:
        safe = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        cmds.append(f"1 0 0 1 {x:.1f} {y:.1f} Tm ({safe}) Tj")
    cmds.append("ET")

    stream = DecodedStreamObject()
    stream.set_data("\n".join(cmds).encode("latin-1"))
    page[NameObject("/Contents")] = writer._add_object(stream)
    page[NameObject("/MediaBox")] = page.mediabox
    assert isinstance(page.mediabox.width, (int, float, NumberObject))

    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()


def test_structural_checks_flag_missing_unsafe_dates_duplicates() -> None:
    content = ResumeContent(
        personalInfo=PersonalInfo(
            fullName="",
            email="not-an-email",
            phone="123",
            website="javascript:alert(1)",
            linkedin="linkedin.com/in/no-scheme",
            customLinks=[CustomLink(id="cl-1", label="Bad", url="https://has space.com")],
        ),
        summary=SummarySection(text=""),
        workExperience=[
            WorkExperienceEntry(
                id="w1",
                company="Older Co",
                position="Dev",
                startDate="2020-01",
                endDate="2019-01",  # start > end
                current=True,  # current + endDate
                highlights=["Built an internal data pipeline for analytics"],
            ),
            WorkExperienceEntry(
                id="w2",
                company="Newer Co",
                position="Dev",
                startDate="Jan 2023",  # mixed date format + >12m gap
                endDate="2099-01",
                highlights=["Built an internal data pipeline for analytics"],  # duplicate bullet
            ),
            WorkExperienceEntry(
                id="w3",
                company="Newer Co",
                position="Dev",
                startDate="Jan 2023",
            ),
        ],
        internships=[InternshipEntry(id="i1", company="", role="Intern")],
        projects=[ProjectEntry(id="p1", name="Demo", url="data:text/html,hi")],
        skills=[
            SkillGroup(id="s1", category="A", items=["Python"]),
            SkillGroup(id="s2", category="B", items=["python"]),
        ],
        certifications=[CertificationEntry(id="c1", name="Cert Only")],
        customSections=[CustomSection(id="cs1", title="", items=[])],
    )
    design = _make_design(hiddenSections=["workExperience"])

    findings = run_structural_checks(content, design)
    codes = {f.code for f in findings}

    assert "MISSING_NAME" in codes
    assert "INVALID_EMAIL" in codes
    assert "SUSPICIOUS_PHONE" in codes
    assert "UNSAFE_URL_SCHEME" in codes
    assert "MALFORMED_URL" in codes
    assert "MISSING_EDUCATION" in codes
    assert "HIDDEN_NON_EMPTY_SECTION" in codes
    assert "START_AFTER_END_DATE" in codes
    assert "CURRENT_WITH_END_DATE" in codes
    assert "MIXED_DATE_FORMATS" in codes
    assert "DUPLICATE_BULLET" in codes
    assert "DUPLICATE_SKILLS" in codes
    assert "DUPLICATE_WORK_ENTRY" in codes
    assert "INCOMPLETE_INTERNSHIP_ENTRY" in codes
    assert "EMPTY_WORK_DESCRIPTION" in codes
    assert "INCOMPLETE_CERTIFICATION" in codes
    assert "UNTITLED_CUSTOM_SECTION" in codes


def test_content_quality_checks_and_never_fabricates_metrics() -> None:
    content = ResumeContent(
        personalInfo=PersonalInfo(fullName="Test", email="t@example.com"),
        summary=SummarySection(text="I am a passionate software developer."),
        workExperience=[
            WorkExperienceEntry(
                id="w1",
                company="Co",
                position="Engineer",
                highlights=[
                    "Responsible for maintaining backend endpoints for our internal dashboard.",
                    "Developed features for the customer portal application.",
                    "Developed tooling for deployment automation workflows.",
                    "Developed scripts to support data migration activities.",
                    "Short text.",
                ],
            )
        ],
    )
    findings = run_content_quality_checks(content)
    codes = {f.code for f in findings}

    assert "VAGUE_ACTION_PHRASE" in codes
    assert "FIRST_PERSON_PRONOUN" in codes
    assert "LOW_QUANTIFIED_IMPACT" in codes
    assert "REPEATED_OPENING_VERB" in codes
    assert "SHORT_BULLET" in codes
    assert "SHORT_SUMMARY" in codes

    metric_finding = next(f for f in findings if f.code == "LOW_QUANTIFIED_IMPACT")
    assert "never invent" in metric_finding.suggestion.lower()


def test_job_description_comparison_exact_related_missing_and_sanitization() -> None:
    content = _make_strong_content()
    raw_jd = (
        "<script>alert(1)</script>We need 5+ years of experience with a Bachelor's degree in CS. "
        "Required: Python, Postgres, k8s, Terraform, GraphQL, and GitHub Actions."
    )
    sanitized = sanitize_job_description(raw_jd)
    assert "<script>" not in sanitized

    comparison, findings = compare_job_description(content, raw_jd)
    assert "python" in comparison.exact_matches
    assert "github actions" in comparison.exact_matches
    related_jd_terms = {r.jd_term for r in comparison.related_matches}
    assert "postgres" in related_jd_terms or "k8s" in related_jd_terms
    assert "terraform" in comparison.missing_keywords
    assert "graphql" in comparison.missing_keywords
    assert any("5+ years" in n for n in comparison.qualification_notes)
    assert "never proof" in comparison.guidance_note.lower()
    assert "keyword stuffing" in comparison.guidance_note.lower()
    assert any(f.code == "JD_REVIEWABLE_GAPS" for f in findings)


def test_pdf_analyzer_corrupt_single_col_and_two_col() -> None:
    content = _make_strong_content()
    design = _make_design()
    job_id = uuid.uuid4()

    # Corrupt PDF handled safely
    bad_summary, bad_findings, bad_text = analyze_compiled_pdf(
        b"not a real pdf",
        content,
        design,
        render_job_id=job_id,
        rendered_revision=2,
        current_revision=2,
    )
    assert bad_summary.status == "extraction_failed"
    assert bad_text is None
    assert any(f.code == "PDF_EXTRACTION_FAILED" for f in bad_findings)

    # Valid single-column PDF with right-aligned dates should NOT trigger multi-column risk
    single_lines: list[tuple[float, float, str]] = [
        (50, 780, "Ada Lovelace"),
        (50, 764, "ada@example.com | San Francisco, CA"),
        (50, 730, "Work Experience"),
        (50, 710, "Acme Systems - Senior Software Engineer"),
        (465, 710, "Apr 2022 - Present"),
        (50, 694, "Architected FastAPI microservices serving 120k daily requests cleanly."),
        (50, 678, "Optimized PostgreSQL indexes and reduced p95 query latency significantly."),
        (50, 650, "Stanford University"),
        (470, 650, "2016 - 2020"),
    ]
    single_pdf = _make_minimal_pdf(single_lines)
    ok_summary, ok_findings, ok_text = analyze_compiled_pdf(
        single_pdf,
        content,
        design,
        render_job_id=job_id,
        rendered_revision=2,
        current_revision=2,
    )
    assert ok_summary.status == "analyzed"
    assert ok_summary.page_count == 1
    assert ok_summary.multi_column_risk is False
    assert ok_summary.extraction_reliable is True
    assert ok_summary.missing_expected_fields == []
    assert ok_text is not None and "Ada Lovelace" in ok_text
    assert any(f.code == "PDF_NON_EMBEDDED_FONTS" for f in ok_findings)

    # Genuine 2-column prose PDF SHOULD trigger multi-column risk
    two_col_lines: list[tuple[float, float, str]] = []
    for idx in range(10):
        y = 680 - idx * 18
        two_col_lines.append((45, y, f"Sidebar skill group item {idx} python docker"))
        two_col_lines.append((255, y, f"Main column engineering impact bullet {idx} at scale"))
    two_col_pdf = _make_minimal_pdf(two_col_lines)
    two_summary, two_findings, _ = analyze_compiled_pdf(
        two_col_pdf,
        content,
        design,
        render_job_id=job_id,
        rendered_revision=1,
        current_revision=2,
    )
    assert two_summary.status == "stale_pdf_analyzed"
    assert two_summary.multi_column_risk is True
    assert any(f.code == "PDF_MULTI_COLUMN_RISK" for f in two_findings)


def test_scoring_dimensions_and_methodology() -> None:
    content = _make_strong_content()
    design = _make_design()
    findings = run_structural_checks(content, design) + run_content_quality_checks(content)

    s_no, c_no, j_no, o_no, dims_no = compute_scores(findings, None)
    assert j_no is None
    assert "jd_relevance" not in dims_no
    assert o_no == round(0.60 * s_no + 0.40 * c_no)

    jd_cmp, jd_findings = compare_job_description(content, "Python PostgreSQL Docker Kubernetes")
    s_w, c_w, j_w, o_w, dims_w = compute_scores(findings + jd_findings, jd_cmp)
    assert j_w == 100
    assert "jd_relevance" in dims_w
    assert o_w == round(0.45 * s_w + 0.30 * c_w + 0.25 * j_w)
    assert "NOT a proprietary ATS vendor score" in METHODOLOGY.disclaimer
