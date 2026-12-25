"""Permissive-license PDF extraction & layout analyzer (pypdf + pdfplumber only)."""

from __future__ import annotations

import io
import re
import uuid
from typing import Any

import pdfplumber
from pypdf import PdfReader

from app.schemas.ats_api import AtsFinding, PdfAnalysisStatus, PdfInspectionSummary
from app.schemas.resume import ResumeContent, ResumeDesign

_WORD_RE = re.compile(r"[A-Za-z0-9]+")
_DATE_PART_RE = (
    r"(?:\d{4}|\d{1,2}/\d{4}|"
    r"(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*\d{4}|"
    r"present|current|now|ongoing)"
)
_DATE_OR_LOC_RE = re.compile(
    rf"^(?:{_DATE_PART_RE}(?:\s*[-\u2013\u2014to]+\s*{_DATE_PART_RE})?|"
    r"remote|hybrid|[-\u2013\u2014•,|/]+|[A-Za-z .'-]+,\s*[A-Za-z]{2,})$",
    re.IGNORECASE,
)


def _normalize_match_text(text: str) -> str:
    return re.sub(r"\s+", " ", text.lower()).strip()


def _count_decorative_glyphs(text: str) -> int:
    count = 0
    for ch in text:
        cp = ord(ch)
        if 0xE000 <= cp <= 0xF8FF or 0x2500 <= cp <= 0x257F:
            count += 1
    return count


def _deref(obj: Any) -> Any:
    return obj.get_object() if hasattr(obj, "get_object") else obj


def _inspect_fonts(reader: PdfReader) -> tuple[list[str], list[str]]:
    embedded: set[str] = set()
    non_embedded: set[str] = set()

    def walk_font(font_obj: Any) -> None:
        font = _deref(font_obj)
        if not isinstance(font, dict):
            return
        base_name = str(font.get("/BaseFont", "")).lstrip("/")
        if "+" in base_name:
            base_name = base_name.split("+", 1)[1]

        descriptor = _deref(font.get("/FontDescriptor"))
        has_program = False
        if isinstance(descriptor, dict):
            has_program = any(k in descriptor for k in ("/FontFile", "/FontFile2", "/FontFile3"))
        elif "/DescendantFonts" in font:
            descendants = _deref(font.get("/DescendantFonts"))
            if isinstance(descendants, list) and descendants:
                first = _deref(descendants[0])
                if isinstance(first, dict):
                    sub_desc = _deref(first.get("/FontDescriptor"))
                    if isinstance(sub_desc, dict):
                        has_program = any(
                            k in sub_desc for k in ("/FontFile", "/FontFile2", "/FontFile3")
                        )

        if not base_name:
            return
        if has_program:
            embedded.add(base_name)
        else:
            non_embedded.add(base_name)

    for page in reader.pages:
        resources = _deref(page.get("/Resources"))
        if not isinstance(resources, dict):
            continue
        fonts = _deref(resources.get("/Font"))
        if not isinstance(fonts, dict):
            continue
        for font_ref in fonts.values():
            walk_font(font_ref)

    non_embedded -= embedded
    return (sorted(embedded), sorted(non_embedded))


def _detect_multi_column_page(words: list[dict[str, Any]], width: float, height: float) -> bool:
    """Detect 2-column body layouts while avoiding false positives on right-aligned dates."""
    if len(words) < 35 or width <= 0 or height <= 0:
        return False

    body_words = [w for w in words if height * 0.16 <= float(w["top"]) <= height * 0.94]
    if len(body_words) < 25:
        return False

    # Search for a vertical gutter where almost no words cross between x in [24% W, 70% W].
    best_overlap_rows = 0
    best_left_share = 0.0

    # Group words into approximate horizontal rows (bucket height ~6pt).
    rows: dict[int, list[dict[str, Any]]] = {}
    for w in body_words:
        row_key = round(float(w["top"]) / 6.0)
        rows.setdefault(row_key, []).append(w)

    step = max(6.0, width / 80.0)
    x = width * 0.24
    while x <= width * 0.70:
        half_gap = 5.0
        crossing = sum(
            1 for w in body_words if float(w["x0"]) < x + half_gap and float(w["x1"]) > x - half_gap
        )
        # Genuine column gutters have near-zero crossing words (avoid single-column prose).
        if crossing == 0:
            left_rows = 0
            right_rows = 0
            dual_prose_rows = 0
            tight_right_starts = 0
            right_widths: list[float] = []
            for rw in rows.values():
                left_w = [w for w in rw if float(w["x1"]) <= x - half_gap]
                right_w = [w for w in rw if float(w["x0"]) >= x + half_gap]
                if left_w:
                    left_rows += 1
                if right_w:
                    right_rows += 1
                if left_w and right_w:
                    left_text = " ".join(str(w["text"]) for w in left_w).strip()
                    right_text = " ".join(str(w["text"]) for w in right_w).strip()
                    if not _DATE_OR_LOC_RE.match(right_text) and not _DATE_OR_LOC_RE.match(
                        left_text
                    ):
                        dual_prose_rows += 1
                        r_min_x0 = min(float(w["x0"]) for w in right_w)
                        r_max_x1 = max(float(w["x1"]) for w in right_w)
                        if r_min_x0 - x <= 42.0:
                            tight_right_starts += 1
                        right_widths.append(r_max_x1 - r_min_x0)
            has_substantive_right = (
                tight_right_starts >= max(4, int(dual_prose_rows * 0.6))
                and bool(right_widths)
                and (sum(right_widths) / len(right_widths)) >= width * 0.22
            )
            if (
                left_rows >= 5
                and right_rows >= 5
                and dual_prose_rows >= 6
                and has_substantive_right
                and dual_prose_rows > best_overlap_rows
            ):
                best_overlap_rows = dual_prose_rows
                best_left_share = x / width
        x += step

    if best_overlap_rows == 0:
        return False

    return 0.24 <= best_left_share <= 0.70


