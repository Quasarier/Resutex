"""Security tests for LaTeX escaping, control character stripping, and URL validation."""

from __future__ import annotations

import pytest

from resutex_render.escaper import (
    escape_latex,
    escape_latex_url,
    sanitize_hex_color,
    strip_dangerous_chars,
    validate_url,
)


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("\\", r"\textbackslash{}"),
        ("{", r"\{"),
        ("}", r"\}"),
        ("$", r"\$"),
        ("&", r"\&"),
        ("%", r"\%"),
        ("#", r"\#"),
        ("_", r"\_"),
        ("~", r"\textasciitilde{}"),
        ("^", r"\textasciicircum{}"),
        ("[", r"{[}"),
        ("]", r"{]}"),
        ("<", r"\textless{}"),
        (">", r"\textgreater{}"),
    ],
)
def test_escape_all_latex_special_characters(raw: str, expected: str) -> None:
    assert escape_latex(raw) == expected


def test_escape_does_not_double_escape_backslashes() -> None:
    result = escape_latex(r"\input{/etc/passwd} & 100% $50_test^2~")
    expected = (
        r"\textbackslash{}input\{/etc/passwd\} \& 100\% "
        r"\$50\_test\textasciicircum{}2\textasciitilde{}"
    )
    assert result == expected
    assert r"\input{" not in result
    assert r"\textbackslash\{\}" not in result


def test_escape_neutralizes_malicious_payloads() -> None:
    payloads = [
        r"\immediate\write18{rm -rf /}",
        r"\openin0=/etc/passwd",
        r"\catcode`\@=11\def\x{y}",
        r"\verbatiminput{/etc/shadow}",
        r"\usepackage{shellesc}",
    ]
    for payload in payloads:
        escaped = escape_latex(payload)
        assert escaped.startswith(r"\textbackslash{}")
        # No raw unescaped TeX command backslash remains before letters.
        assert r"\immediate" not in escaped
        assert r"\write18" not in escaped
        assert r"\openin" not in escaped
        assert r"\catcode" not in escaped
        assert r"\verbatiminput" not in escaped


def test_strip_dangerous_control_and_bidi_chars() -> None:
    raw = "Hello\x00World\x07\u202eEvil\u2066Iso\r\nLine2\tTab"
    cleaned = strip_dangerous_chars(raw)
    assert "\x00" not in cleaned
    assert "\x07" not in cleaned
    assert "\u202e" not in cleaned
    assert "\u2066" not in cleaned
    assert cleaned == "HelloWorldEvilIso\nLine2 Tab"


def test_escape_preserve_newlines_uses_par() -> None:
    raw = "First line & test\n\nSecond line % 100"
    assert (
        escape_latex(raw, preserve_newlines=True) == r"First line \& test \par Second line \% 100"
    )
    assert escape_latex(raw, preserve_newlines=False) == r"First line \& test Second line \% 100"


@pytest.mark.parametrize(
    "url",
    [
        "https://example.com",
        "https://github.com/user/repo?tab=stars",
        "http://example.org/path",
        "mailto:alice@example.com",
    ],
)
def test_validate_url_allows_safe_schemes(url: str) -> None:
    assert validate_url(url) == url
    escaped = escape_latex_url(url)
    assert escaped is not None


@pytest.mark.parametrize(
    "bad_url",
    [
        "",
        "javascript:alert(1)",
        "JAVASCRIPT:alert(1)",
        "data:text/html,<script>alert(1)</script>",
        "file:///etc/passwd",
        "vbscript:msgbox(1)",
        "ftp://example.com/file",
        "/relative/path",
        "https://example.com/\n\\write18{id}",
        r"https://example.com/\input{/etc/passwd}",
        "mailto:not-an-email",
    ],
)
def test_validate_url_rejects_unsafe_or_malformed_urls(bad_url: str) -> None:
    assert validate_url(bad_url) is None
    assert escape_latex_url(bad_url) is None


def test_escape_latex_url_escapes_tex_specials_in_path() -> None:
    escaped = escape_latex_url("https://example.com/a%b#c{d}~e^f")
    assert escaped == r"https://example.com/a\%b\#c\%7Bd\%7D\%7Ee\%5Ef"


def test_sanitize_hex_color() -> None:
    assert sanitize_hex_color("#0f766e") == "0F766E"
    with pytest.raises(ValueError):
        sanitize_hex_color("red")
    with pytest.raises(ValueError):
        sanitize_hex_color("#12345")
