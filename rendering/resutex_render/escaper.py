"""Strict LaTeX text escaping, character sanitization, and URL allowlisting."""

from __future__ import annotations

import re
from urllib.parse import quote, urlparse

# Strip C0/C1 control chars (except \n and \t), NUL, and Unicode BiDi override/isolate controls.
_DANGEROUS_CONTROL_RE = re.compile(
    r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f"
    r"\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]"
)

_WHITESPACE_CONTROL_RE = re.compile(r"[\s\x00-\x1f\x7f]")

_HEX_COLOR_RE = re.compile(r"^#[0-9A-Fa-f]{6}$")

# Single-pass escaping of all 10 LaTeX specials plus brackets and angle brackets.
# Escaping [ and ] prevents optional-argument injection immediately after \\ commands.
_LATEX_ESCAPE_MAP: dict[str, str] = {
    "\\": r"\textbackslash{}",
    "{": r"\{",
    "}": r"\}",
    "$": r"\$",
    "&": r"\&",
    "%": r"\%",
    "#": r"\#",
    "_": r"\_",
    "~": r"\textasciitilde{}",
    "^": r"\textasciicircum{}",
    "[": r"{[}",
    "]": r"{]}",
    "<": r"\textless{}",
    ">": r"\textgreater{}",
}

_LATEX_ESCAPE_RE = re.compile("[" + "".join(re.escape(ch) for ch in _LATEX_ESCAPE_MAP) + "]")

# Every '%' in percent-encoded output MUST be escaped as '\%' so TeX never treats it
# as the start of a comment while scanning \rtLink{...}{...} / \href{...}{...}.
_URL_ESCAPE_MAP: dict[str, str] = {
    "\\": r"\%5C",
    "{": r"\%7B",
    "}": r"\%7D",
    "%": r"\%",
    "#": r"\#",
    "~": r"\%7E",
    "^": r"\%5E",
    " ": r"\%20",
}

_URL_ESCAPE_RE = re.compile("[" + "".join(re.escape(ch) for ch in _URL_ESCAPE_MAP) + "]")

_ALLOWED_URL_SCHEMES = frozenset({"http", "https", "mailto"})


def strip_dangerous_chars(text: str) -> str:
    """Remove NUL, control characters, and BiDi override characters; normalize newlines."""
    normalized = text.replace("\r\n", "\n").replace("\r", "\n").replace("\t", " ")
    return _DANGEROUS_CONTROL_RE.sub("", normalized)


def escape_latex(text: str, *, preserve_newlines: bool = False) -> str:
    """Escape untrusted user text for safe inclusion in XeLaTeX body content."""
    if not text:
        return ""
    cleaned = strip_dangerous_chars(text)
    if preserve_newlines:
        paragraphs = [p.strip() for p in cleaned.split("\n")]
        escaped_paragraphs = [
            _LATEX_ESCAPE_RE.sub(lambda m: _LATEX_ESCAPE_MAP[m.group(0)], p)
            for p in paragraphs
            if p
        ]
        return r" \par ".join(escaped_paragraphs)

    collapsed = re.sub(r"\n+", " ", cleaned).strip()
    return _LATEX_ESCAPE_RE.sub(lambda m: _LATEX_ESCAPE_MAP[m.group(0)], collapsed)


def validate_url(url: str) -> str | None:
    """Allow strictly http://, https://, and mailto: URLs without control chars or injection."""
    if not url:
        return None
    raw = strip_dangerous_chars(url).strip()
    if not raw or _WHITESPACE_CONTROL_RE.search(raw):
        return None

    # Reject backslashes and quotes outright to block TeX or parser confusion.
    if "\\" in raw or '"' in raw or "'" in raw:
        return None

    try:
        parsed = urlparse(raw)
    except ValueError:
        return None

    scheme = parsed.scheme.lower()
    if scheme not in _ALLOWED_URL_SCHEMES:
        return None

    if scheme in {"http", "https"}:
        if not parsed.netloc or ("." not in parsed.netloc and "localhost" not in parsed.netloc):
            return None
        # Reject braces or angle brackets in host/authority.
        if any(ch in parsed.netloc for ch in "{}<>[]()"):
            return None
        return raw

    # mailto: scheme
    addr = parsed.path.strip()
    if not addr or "@" not in addr or any(ch in addr for ch in "{}<>[]()"):
        return None
    local, _, domain = addr.partition("@")
    if not local or not domain or "." not in domain:
        return None
    return f"mailto:{addr}"


def escape_latex_url(url: str) -> str | None:
    """Validate a URL and escape characters that are special inside LaTeX \\href{...}{...}."""
    validated = validate_url(url)
    if validated is None:
        return None
    if validated.startswith("mailto:"):
        addr = validated[len("mailto:") :]
        safe_addr = quote(addr, safe="@._+-")
        return "mailto:" + _URL_ESCAPE_RE.sub(lambda m: _URL_ESCAPE_MAP[m.group(0)], safe_addr)
    return _URL_ESCAPE_RE.sub(lambda m: _URL_ESCAPE_MAP[m.group(0)], validated)


def sanitize_hex_color(color: str) -> str:
    """Validate a #RRGGBB hex color and return uppercase 6-char RGB string for xcolor[HTML]."""
    stripped = color.strip()
    if not _HEX_COLOR_RE.fullmatch(stripped):
        raise ValueError(f"Invalid hex color value: {color!r}")
    return stripped[1:].upper()
