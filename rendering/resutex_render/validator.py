"""PDF artifact validation using strictly permissive libraries (pypdf, pdfplumber, pypdfium2)."""

from __future__ import annotations

import hashlib
import io
import re
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any

import pdfplumber
import pypdfium2 as pdfium
from pypdf import PdfReader
from pypdf.errors import PdfReadError

from resutex_render.schemas import PageSize, RenderError, RenderErrorCode

# Exact page dimensions in PDF points (1 inch = 72 pt, 1 mm = 2.83465 pt).
_EXPECTED_DIMENSIONS_PT: dict[PageSize, tuple[float, float]] = {
    "A4": (595.28, 841.89),
    "Letter": (612.0, 792.0),
}
_DIMENSION_TOLERANCE_PT = 10.0


def _normalize_ws(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip().lower()


def _collect_font_names(reader: PdfReader) -> list[str]:
    """Extract font resource names referenced across pages."""
    names: set[str] = set()
    for page in reader.pages:
        resources = page.get("/Resources")
        if resources is None:
            continue
        res_obj = resources.get_object() if hasattr(resources, "get_object") else resources
        if not isinstance(res_obj, dict):
            continue
        fonts = res_obj.get("/Font")
        if fonts is None:
            continue
        font_dict: Any = fonts.get_object() if hasattr(fonts, "get_object") else fonts
        if not isinstance(font_dict, dict):
            continue
        for ref in font_dict.values():
            fobj: Any = ref.get_object() if hasattr(ref, "get_object") else ref
            if isinstance(fobj, dict):
                base_font = fobj.get("/BaseFont")
                if base_font is not None:
                    raw_name = str(base_font).lstrip("/")
                    # Strip subset tag prefix (e.g. "ABCDEF+Inter-Regular" -> "Inter-Regular")
                    if "+" in raw_name:
                        raw_name = raw_name.split("+", 1)[1]
                    names.add(raw_name)
    return sorted(names)


@dataclass(frozen=True, slots=True)
class PDFValidationResult:
    """Validated metadata extracted from a generated PDF artifact."""

    sha256: str
    page_count: int
    size_bytes: int
    extracted_text: str
    extracted_char_count: int
    fonts_embedded: list[str]
    matched_expected_tokens: list[str]
    page_width_pt: float
    page_height_pt: float


class PDFValidator:
    """Validates structure, bounds, geometry, font metadata, and text integrity of PDFs."""

    def validate(
        self,
        pdf_bytes: bytes,
        *,
        expected_tokens: Sequence[str] = (),
        expected_page_size: PageSize | None = None,
        max_pages: int = 10,
        min_size_bytes: int = 1024,
        max_size_bytes: int = 10 * 1024 * 1024,
        require_non_empty_text: bool = True,
    ) -> PDFValidationResult:
        size_bytes = len(pdf_bytes)
        if size_bytes == 0:
            raise RenderError(
                code=RenderErrorCode.PDF_INVALID,
                message="Generated PDF artifact is empty.",
                details={"size_bytes": 0},
            )

        if not pdf_bytes.startswith(b"%PDF-"):
            raise RenderError(
                code=RenderErrorCode.PDF_INVALID,
                message="Generated artifact does not have a valid PDF header.",
                details={"size_bytes": size_bytes},
            )

        if size_bytes < min_size_bytes:
            raise RenderError(
                code=RenderErrorCode.PDF_INVALID,
                message="Generated PDF is smaller than the minimum valid artifact size.",
                details={"size_bytes": size_bytes, "min_size_bytes": min_size_bytes},
            )

        if size_bytes > max_size_bytes:
            raise RenderError(
                code=RenderErrorCode.PDF_INVALID,
                message="Generated PDF exceeds the maximum allowed artifact size.",
                details={"size_bytes": size_bytes, "max_size_bytes": max_size_bytes},
            )

        # 1. Structural parse & font inspection via pypdf.
        try:
            reader = PdfReader(io.BytesIO(pdf_bytes), strict=False)
            page_count = len(reader.pages)
            fonts_embedded = _collect_font_names(reader)
        except (PdfReadError, ValueError, KeyError, OSError) as exc:
            raise RenderError(
                code=RenderErrorCode.PDF_INVALID,
                message="Generated PDF failed structural parsing.",
                details={"reason": type(exc).__name__},
            ) from exc

        if page_count < 1:
            raise RenderError(
                code=RenderErrorCode.PDF_INVALID,
                message="Generated PDF contains no pages.",
                details={"page_count": page_count},
            )

        if page_count > max_pages:
            raise RenderError(
                code=RenderErrorCode.PDF_INVALID,
                message=f"Generated PDF exceeds the maximum page limit ({max_pages}).",
                details={"page_count": page_count, "max_pages": max_pages},
            )

        # 2. Text extraction & blank/corruption detection via pdfplumber.
        # Use font-size-proportional x_tolerance_ratio so narrow spaces in 7.5-10pt
        # proportional XeTeX fonts are preserved rather than concatenated.
        try:
            with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
                extracted_pages = [
                    (page.extract_text(x_tolerance_ratio=0.15) or "") for page in pdf.pages
                ]
        except Exception as exc:
            raise RenderError(
                code=RenderErrorCode.PDF_INVALID,
                message="Failed to extract text from generated PDF.",
                details={"reason": type(exc).__name__},
            ) from exc

        extracted_text = "\n".join(extracted_pages).strip()
        extracted_char_count = len(extracted_text)

        if require_non_empty_text and extracted_char_count == 0:
            raise RenderError(
                code=RenderErrorCode.PDF_INVALID,
                message="Generated PDF appears blank (no extractable text found).",
                details={"page_count": page_count},
            )

        if "\ufffd" in extracted_text:
            raise RenderError(
                code=RenderErrorCode.PDF_INVALID,
                message="Generated PDF contains corrupted replacement characters.",
                details={"page_count": page_count},
            )

        # 3. Secondary engine verification & page geometry via pypdfium2.
        try:
            doc = pdfium.PdfDocument(pdf_bytes)
            try:
                ium_pages = len(doc)
                if ium_pages != page_count:
                    raise RenderError(
                        code=RenderErrorCode.PDF_INVALID,
                        message="PDF page count mismatch between validation engines.",
                        details={"pypdf_pages": page_count, "pdfium_pages": ium_pages},
                    )
                page_width_pt, page_height_pt = doc[0].get_size()
            finally:
                doc.close()
        except RenderError:
            raise
        except Exception as exc:
            raise RenderError(
                code=RenderErrorCode.PDF_INVALID,
                message="Generated PDF failed geometry inspection.",
                details={"reason": type(exc).__name__},
            ) from exc

        if expected_page_size is not None:
            exp_w, exp_h = _EXPECTED_DIMENSIONS_PT[expected_page_size]
            if (
                abs(page_width_pt - exp_w) > _DIMENSION_TOLERANCE_PT
                or abs(page_height_pt - exp_h) > _DIMENSION_TOLERANCE_PT
            ):
                raise RenderError(
                    code=RenderErrorCode.PDF_INVALID,
                    message=f"Generated PDF dimensions do not match {expected_page_size}.",
                    details={
                        "expected": expected_page_size,
                        "actual_pt": [round(page_width_pt, 2), round(page_height_pt, 2)],
                    },
                )

        # 4. Verify expected resume content tokens are readable in extracted text.
        normalized_text = _normalize_ws(extracted_text)
        matched: list[str] = []
        missing: list[str] = []
        for token in expected_tokens:
            norm_token = _normalize_ws(token)
            if not norm_token:
                continue
            if norm_token in normalized_text:
                matched.append(token)
            else:
                missing.append(token)

        if missing:
            raise RenderError(
                code=RenderErrorCode.PDF_INVALID,
                message="Generated PDF is missing expected resume text.",
                details={"missing_count": len(missing), "matched_count": len(matched)},
            )

        return PDFValidationResult(
            sha256=hashlib.sha256(pdf_bytes).hexdigest(),
            page_count=page_count,
            size_bytes=size_bytes,
            extracted_text=extracted_text,
            extracted_char_count=extracted_char_count,
            fonts_embedded=fonts_embedded,
            matched_expected_tokens=matched,
            page_width_pt=round(page_width_pt, 2),
            page_height_pt=round(page_height_pt, 2),
        )
