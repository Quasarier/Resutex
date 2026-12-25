# ATS Analysis and Resume Validation (Phase 7)

## Overview

Resutex includes a deterministic, read-only ATS analysis and validation engine (`backend/app/services/ats/`) designed to surface structural, formatting, content-quality, job-description, and compiled-PDF issues honestly.

**Important Principles:**
- **Read-only:** Running analysis creates an `ats_analyses` snapshot and **never** modifies `resumes.content`, `resumes.design`, `resumes.revision`, or `resume_versions`.
- **Honest scoring:** Scores are deterministic readiness indices — **not** proprietary Workday/Greenhouse/Lever/Taleo vendor scores or hiring probabilities.
- **No fabricated facts:** Missing metrics warnings explicitly advise users to add verified numbers only and never invent figures.
- **No keyword stuffing:** Job-description comparison frames missing terms as *reviewable gaps*, separating exact matches from related terminology.
- **Permissive PDF stack:** Uses `pypdf` (`BSD-3-Clause`) and `pdfplumber` (`MIT`, `x_tolerance_ratio=0.15` for XeTeX proportional fonts). `PyMuPDF` (AGPLv3) is not used.

## Engine Modules (`backend/app/services/ats/`)

| Module | Responsibility |
| --- | --- |
| `structural.py` | Contact completeness, email/phone format, URL scheme safety & format across all link fields, required/recommended sections, hidden non-empty core sections, incomplete entries, date parsing/consistency/chronology/gaps, duplicate bullets/skills/entries. |
| `content_quality.py` | Vague duty phrasing, first-person pronouns, measurable-outcome ratio (`<30%` on `>=3` bullets), repeated opening verbs, bullet/summary/total word-count bounds. |
| `job_description.py` | HTML/control sanitization, curated technical taxonomy, bidirectional related-term/alias map (kept distinct from exact matches), qualification notes, frequency fallback extraction, anti-stuffing guidance. |
| `pdf_analyzer.py` | `pypdf` page/font embedding inspection + `pdfplumber` text/word extraction (`x_tolerance_ratio=0.15`), blank/garbled (`U+FFFD`) checks, decorative glyph count, sparse trailing page check, multi-column body heuristic (ignoring right-aligned date/location columns), structured-field cross-check. |
| `scoring.py` | Transparent separate dimension scores (`structural`, `content_quality`, optional `jd_relevance`) and `overall_index` plus methodology/limitations object. |

## Scoring Formula (`engine_version = "1.0.0"`)

Each deduction-based dimension starts at `100` and subtracts per finding (clamped `0..100`, with per-category caps):
- `critical`: `-18`
- `warning`: `-7`
- `info`: `-2`

Category caps prevent a single issue class from zeroing out an entire score:
- `structure`: `45`, `contact`: `45`, `dates`: `30`, `duplicates`: `20`, `links`: `25`, `pdf_extraction`: `35`, `content_quality`: `60`.

Composite readiness index:
- **Without JD:** `overall_index = round(0.60 * structural + 0.40 * content_quality)`
- **With JD:** `overall_index = round(0.45 * structural + 0.30 * content_quality + 0.25 * jd_relevance)`

`jd_relevance` equals the deterministic weighted term coverage (`exact = 1.0`, `related = 0.6`, divided by total extracted JD terms).

## Known Limitations

- Does not emulate proprietary vendor parsers or rank candidates.
- Keyword matching is deterministic and cannot infer unlisted proficiency or context.
- Multi-column detection uses geometric word-cluster heuristics; modern parsers may still handle stylistic side-by-side templates cleanly, while legacy left-to-right parsers may interleave columns.
- Metric detection checks numeric/unit tokens only and cannot judge business impact.
