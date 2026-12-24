"""Tests for Jinja2 XeLaTeX generation across all 6 templates and design options."""

from __future__ import annotations

import json
import re
from pathlib import Path

import pytest

from resutex_render.engine import RenderingEngine
from resutex_render.schemas import (
    HeadingStyle,
    LocationFormat,
    RenderRequest,
    TemplateId,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
VALID_COMPLETE = REPO_ROOT / "shared" / "fixtures" / "valid_complete.json"
MALICIOUS_FIXTURE = Path(__file__).resolve().parent / "fixtures" / "malicious_injection.json"

ALL_TEMPLATES: tuple[TemplateId, ...] = (
    "classic",
    "academic",
    "modern",
    "minimal",
    "technical",
    "compact",
)


def _complete_all_sections_dict() -> dict[str, object]:
    data = json.loads(VALID_COMPLETE.read_text(encoding="utf-8"))
    # Unhide internships so all 12 resume sections render.
    data["design"]["hiddenSections"] = []
    return data  # type: ignore[no-any-return]


@pytest.mark.parametrize("template_id", ALL_TEMPLATES)
def test_all_six_templates_generate_tex_with_all_12_sections(template_id: TemplateId) -> None:
    engine = RenderingEngine()
    data = _complete_all_sections_dict()
    req = RenderRequest.from_document_dict(data, template_id=template_id)
    tex = engine.render_tex_only(req)

    # Ensure no unrendered Jinja delimiters remain.
    assert r"\VAR{" not in tex
    assert r"\BLOCK{" not in tex
    assert r"\#{" not in tex

    # Ensure size switches are never glued directly to user text (e.g. \smallSystems).
    assert not re.search(r"\\(?:small|footnotesize|scriptsize|normalsize|large)[A-Za-z]", tex)

    # Verify all 12 sections appear in the generated TeX source.
    for expected in (
        "José García",
        "Summary",
        "Education",
        "Work Experience",
        "Internships",
        "Projects",
        "Technical Skills",
        "Certifications",
        "Achievements",
        "Publications",
        "Languages",
        "Volunteering",
    ):
        assert expected in tex, f"Missing {expected!r} in template {template_id}"


def test_templates_emit_distinct_structural_latex() -> None:
    engine = RenderingEngine()
    data = _complete_all_sections_dict()
    outputs = {
        tid: engine.render_tex_only(RenderRequest.from_document_dict(data, template_id=tid))
        for tid in ALL_TEMPLATES
    }

    assert r"\begin{center}" in outputs["classic"]
    assert "CURRICULUM VITAE" in outputs["academic"]
    assert r"\rtDateRail" in outputs["academic"]
    assert r"\begin{paracol}{2}" in outputs["modern"]
    assert r"\switchcolumn" in outputs["modern"]
    assert r"\rtContactChip" in outputs["technical"]
    assert r"\rtTechTag" in outputs["technical"]
    assert r"\MakeUppercase{José García}" in outputs["compact"]
    assert len(set(outputs.values())) == 6


@pytest.mark.parametrize(
    "heading_style", ["underline", "uppercase_rule", "left_bar", "clean", "pill"]
)
def test_all_heading_styles_generate_valid_macros(heading_style: HeadingStyle) -> None:
    engine = RenderingEngine()
    data = _complete_all_sections_dict()
    data["design"]["headingStyle"] = heading_style  # type: ignore[index]
    tex = engine.render_tex_only(RenderRequest.from_document_dict(data))
    assert r"\rtSectionHeading" in tex


@pytest.mark.parametrize("location_format", ["inline", "right_aligned", "below"])
def test_all_location_formats_supported(location_format: LocationFormat) -> None:
    engine = RenderingEngine()
    data = _complete_all_sections_dict()
    data["design"]["locationFormat"] = location_format  # type: ignore[index]
    tex = engine.render_tex_only(RenderRequest.from_document_dict(data))
    assert r"\rtEntryHeader" in tex


def test_malicious_payload_is_completely_escaped_in_tex() -> None:
    engine = RenderingEngine()
    payload = json.loads(MALICIOUS_FIXTURE.read_text(encoding="utf-8"))
    tex = engine.render_tex_only(RenderRequest.from_document_dict(payload))

    assert "javascript:alert(1)" not in tex
    assert "file:///etc/passwd" not in tex
    assert "data:text/html" not in tex
    assert r"\immediate\write18" not in tex
    assert r"\input{/etc/passwd}" not in tex
    assert r"\openin0=" not in tex
    assert r"\verbatiminput" not in tex
    assert r"\textbackslash{}input\{/etc/passwd\}" in tex
    assert r"https://example.com/a\%b\#c\%7Bd\%7D" in tex
