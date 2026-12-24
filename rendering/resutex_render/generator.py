"""Jinja2 LaTeX source generator using TeX-safe delimiters and pre-escaped contexts."""

from __future__ import annotations

from typing import Any

from jinja2 import Environment, PackageLoader, StrictUndefined

from resutex_render.escaper import escape_latex, escape_latex_url
from resutex_render.normalizer import SECTION_TITLES, NormalizedResume


def _build_escaped_context(
    normalized: NormalizedResume,
    *,
    strict_fonts: bool = False,
) -> dict[str, Any]:
    """Escape every untrusted user value before Jinja2 ever touches a template."""
    d = normalized.design

    def _esc(val: str) -> str:
        return escape_latex(val, preserve_newlines=False)

    def _esc_para(val: str) -> str:
        return escape_latex(val, preserve_newlines=True)

    def _esc_url(val: str | None) -> str:
        if not val:
            return ""
        return escape_latex_url(val) or ""

    return {
        "strict_fonts": strict_fonts,
        "section_titles": {k: _esc(v) for k, v in SECTION_TITLES.items()},
        "full_name": _esc(normalized.full_name) or "Your Name",
        "headline": _esc(normalized.headline),
        "contacts": [
            {
                "label": _esc(c.label),
                "display": _esc(c.display),
                "href": _esc_url(c.href),
            }
            for c in normalized.contacts
        ],
        "summary_text": _esc_para(normalized.summary_text),
        "education": [
            {
                "institution": _esc(e.institution),
                "subtitle": _esc(e.subtitle),
                "date_range": _esc(e.date_range),
                "location": _esc(e.location),
                "highlights": [_esc(h) for h in e.highlights],
            }
            for e in normalized.education
        ],
        "work_experience": [
            {
                "title": _esc(w.title),
                "company": _esc(w.company),
                "date_range": _esc(w.date_range),
                "location": _esc(w.location),
                "summary": _esc_para(w.summary),
                "highlights": [_esc(h) for h in w.highlights],
            }
            for w in normalized.work_experience
        ],
        "internships": [
            {
                "title": _esc(i.title),
                "company": _esc(i.company),
                "date_range": _esc(i.date_range),
                "location": _esc(i.location),
                "summary": _esc_para(i.summary),
                "highlights": [_esc(h) for h in i.highlights],
            }
            for i in normalized.internships
        ],
        "projects": [
            {
                "name": _esc(p.name),
                "role": _esc(p.role),
                "date_range": _esc(p.date_range),
                "link_display": _esc(p.link_display),
                "link_href": _esc_url(p.link_href),
                "technologies": [_esc(t) for t in p.technologies],
                "description": _esc_para(p.description),
                "highlights": [_esc(h) for h in p.highlights],
            }
            for p in normalized.projects
        ],
        "skills": [
            {
                "category": _esc(g.category),
                "entries": [_esc(it) for it in g.items],
            }
            for g in normalized.skills
        ],
        "certifications": [
            {
                "name": _esc(c.name),
                "issuer": _esc(c.issuer),
                "issue_date": _esc(c.issue_date),
                "expiration_date": _esc(c.expiration_date),
                "credential_id": _esc(c.credential_id),
                "href": _esc_url(c.href),
            }
            for c in normalized.certifications
        ],
        "achievements": [
            {
                "title": _esc(a.title),
                "issuer": _esc(a.issuer),
                "date": _esc(a.date),
                "description": _esc_para(a.description),
            }
            for a in normalized.achievements
        ],
        "publications": [
            {
                "title": _esc(pub.title),
                "publisher": _esc(pub.publisher),
                "release_date": _esc(pub.release_date),
                "authors": [_esc(a) for a in pub.authors],
                "summary": _esc_para(pub.summary),
                "href": _esc_url(pub.href),
            }
            for pub in normalized.publications
        ],
        "languages": [
            {
                "language": _esc(lang.language),
                "proficiency": _esc(lang.proficiency),
            }
            for lang in normalized.languages
        ],
        "custom_sections": [
            {
                "title": _esc(cs.title),
                "entries": [
                    {
                        "title": _esc(it.title),
                        "subtitle": _esc(it.subtitle),
                        "date_range": _esc(it.date_range),
                        "location": _esc(it.location),
                        "href": _esc_url(it.href),
                        "description": _esc_para(it.description),
                        "highlights": [_esc(h) for h in it.highlights],
                    }
                    for it in cs.items
                ],
            }
            for cs in normalized.custom_sections
        ],
        "visible_sections": list(normalized.visible_sections),
        "sidebar_sections": list(normalized.sidebar_sections),
        "main_sections": list(normalized.main_sections),
        "design": {
            "template_id": d.template_id,
            "template_version": d.template_version,
            "page_size": d.page_size,
            "paper_option": d.paper_option,
            "font_tex_family": d.font_spec.tex_family,
            "font_fallback_family": d.font_spec.fallback_family,
            "font_size_pt": d.font_size_pt,
            "baseline_skip_pt": d.baseline_skip_pt,
            "heading_pt": d.heading_pt,
            "name_pt": d.name_pt,
            "heading_scale": d.heading_scale,
            "line_spacing": d.line_spacing,
            "section_gap_pt": d.section_gap_pt,
            "entry_gap_pt": d.entry_gap_pt,
            "bullet_gap_pt": d.bullet_gap_pt,
            "header_gap_pt": d.header_gap_pt,
            "margin_top_mm": d.margin_top_mm,
            "margin_right_mm": d.margin_right_mm,
            "margin_bottom_mm": d.margin_bottom_mm,
            "margin_left_mm": d.margin_left_mm,
            "primary_hex": d.primary_hex,
            "accent_hex": d.accent_hex,
            "text_hex": d.text_hex,
            "heading_style": d.heading_style,
            "density": d.density,
            "date_format": d.date_format,
            "location_format": d.location_format,
        },
    }


def create_latex_env() -> Environment:
    """Create Jinja2 Environment with TeX-safe custom delimiters."""
    return Environment(
        loader=PackageLoader("resutex_render", "templates"),
        block_start_string=r"\BLOCK{",
        block_end_string="}",
        variable_start_string=r"\VAR{",
        variable_end_string="}",
        comment_start_string=r"\#{",
        comment_end_string="}",
        trim_blocks=True,
        lstrip_blocks=True,
        autoescape=False,
        undefined=StrictUndefined,
        keep_trailing_newline=True,
    )


class LatexGenerator:
    """Renders normalized resume data into XeLaTeX source for any registered template."""

    def __init__(self) -> None:
        self._env = create_latex_env()

    def generate(
        self,
        normalized: NormalizedResume,
        *,
        strict_fonts: bool = False,
    ) -> str:
        template_name = f"{normalized.design.template_id}.tex.j2"
        template = self._env.get_template(template_name)
        context = _build_escaped_context(normalized, strict_fonts=strict_fonts)
        return template.render(**context)
