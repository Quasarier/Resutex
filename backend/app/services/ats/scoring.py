"""Transparent deterministic scoring and methodology notes."""

from __future__ import annotations

from app.schemas.ats_api import (
    AtsDimensionScore,
    AtsFinding,
    AtsMethodology,
    JobDescriptionComparison,
)

ENGINE_VERSION = "1.0.0"

_STRUCTURAL_CATEGORIES = frozenset(
    {"structure", "contact", "dates", "duplicates", "links", "pdf_extraction"}
)
_SEVERITY_PENALTY: dict[str, int] = {
    "critical": 18,
    "warning": 7,
    "info": 2,
}
_CATEGORY_CAP: dict[str, int] = {
    "structure": 45,
    "contact": 45,
    "dates": 30,
    "duplicates": 20,
    "links": 25,
    "pdf_extraction": 35,
    "content_quality": 60,
}

METHODOLOGY = AtsMethodology(
    engine_version=ENGINE_VERSION,
    disclaimer=(
        "This is a deterministic resume validation and readiness check — NOT a proprietary "
        "ATS vendor score or a hiring probability. Real applicant tracking systems vary widely."
    ),
    formula=(
        "Without job description: overall_index = round(0.60 * structural + 0.40 * "
        "content_quality). With job description: overall_index = round(0.45 * structural + "
        "0.30 * content_quality + 0.25 * jd_relevance). Dimension deductions: critical -18, "
        "warning -7, info -2 (capped per category)."
    ),
    limitations=[
        "Does not emulate Workday, Greenhouse, Lever, Taleo, or any proprietary vendor parser.",
        "Keyword matching is deterministic and cannot infer unlisted proficiency or context.",
        "Multi-column detection uses geometric word-cluster heuristics and may flag stylistic "
        "side-by-side layouts that modern parsers still handle.",
        "Metrics detection looks for numbers/units only and cannot judge business impact.",
    ],
)


def _compute_deduction_score(
    findings: list[AtsFinding],
    categories: frozenset[str],
) -> int:
    by_cat: dict[str, int] = {}
    for finding in findings:
        if finding.category not in categories:
            continue
        penalty = _SEVERITY_PENALTY.get(finding.severity, 0)
        cat_total = by_cat.get(finding.category, 0) + penalty
        cap = _CATEGORY_CAP.get(finding.category, 40)
        by_cat[finding.category] = min(cap, cat_total)
    total_penalty = sum(by_cat.values())
    return max(0, min(100, 100 - total_penalty))


def compute_scores(
    findings: list[AtsFinding],
    jd_comparison: JobDescriptionComparison | None,
) -> tuple[int, int, int | None, int, dict[str, AtsDimensionScore]]:
    """Return (structural, content_quality, jd_relevance, overall_index, dimensions)."""
    structural = _compute_deduction_score(findings, _STRUCTURAL_CATEGORIES)
    content_quality = _compute_deduction_score(findings, frozenset({"content_quality"}))
    jd_relevance = jd_comparison.coverage_percent if jd_comparison is not None else None

    if jd_relevance is None:
        overall = round(0.60 * structural + 0.40 * content_quality)
    else:
        overall = round(0.45 * structural + 0.30 * content_quality + 0.25 * jd_relevance)
    overall = max(0, min(100, overall))

    dimensions: dict[str, AtsDimensionScore] = {
        "structural": AtsDimensionScore(
            score=structural,
            label="Structure & Formatting",
            summary="Contact details, sections, dates, links, duplicates, and PDF extraction.",
            weight_when_no_jd=0.60,
            weight_with_jd=0.45,
        ),
        "content_quality": AtsDimensionScore(
            score=content_quality,
            label="Content Quality",
            summary="Action verbs, specificity, measurable outcomes, length, and readability.",
            weight_when_no_jd=0.40,
            weight_with_jd=0.30,
        ),
    }
    if jd_relevance is not None:
        dimensions["jd_relevance"] = AtsDimensionScore(
            score=jd_relevance,
            label="Job Description Alignment",
            summary=(
                "Deterministic exact and related-term coverage vs. pasted JD (reviewable gaps)."
            ),
            weight_when_no_jd=0.0,
            weight_with_jd=0.25,
        )

    return (structural, content_quality, jd_relevance, overall, dimensions)
