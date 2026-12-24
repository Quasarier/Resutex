"""Unit tests for PDFValidator using strictly permissive pypdf/pdfplumber/pypdfium2."""

from __future__ import annotations

import io

import pytest
from pypdf import PdfWriter

from resutex_render.schemas import RenderError, RenderErrorCode
from resutex_render.validator import PDFValidator


def _make_blank_pdf_bytes(
    num_pages: int = 1, width: float = 595.28, height: float = 841.89
) -> bytes:
    writer = PdfWriter()
    for _ in range(num_pages):
        writer.add_blank_page(width=width, height=height)
    buf = io.BytesIO()
    writer.write(buf)
    # Pad with trailing PDF comment so size exceeds min_size_bytes when testing blank checks.
    raw = buf.getvalue()
    if len(raw) < 1200:
        raw += b"\n%" + (b"x" * (1200 - len(raw))) + b"\n"
    return raw


def test_validator_rejects_empty_and_corrupt_bytes() -> None:
    validator = PDFValidator()

    with pytest.raises(RenderError) as empty_exc:
        validator.validate(b"")
    assert empty_exc.value.code == RenderErrorCode.PDF_INVALID

    with pytest.raises(RenderError) as hdr_exc:
        validator.validate(b"NOT A PDF" * 200)
    assert hdr_exc.value.code == RenderErrorCode.PDF_INVALID

    with pytest.raises(RenderError) as corrupt_exc:
        validator.validate(b"%PDF-1.4\ncorrupt garbage" + b"0" * 1500)
    assert corrupt_exc.value.code == RenderErrorCode.PDF_INVALID


def test_validator_rejects_oversized_and_undersized_pdfs() -> None:
    validator = PDFValidator()
    blank = _make_blank_pdf_bytes()

    with pytest.raises(RenderError) as small_exc:
        validator.validate(blank[:200], min_size_bytes=1024)
    assert small_exc.value.code == RenderErrorCode.PDF_INVALID

    with pytest.raises(RenderError) as big_exc:
        validator.validate(blank, max_size_bytes=500, min_size_bytes=100)
    assert big_exc.value.code == RenderErrorCode.PDF_INVALID


def test_validator_rejects_blank_pdf_when_text_required() -> None:
    validator = PDFValidator()
    blank = _make_blank_pdf_bytes()
    with pytest.raises(RenderError) as exc_info:
        validator.validate(blank, expected_page_size="A4", require_non_empty_text=True)
    assert exc_info.value.code == RenderErrorCode.PDF_INVALID
    assert "blank" in exc_info.value.message.lower()


def test_validator_rejects_page_count_overflow_and_wrong_page_size() -> None:
    validator = PDFValidator()

    too_many = _make_blank_pdf_bytes(num_pages=4)
    with pytest.raises(RenderError) as exc_pages:
        validator.validate(too_many, max_pages=2, require_non_empty_text=False)
    assert exc_pages.value.code == RenderErrorCode.PDF_INVALID

    letter_pdf = _make_blank_pdf_bytes(width=612.0, height=792.0)
    with pytest.raises(RenderError) as exc_size:
        validator.validate(letter_pdf, expected_page_size="A4", require_non_empty_text=False)
    assert exc_size.value.code == RenderErrorCode.PDF_INVALID

    ok = validator.validate(letter_pdf, expected_page_size="Letter", require_non_empty_text=False)
    assert ok.page_count == 1
    assert len(ok.sha256) == 64
