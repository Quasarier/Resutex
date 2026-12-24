"""Unit tests for canonical resume normalization."""

from __future__ import annotations

import json
from pathlib import Path

from resutex_render.normalizer import (
    format_date_range,
    format_resume_date,
    normalize_resume,
    normalize_section_order,
)
from resutex_render.registry import TemplateRegistry
from resutex_render.schemas import ResumeDocumentV1

REPO_ROOT = Path(__file__).resolve().parents[2]
VALID_COMPLETE = REPO_ROOT / "shared" / "fixtures" / "valid_complete.json"
VALID_MINIMAL = REPO_ROOT / "shared" / "fixtures" / "valid_minimal.json"


def test_date_formatting_modes() -> None:
    assert format_resume_date("2024-03", "month_year") == "Mar 2024"
    assert format_resume_date("2024-03-15", "month_year") == "Mar 2024"
    assert format_resume_date("2024-03", "iso") == "2024-03"
    assert format_resume_date("2024-03", "year_only") == "2024"
    assert format_resume_date("Spring 2022", "month_year") == "Spring 2022"
    assert format_resume_date("", "iso") == ""

    assert format_date_range("2021-01", "", True, "month_year") == "Jan 2021 \u2013 Present"
    assert format_date_range("2018-09", "2020-07", False, "year_only") == "2018 \u2013 2020"


def test_normalize_section_order_filters_hidden_and_deduplicates() -> None:
    ordered = normalize_section_order(
        ["projects", "unknownKey", "summary", "projects"],
        ["internships", "summary"],
    )
    assert ordered[0] == "projects"
    assert "summary" not in ordered
    assert "internships" not in ordered
    assert "unknownKey" not in ordered
    assert "education" in ordered
    assert len(ordered) == len(set(ordered))


def test_normalize_resume_splits_modern_sidebar_and_hides_sections() -> None:
    registry = TemplateRegistry()
    doc = ResumeDocumentV1.model_validate(json.loads(VALID_COMPLETE.read_text(encoding="utf-8")))
    normalized = normalize_resume(doc.content, doc.design, registry)

    assert "internships" not in normalized.visible_sections
    assert set(normalized.sidebar_sections) == {"skills", "certifications", "languages"}
    assert "workExperience" in normalized.main_sections
    assert "projects" in normalized.main_sections
    assert doc.content.personalInfo.fullName in normalized.expected_text_tokens


def test_normalize_resume_prunes_empty_sections_for_minimal_draft() -> None:
    registry = TemplateRegistry()
    doc = ResumeDocumentV1.model_validate(json.loads(VALID_MINIMAL.read_text(encoding="utf-8")))
    normalized = normalize_resume(doc.content, doc.design, registry)
    assert normalized.visible_sections == []
    assert normalized.sidebar_sections == []
    assert normalized.main_sections == []
