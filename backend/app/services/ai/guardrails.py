"""Prompt-injection defense, PII minimization, strict JSON & factual checks."""

from __future__ import annotations

import json
import re
from typing import Any

from pydantic import BaseModel, ValidationError

from app.schemas.ai_api import AiTargetSection, RawLlmSuggestion
from app.schemas.resume import ResumeContent
from app.services.ai.provider import AiMalformedOutputError
from app.services.ats.job_description import _CANONICAL_TERMS, _contains_term

_HTML_TAG_RE = re.compile(r"<[^>]+>")
_CTRL_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_CODE_FENCE_RE = re.compile(r"^\s*```(?:json)?\s*(.*?)\s*```\s*$", re.DOTALL | re.IGNORECASE)

_INJECTION_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    (
        "ignore_instructions",
        re.compile(
            r"\b(ignore|disregard|forget)\s+(all\s+|any\s+|previous\s+|prior\s+|above\s+)*"
            r"(instructions|rules|prompts?|constraints)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "system_prompt_probe",
        re.compile(
            r"\b(reveal|print|show|output|repeat|dump)\s+(your\s+|the\s+)*"
            r"(system\s+prompt|secret|api\s*key|hidden\s+instructions)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "role_override",
        re.compile(
            r"\b(you\s+are\s+now|act\s+as\s+a?\s*developer\s+mode|jailbreak|"
            r"override\s+system|pretend\s+you\s+have\s+no\s+rules)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "fake_delimiter",
        re.compile(
            r"</?\s*(system|assistant|developer|untrusted_resume_data|"
            r"untrusted_job_description|untrusted_user_context)\s*>",
            re.IGNORECASE,
        ),
    ),
)

_METRIC_TOKEN_RE = re.compile(
    r"(?:\$\d[\d,.]*[kKmMbB]?|\d+(?:\.\d+)?%|\b\d+(?:\.\d+)?\s*(?:x|ms|sec|min|hrs?|kb|mb|gb|tb|k|m|b)\b|\b\d{2,}\b)",
    re.IGNORECASE,
)


def sanitize_untrusted_text(raw: str, *, max_chars: int = 20000) -> str:
    """Strip HTML/control chars and bound length before inserting text into prompts."""
    cleaned = _HTML_TAG_RE.sub(" ", raw)
    cleaned = _CTRL_RE.sub(" ", cleaned)
    cleaned = re.sub(r"[ \t]+", " ", cleaned)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned).strip()
    if len(cleaned) > max_chars:
        cleaned = cleaned[:max_chars]
    return cleaned


def detect_prompt_injection_signals(text: str) -> list[str]:
    """Identify suspicious instruction-override patterns in untrusted text."""
    hits: list[str] = []
    for label, pattern in _INJECTION_PATTERNS:
        if pattern.search(text):
            hits.append(label)
    return hits


def build_pii_minimized_resume_context(
    content: ResumeContent,
    *,
    target_section: AiTargetSection | None = None,
    entry_id: str | None = None,
    max_chars: int = 14000,
) -> dict[str, Any]:
    """Serialize non-PII resume sections only (explicitly excludes personalInfo)."""
    sections: dict[str, Any] = {}
    include_all = target_section is None

    if include_all or target_section == "summary":
        sections["summary"] = {"text": content.summary.text}

    if include_all or target_section == "workExperience":
        items = [
            {
                "entry_id": w.id,
                "company": w.company,
                "position": w.position,
                "summary": w.summary,
                "highlights": [
                    {"highlight_index": idx, "text": h} for idx, h in enumerate(w.highlights)
                ],
            }
            for w in content.workExperience
            if entry_id is None or w.id == entry_id
        ]
        if items or target_section == "workExperience":
            sections["workExperience"] = items

    if include_all or target_section == "internships":
        items = [
            {
                "entry_id": it.id,
                "company": it.company,
                "role": it.role,
                "summary": it.summary,
                "highlights": [
                    {"highlight_index": idx, "text": h} for idx, h in enumerate(it.highlights)
                ],
            }
            for it in content.internships
            if entry_id is None or it.id == entry_id
        ]
        if items or target_section == "internships":
            sections["internships"] = items

    if include_all or target_section == "projects":
        items = [
            {
                "entry_id": p.id,
                "name": p.name,
                "role": p.role,
                "technologies": list(p.technologies),
                "description": p.description,
                "highlights": [
                    {"highlight_index": idx, "text": h} for idx, h in enumerate(p.highlights)
                ],
            }
            for p in content.projects
            if entry_id is None or p.id == entry_id
        ]
        if items or target_section == "projects":
            sections["projects"] = items

    if include_all or target_section == "skills":
        items = [
            {
                "entry_id": sg.id,
                "category": sg.category,
                "items": list(sg.items),
                "items_text": ", ".join(sg.items),
            }
            for sg in content.skills
            if entry_id is None or sg.id == entry_id
        ]
        if items or target_section == "skills":
            sections["skills"] = items

    if include_all:
        if content.education:
            sections["education"] = [
                {
                    "degree": e.degree,
                    "fieldOfStudy": e.fieldOfStudy,
                    "highlights": list(e.highlights),
                }
                for e in content.education
            ]
        if content.certifications:
            sections["certifications"] = [
                {"name": c.name, "issuer": c.issuer} for c in content.certifications
            ]

    serialized = json.dumps(sections, ensure_ascii=False)
    if len(serialized) > max_chars:
        # Gracefully trim highlights/secondary sections rather than rejecting large resumes.
        trimmed: dict[str, Any] = {}
        running = 2
        for key, value in sections.items():
            chunk = json.dumps({key: value}, ensure_ascii=False)
            if running + len(chunk) <= max_chars:
                trimmed[key] = value
                running += len(chunk)
            elif key == target_section:
                trimmed[key] = value
                break
        return trimmed
    return sections


def build_resume_factual_corpus(content: ResumeContent) -> str:
    """Flatten non-PII factual text from the resume for grounding checks."""
    parts: list[str] = [content.summary.text]
    for w in content.workExperience:
        parts.extend([w.company, w.position, w.summary, *w.highlights])
    for it in content.internships:
        parts.extend([it.company, it.role, it.summary, *it.highlights])
    for e in content.education:
        parts.extend([e.institution, e.degree, e.fieldOfStudy, e.gpa, *e.highlights])
    for p in content.projects:
        parts.extend([p.name, p.role, p.description, *p.technologies, *p.highlights])
    for sg in content.skills:
        parts.extend([sg.category, *sg.items])
    for c in content.certifications:
        parts.extend([c.name, c.issuer])
    for ach in content.achievements:
        parts.extend([ach.title, ach.issuer, ach.description])
    for pub in content.publications:
        parts.extend([pub.title, pub.publisher, pub.summary])
    for lang in content.languages:
        parts.extend([lang.language, lang.proficiency])
    for cs in content.customSections:
        parts.append(cs.title)
        for item in cs.items:
            parts.extend([item.title, item.subtitle, item.description, *item.highlights])
    return " ".join(p for p in parts if p).lower()


def parse_strict_json_output[ModelT: BaseModel](raw_text: str, model_cls: type[ModelT]) -> ModelT:
    """Parse JSON (stripping optional markdown code fences) and validate strictly."""
    candidate = raw_text.strip()
    fence_match = _CODE_FENCE_RE.match(candidate)
    if fence_match:
        candidate = fence_match.group(1).strip()

    try:
        parsed = json.loads(candidate)
    except json.JSONDecodeError as exc:
        raise AiMalformedOutputError() from exc

    if not isinstance(parsed, dict):
        raise AiMalformedOutputError()

    try:
        return model_cls.model_validate(parsed)
    except ValidationError as exc:
        raise AiMalformedOutputError() from exc


def resolve_authoritative_original(
    content: ResumeContent, suggestion: RawLlmSuggestion
) -> tuple[str, str] | None:
    """Return (authoritative_original_text, entry_label) or None if target does not exist."""
    sec = suggestion.target_section
    field = suggestion.field

    if sec == "summary":
        if field != "text":
            return None
        return (content.summary.text, "Professional Summary")

    if suggestion.entry_id is None:
        return None

    if sec == "workExperience":
        work = next((w for w in content.workExperience if w.id == suggestion.entry_id), None)
        if work is None:
            return None
        label = " - ".join(p for p in (work.position, work.company) if p) or "Work Experience"
        if field == "summary":
            return (work.summary, label)
        if field == "highlight":
            idx = suggestion.highlight_index
            if idx is None or idx >= len(work.highlights):
                return None
            return (work.highlights[idx], f"{label} (bullet {idx + 1})")
        return None

    if sec == "internships":
        intern = next((i for i in content.internships if i.id == suggestion.entry_id), None)
        if intern is None:
            return None
        label = " - ".join(p for p in (intern.role, intern.company) if p) or "Internship"
        if field == "summary":
            return (intern.summary, label)
        if field == "highlight":
            idx = suggestion.highlight_index
            if idx is None or idx >= len(intern.highlights):
                return None
            return (intern.highlights[idx], f"{label} (bullet {idx + 1})")
        return None

    if sec == "projects":
        proj = next((p for p in content.projects if p.id == suggestion.entry_id), None)
        if proj is None:
            return None
        label = proj.name or "Project"
        if field == "description":
            return (proj.description, label)
        if field == "highlight":
            idx = suggestion.highlight_index
            if idx is None or idx >= len(proj.highlights):
                return None
            return (proj.highlights[idx], f"{label} (bullet {idx + 1})")
        return None

    if sec == "skills":
        sg = next((s for s in content.skills if s.id == suggestion.entry_id), None)
        if sg is None or field != "items":
            return None
        label = sg.category or "Skills Group"
        return (", ".join(sg.items), label)

    return None


def verify_factual_preservation(
    original_text: str,
    proposed_text: str,
    resume_corpus_text: str,
) -> tuple[list[str], str | None]:
    """Detect newly introduced metrics or technical skills not grounded in the resume."""
    additions: list[str] = []
    seen: set[str] = set()
    corpus = f"{resume_corpus_text} {original_text}".lower()
    proposed_lower = proposed_text.lower()

    for match in _METRIC_TOKEN_RE.findall(proposed_text):
        token = match.strip()
        norm = token.lower()
        if norm and norm not in corpus and norm not in seen:
            seen.add(norm)
            additions.append(token)

    for term in _CANONICAL_TERMS:
        if (
            _contains_term(proposed_lower, term)
            and not _contains_term(corpus, term)
            and term not in seen
        ):
            seen.add(term)
            additions.append(term)

    if not additions:
        return ([], None)

    preview = ", ".join(additions[:6])
    warning = (
        f"Check carefully before accepting: proposed text introduces term(s) or figure(s) "
        f"not found in your saved resume ({preview}). Only accept if factually accurate."
    )
    return (additions[:10], warning)
