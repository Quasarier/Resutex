"""Sanitized compiler log redaction and error classification."""

from __future__ import annotations

import re
from pathlib import Path

from resutex_render.schemas import RenderErrorCode

_ABS_UNIX_PATH_RE = re.compile(r"/(?:tmp|app|home|root|var|usr|etc)/[^\s:'\"()\[\]]+")
_WIN_PATH_RE = re.compile(r"[A-Za-z]:\\[^\s:'\"()\[\]]+")

_FONT_MISSING_PATTERNS = (
    "package fontspec error: the font",
    "fontspec error",
    "cannot be found",
    "not loadable: metric",
    "resutex_strict_font_missing",
)

_WARNING_PATTERNS = (
    re.compile(r"resutex_font_fallback:.*", re.IGNORECASE),
    re.compile(r"package fontspec warning:.*", re.IGNORECASE),
    re.compile(r"overfull \\hbox.*", re.IGNORECASE),
    re.compile(r"rerun to get.*", re.IGNORECASE),
)

_MAX_EXCERPT_CHARS = 1500


def sanitize_log(raw_log: str, work_dir: Path | None = None) -> str:
    """Redact host/temp filesystem paths and bound excerpt length."""
    if not raw_log:
        return ""
    text = raw_log
    if work_dir is not None:
        text = text.replace(str(work_dir), "<workdir>")
        text = text.replace(work_dir.as_posix(), "<workdir>")
    text = _ABS_UNIX_PATH_RE.sub("<path>", text)
    text = _WIN_PATH_RE.sub("<path>", text)
    text = re.sub(r"\r\n?", "\n", text).strip()
    if len(text) > _MAX_EXCERPT_CHARS:
        text = text[-_MAX_EXCERPT_CHARS:]
    return text


def extract_warnings(log_text: str) -> list[str]:
    """Extract concise, sanitized non-fatal warnings from TeX logs."""
    warnings: list[str] = []
    seen: set[str] = set()
    for line in log_text.splitlines():
        stripped = line.strip()
        if not stripped:
            continue
        for pat in _WARNING_PATTERNS:
            if pat.search(stripped):
                safe = sanitize_log(stripped)
                if safe not in seen:
                    seen.add(safe)
                    warnings.append(safe)
                break
        if len(warnings) >= 20:
            break
    return warnings


def extract_error_lines(log_text: str) -> str:
    """Extract the most informative TeX error lines without leaking full logs."""
    lines = log_text.splitlines()
    captured: list[str] = []
    for idx, line in enumerate(lines):
        if line.startswith("!") or "Error:" in line or "Fatal error" in line:
            captured.append(line.strip())
            if idx + 1 < len(lines) and lines[idx + 1].strip():
                captured.append(lines[idx + 1].strip())
        if len(captured) >= 12:
            break
    if captured:
        return "\n".join(captured)
    return "\n".join(lines[-20:])


def classify_compilation_failure(
    stdout: str,
    stderr: str,
    log_text: str,
    returncode: int,
    *,
    timed_out: bool = False,
    work_dir: Path | None = None,
) -> tuple[RenderErrorCode, str, list[str], str]:
    """Return (error_code, safe_message, warnings, sanitized_log_excerpt)."""
    combined = "\n".join(part for part in (log_text, stdout, stderr) if part)
    lower = combined.lower()
    warnings = extract_warnings(combined)
    excerpt = sanitize_log(extract_error_lines(combined), work_dir=work_dir)

    if timed_out:
        return (
            RenderErrorCode.TIMEOUT,
            "PDF compilation exceeded the allowed execution time limit.",
            warnings,
            excerpt,
        )

    if any(pat in lower for pat in _FONT_MISSING_PATTERNS):
        return (
            RenderErrorCode.FONT_MISSING,
            "One or more required fonts could not be located by the renderer.",
            warnings,
            excerpt,
        )

    return (
        RenderErrorCode.COMPILE_ERROR,
        f"LaTeX compilation failed (exit status {returncode}).",
        warnings,
        excerpt,
    )
