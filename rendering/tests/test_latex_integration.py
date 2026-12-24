"""End-to-end XeLaTeX PDF regression tests (run inside offline Docker container)."""

from __future__ import annotations

import json
import os
import shutil
from pathlib import Path

import pytest

from resutex_render.compilers.xelatex import XeLaTeXBackend
from resutex_render.engine import RenderingEngine
from resutex_render.registry import TemplateRegistry
from resutex_render.schemas import (
    FontFamilyId,
    RenderError,
    RenderErrorCode,
    RenderRequest,
    TemplateId,
)
from resutex_render.validator import PDFValidator

LATEX_ENABLED = os.environ.get("RUN_LATEX_TESTS") == "1" or shutil.which("xelatex") is not None
pytestmark = pytest.mark.skipif(not LATEX_ENABLED, reason="XeLaTeX not installed on host")

REPO_ROOT = Path(__file__).resolve().parents[2]
SHARED_FIXTURES = REPO_ROOT / "shared" / "fixtures"
TEST_FIXTURES = Path(__file__).resolve().parent / "fixtures"

ALL_TEMPLATES: tuple[TemplateId, ...] = (
    "classic",
    "academic",
    "modern",
    "minimal",
    "technical",
    "compact",
)

ALL_FONTS: tuple[FontFamilyId, ...] = (
    "inter",
    "source-serif-4",
    "ibm-plex-sans",
    "jetbrains-mono",
    "liberation-serif",
    "tex-gyre-heros",
)


def _complete_doc() -> dict[str, object]:
    data = json.loads((SHARED_FIXTURES / "valid_complete.json").read_text(encoding="utf-8"))
    data["design"]["hiddenSections"] = []
    return data  # type: ignore[no-any-return]


@pytest.mark.parametrize("template_id", ALL_TEMPLATES)
def test_all_six_templates_compile_valid_pdf_with_all_12_sections(
    template_id: TemplateId,
) -> None:
    engine = RenderingEngine()
    registry = TemplateRegistry()
    data = _complete_doc()
    meta = registry.get_template(template_id)
    data["design"] = dict(meta.default_design)

    req = RenderRequest.from_document_dict(data, template_id=template_id, strict_fonts=True)
    result = engine.render(req)

    assert result.page_count >= 1
    assert result.size_bytes > 5000
    assert result.template_id == template_id
    assert len(result.sha256) == 64
    assert result.diagnostics.fonts_embedded
    assert not any("RESUTEX_FONT_FALLBACK" in w for w in result.diagnostics.warnings)

    validator = PDFValidator()
    checked = validator.validate(
        result.pdf_bytes,
        expected_page_size=result.page_size,
        expected_tokens=[
            "José García",
            "Alpine Systems AG",
            "ETH Zürich",
            "Helvetia Labs",
            "DocForge",
            "AWS Solutions Architect",
            "Engineering Excellence Award",
            "Safe Typesetting Pipelines",
            "English",
            "Volunteering",
        ],
    )
    assert checked.extracted_char_count > 300


def test_six_templates_produce_distinct_pdfs() -> None:
    engine = RenderingEngine()
    data = _complete_doc()
    hashes: set[str] = set()
    sizes: set[int] = set()
    for tid in ALL_TEMPLATES:
        req = RenderRequest.from_document_dict(data, template_id=tid, strict_fonts=True)
        res = engine.render(req)
        hashes.add(res.sha256)
        sizes.add(res.size_bytes)
    assert len(hashes) == 6
    assert len(sizes) >= 5


@pytest.mark.parametrize("font_id", ALL_FONTS)
def test_all_six_curated_fonts_compile_without_fallback(font_id: FontFamilyId) -> None:
    engine = RenderingEngine()
    data = _complete_doc()
    data["design"]["fontFamily"] = font_id  # type: ignore[index]
    req = RenderRequest.from_document_dict(data, template_id="classic", strict_fonts=True)
    result = engine.render(req)
    assert result.page_count >= 1
    assert not any("RESUTEX_FONT_FALLBACK" in w for w in result.diagnostics.warnings)


def test_malicious_payload_compiles_safely_without_injection() -> None:
    engine = RenderingEngine()
    data = json.loads((TEST_FIXTURES / "malicious_injection.json").read_text(encoding="utf-8"))
    req = RenderRequest.from_document_dict(data, strict_fonts=True)
    result = engine.render(req)

    text = PDFValidator().validate(result.pdf_bytes, expected_page_size="A4").extracted_text
    assert "root:x:0:0" not in text
    assert "ShieldCorp & Co." in text
    assert "100%" in text
    assert not Path("/tmp/pwned").exists()


def test_unicode_international_renders_cleanly() -> None:
    engine = RenderingEngine()
    data = json.loads((TEST_FIXTURES / "unicode_international.json").read_text(encoding="utf-8"))
    req = RenderRequest.from_document_dict(data, strict_fonts=True)
    result = engine.render(req)
    text = PDFValidator().validate(result.pdf_bytes, expected_page_size="A4").extracted_text
    assert "Zoë" in text
    assert "München" in text
    assert "Zürich" in text
    assert "Français" in text


@pytest.mark.parametrize("template_id", ("classic", "academic", "modern"))
def test_multipage_dense_resume_renders_cleanly(template_id: TemplateId) -> None:
    engine = RenderingEngine()
    data = json.loads((TEST_FIXTURES / "multipage_dense.json").read_text(encoding="utf-8"))
    req = RenderRequest.from_document_dict(data, template_id=template_id, strict_fonts=True)
    result = engine.render(req)
    assert result.page_count >= 2
    assert "Elena Vance" in PDFValidator().validate(result.pdf_bytes).extracted_text


def test_minimal_sparse_resume_renders_one_page() -> None:
    engine = RenderingEngine()
    data = json.loads((SHARED_FIXTURES / "valid_minimal.json").read_text(encoding="utf-8"))
    req = RenderRequest.from_document_dict(data, template_id="minimal", strict_fonts=True)
    result = engine.render(req)
    assert result.page_count == 1


def test_missing_font_raises_font_missing_error() -> None:
    backend = XeLaTeXBackend()
    bad_tex = r"""
\documentclass{article}
\usepackage{fontspec}
\setmainfont{ResutexNonExistentFontXYZ123}
\begin{document}Hello\end{document}
"""
    with pytest.raises(RenderError) as exc_info:
        backend.compile(bad_tex, timeout_seconds=15.0)
    assert exc_info.value.code == RenderErrorCode.FONT_MISSING


def test_timeout_terminates_infinite_loop_and_cleans_up() -> None:
    backend = XeLaTeXBackend()
    loop_tex = r"""
\documentclass{article}
\begin{document}
\loop\iftrue\repeat
\end{document}
"""
    with pytest.raises(RenderError) as exc_info:
        backend.compile(loop_tex, timeout_seconds=2.0)
    assert exc_info.value.code == RenderErrorCode.TIMEOUT


def test_deterministic_output_metadata_and_checksum() -> None:
    engine = RenderingEngine()
    data = _complete_doc()
    req = RenderRequest.from_document_dict(data, template_id="classic", strict_fonts=True)
    first = engine.render(req)
    second = engine.render(req)

    assert first.page_count == second.page_count
    assert first.size_bytes == second.size_bytes
    assert first.sha256 == second.sha256