def analyze_compiled_pdf(
    pdf_bytes: bytes,
    content: ResumeContent,
    design: ResumeDesign,
    *,
    render_job_id: uuid.UUID,
    rendered_revision: int,
    current_revision: int,
) -> tuple[PdfInspectionSummary, list[AtsFinding], str | None]:
    """Extract text, inspect fonts/layout, and cross-check structured resume fields."""
    findings: list[AtsFinding] = []
    notes: list[str] = []
    seq = 0

    def add(
        severity: str,
        code: str,
        title: str,
        explanation: str,
        suggestion: str,
        section: str | None = None,
        evidence: str | None = None,
    ) -> None:
        nonlocal seq
        seq += 1
        findings.append(
            AtsFinding(
                id=f"pdf-{seq}",
                severity=severity,
                category="pdf_extraction",
                code=code,
                title=title,
                explanation=explanation,
                suggestion=suggestion,
                section=section,
                evidence=evidence,
            )
        )

    status: PdfAnalysisStatus = (
        "analyzed" if rendered_revision == current_revision else "stale_pdf_analyzed"
    )
    if status == "stale_pdf_analyzed":
        notes.append(
            f"Inspected PDF was rendered from revision {rendered_revision}; "
            f"current saved revision is {current_revision}. Re-render for up-to-date PDF checks."
        )

    try:
        reader = PdfReader(io.BytesIO(pdf_bytes))
        page_count = len(reader.pages)
        if page_count == 0:
            raise ValueError("PDF contains zero pages.")
        fonts_embedded, non_embedded_fonts = _inspect_fonts(reader)
    except Exception:
        add(
            "warning",
            "PDF_EXTRACTION_FAILED",
            "Compiled PDF could not be parsed",
            "The stored PDF artifact appears corrupted, encrypted, or unreadable. "
            "ATS findings for this run rely on structured resume JSON only.",
            "Trigger a fresh PDF compile from the Compiled PDF tab and re-run analysis.",
        )
        return (
            PdfInspectionSummary(
                status="extraction_failed",
                render_job_id=render_job_id,
                rendered_revision=rendered_revision,
                extraction_reliable=False,
                notes=["PDF structure inspection failed safely."],
            ),
            findings,
            None,
        )

    try:
        page_texts: list[str] = []
        page_word_counts: list[int] = []
        multi_column_detected = False

        with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
            for page in pdf.pages:
                text = page.extract_text(x_tolerance_ratio=0.15) or ""
                words = page.extract_words(x_tolerance_ratio=0.15, keep_blank_chars=False)
                page_texts.append(text)
                page_word_counts.append(len(words))
                if not multi_column_detected and _detect_multi_column_page(
                    words, float(page.width), float(page.height)
                ):
                    multi_column_detected = True
    except Exception:
        add(
            "warning",
            "PDF_EXTRACTION_FAILED",
            "Text extraction from compiled PDF failed",
            "The PDF text stream could not be reliably extracted using pdfplumber.",
            "Recompile the PDF and retry analysis; if persistent, test a simpler template.",
        )
        return (
            PdfInspectionSummary(
                status="extraction_failed",
                render_job_id=render_job_id,
                rendered_revision=rendered_revision,
                page_count=page_count,
                fonts_embedded=fonts_embedded,
                non_embedded_fonts=non_embedded_fonts,
                extraction_reliable=False,
                notes=["pdfplumber text extraction failed safely."],
            ),
            findings,
            None,
        )

    full_text = "\n".join(page_texts)
    char_count = len(full_text.strip())
    word_count = sum(page_word_counts)
    decorative_count = _count_decorative_glyphs(full_text)
    replacement_char_count = full_text.count("\ufffd")
    extraction_reliable = char_count >= 40 and replacement_char_count == 0

    if char_count < 40:
        add(
            "critical",
            "PDF_EMPTY_TEXT",
            "Very little text extracted from compiled PDF",
            f"Only {char_count} characters could be extracted from the PDF.",
            "Confirm your resume sections contain visible content and recompile.",
        )

    if replacement_char_count > 0:
        add(
            "warning",
            "PDF_GARBLED_TEXT",
            f"Detected {replacement_char_count} unreadable character(s) in PDF text",
            "Replacement characters (U+FFFD) indicate characters that may not map cleanly to "
            "Unicode during copy/paste or automated parsing.",
            "Replace unsupported symbols or try a different curated font family.",
        )

    if decorative_count > 10:
        add(
            "info",
            "PDF_DECORATIVE_GLYPHS",
            f"Detected {decorative_count} decorative/private-use glyphs",
            "Icon or box-drawing glyphs can appear as stray characters in plain-text extractors.",
            "Verify your extracted contact info and bullets read cleanly.",
        )

    if non_embedded_fonts:
        add(
            "warning",
            "PDF_NON_EMBEDDED_FONTS",
            "Some PDF fonts are not embedded",
            f"Unembedded fonts: {', '.join(non_embedded_fonts[:6])}. Non-embedded fonts can "
            "substitute unexpectedly on another viewer or parser.",
            "Use the bundled curated fonts and recompile the PDF.",
            evidence=", ".join(non_embedded_fonts[:6]),
        )

    if page_count >= 2 and page_word_counts[0] >= 40:
        trailing_words = page_word_counts[-1]
        if trailing_words < max(20, int(page_word_counts[0] * 0.12)):
            add(
                "info",
                "PDF_SPARSE_TRAILING_PAGE",
                f"Last page appears very sparse ({trailing_words} words)",
                f"Your {page_count}-page PDF spills only {trailing_words} words onto the "
                "final page.",
                "Slightly tighten spacing, margins, or wording in Design if you prefer a "
                "tighter fit.",
            )

    if page_count > 3:
        add(
            "info",
            "PDF_LONG_PAGE_COUNT",
            f"Resume spans {page_count} pages",
            "Most non-academic roles expect 1-2 pages.",
            "Consider trimming older details or using a denser template if appropriate.",
        )

    if multi_column_detected:
        add(
            "warning",
            "PDF_MULTI_COLUMN_RISK",
            "Multi-column reading-order risk detected",
            "This layout places substantive text columns side by side. Older ATS parsers that "
            "read strictly left-to-right across the full page width can interleave unrelated text.",
            "If applying through legacy ATS portals, consider testing a single-column template "
            "such as Classic, Minimal, or Technical.",
        )
        notes.append("Detected side-by-side multi-column prose blocks in the compiled PDF.")

    # Cross-check key structured fields against extracted PDF text (only when PDF matches rev).
    missing_expected: list[str] = []
    if status == "analyzed" and char_count >= 40:
        norm_pdf = _normalize_match_text(full_text)
        expected_checks: list[tuple[str, str]] = []
        if content.personalInfo.fullName.strip():
            expected_checks.append(("Full Name", content.personalInfo.fullName.strip()))
        if content.personalInfo.email.strip():
            expected_checks.append(("Email", content.personalInfo.email.strip()))
        if "workExperience" not in design.hiddenSections and content.workExperience:
            comp = content.workExperience[0].company.strip()
            if comp:
                expected_checks.append(("Latest Work Company", comp))
        if "education" not in design.hiddenSections and content.education:
            inst = content.education[0].institution.strip()
            if inst:
                expected_checks.append(("Top Education Institution", inst))

        for label, value in expected_checks:
            norm_val = _normalize_match_text(value)
            if norm_val and norm_val not in norm_pdf:
                # Fallback token check for hyphen/ligature diffs (e.g. U+2011 in Source Serif).
                tokens = [t for t in _WORD_RE.findall(norm_val) if len(t) >= 3]
                if tokens and not all(t in norm_pdf for t in tokens):
                    missing_expected.append(f"{label}: {value}")

        if missing_expected:
            add(
                "warning",
                "PDF_MISSING_EXPECTED_FIELDS",
                "Some structured fields were not cleanly matched in extracted PDF text",
                f"Could not verify verbatim text for: {', '.join(missing_expected[:4])}.",
                "Inspect the Compiled PDF preview and verify no text is clipped or hidden.",
                evidence="; ".join(missing_expected[:4]),
            )

    if not notes:
        notes.append(
            f"Extracted {word_count} words across {page_count} page(s) using pdfplumber & pypdf."
        )

    return (
        PdfInspectionSummary(
            status=status,
            render_job_id=render_job_id,
            rendered_revision=rendered_revision,
            page_count=page_count,
            word_count=word_count,
            char_count=char_count,
            fonts_embedded=fonts_embedded,
            non_embedded_fonts=non_embedded_fonts,
            multi_column_risk=multi_column_detected,
            extraction_reliable=extraction_reliable,
            missing_expected_fields=missing_expected,
            decorative_glyph_count=decorative_count,
            notes=notes,
        ),
        findings,
        full_text,
    )
