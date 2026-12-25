"""Deterministic content quality checks (never fabricates metrics or claims)."""

from __future__ import annotations

import re
from collections import Counter

from app.schemas.ats_api import AtsFinding
from app.schemas.resume import ResumeContent

_VAGUE_PHRASES: tuple[str, ...] = (
    "responsible for",
    "worked on",
    "helped with",
    "assisted with",
    "duties included",
    "tasked with",
    "involved in",
    "various tasks",
    "etc.",
    "team player",
    "hard worker",
    "self-starter",
    "go-getter",
)

_FIRST_PERSON_RE = re.compile(r"\b(i|me|my|mine|myself|we|our|ours)\b", re.IGNORECASE)
_METRIC_RE = re.compile(
    r"(\d+%|\$\d+|\€\d+|\£\d+|"
    r"\b\d+(?:\.\d+)?\s*(?:x|ms|s|sec|min|hr|hrs|kb|mb|gb|tb|k|m|b|\+)\b|\b\d{2,}\b)",
    re.IGNORECASE,
)
_WORD_RE = re.compile(r"[A-Za-z0-9]+(?:['-][A-Za-z0-9]+)*")


def _word_count(text: str) -> int:
    return len(_WORD_RE.findall(text))


def run_content_quality_checks(content: ResumeContent) -> list[AtsFinding]:
    """Analyze bullet specificity, verb variety, length, and pronoun usage."""
    findings: list[AtsFinding] = []
    seq = 0

    def add(
        severity: str,
        code: str,
        title: str,
        explanation: str,
        suggestion: str,
        section: str | None = None,
        entry_id: str | None = None,
        evidence: str | None = None,
    ) -> None:
        nonlocal seq
        seq += 1
        findings.append(
            AtsFinding(
                id=f"qual-{seq}",
                severity=severity,
                category="content_quality",
                code=code,
                title=title,
                explanation=explanation,
                suggestion=suggestion,
                section=section,
                entry_id=entry_id,
                evidence=evidence,
            )
        )

    bullets: list[tuple[str, str, str]] = []  # (raw, section, entry_id)
    for work in content.workExperience:
        for h in work.highlights:
            if h.strip():
                bullets.append((h.strip(), "workExperience", work.id))
    for intern in content.internships:
        for h in intern.highlights:
            if h.strip():
                bullets.append((h.strip(), "internships", intern.id))
    for proj in content.projects:
        for h in proj.highlights:
            if h.strip():
                bullets.append((h.strip(), "projects", proj.id))

    # 1. Vague action statements
    vague_hits = 0
    for text, section, entry_id in bullets:
        lower = text.lower()
        for phrase in _VAGUE_PHRASES:
            if phrase in lower:
                vague_hits += 1
                if vague_hits <= 6:
                    add(
                        "warning",
                        "VAGUE_ACTION_PHRASE",
                        f"Weak or vague phrasing ('{phrase}')",
                        "Generic duty statements describe expectations rather than what you "
                        "actually built, changed, or improved.",
                        "Replace with a specific action verb describing your actual contribution.",
                        section=section,
                        entry_id=entry_id,
                        evidence=text[:120],
                    )
                break

    # 2. First-person pronouns
    fp_sections: list[tuple[str, str, str | None]] = []
    if content.summary.text.strip():
        fp_sections.append((content.summary.text.strip(), "summary", None))
    fp_sections.extend(bullets)
    fp_found = 0
    for fp_text, fp_section, fp_entry_id in fp_sections:
        m = _FIRST_PERSON_RE.search(fp_text)
        if m:
            fp_found += 1
            if fp_found <= 3:
                add(
                    "info",
                    "FIRST_PERSON_PRONOUN",
                    f"First-person pronoun ('{m.group(0)}') used",
                    "Standard resume style omits first-person pronouns to stay concise.",
                    "Start directly with a verb or role noun instead of 'I', 'my', or 'we'.",
                    section=fp_section,
                    entry_id=fp_entry_id,
                    evidence=fp_text[:110],
                )

    # 3. Measurable outcomes (never suggest fabricating metrics)
    if len(bullets) >= 3:
        with_metrics = sum(1 for text, _, _ in bullets if _METRIC_RE.search(text))
        ratio = with_metrics / len(bullets)
        if ratio < 0.30:
            add(
                "warning",
                "LOW_QUANTIFIED_IMPACT",
                f"Few bullets include measurable outcomes ({with_metrics}/{len(bullets)})",
                "Concrete numbers (scale, latency, users, revenue, error reduction) help "
                "reviewers understand scope when available.",
                "Add verified metrics where genuinely known — never invent or estimate "
                "fake numbers.",
                section="workExperience",
            )

    # 4. Repeated opening verbs
    openers: Counter[str] = Counter()
    for text, _, _ in bullets:
        words = _WORD_RE.findall(text)
        if words:
            first = words[0].lower()
            if len(first) >= 3:
                openers[first] += 1
    repeated_openers = [(w, c) for w, c in openers.most_common() if c >= 3]
    for verb, count in repeated_openers[:3]:
        add(
            "info",
            "REPEATED_OPENING_VERB",
            f"Opening word '{verb}' is repeated {count} times",
            "Repeating the same starting verb makes adjacent bullets sound monotonous.",
            "Vary your opening action verbs to reflect different types of contribution.",
            section="workExperience",
            evidence=f"'{verb}' x {count}",
        )

    # 5. Bullet length bounds
    long_count = 0
    short_count = 0
    for text, section, entry_id in bullets:
        wc = _word_count(text)
        if wc > 45:
            long_count += 1
            if long_count <= 3:
                add(
                    "info",
                    "LONG_BULLET",
                    f"Overly long bullet ({wc} words)",
                    "Bullets longer than ~45 words are difficult to scan quickly.",
                    "Split into two focused bullets or tighten filler phrases.",
                    section=section,
                    entry_id=entry_id,
                    evidence=text[:110],
                )
        elif wc < 5:
            short_count += 1
            if short_count <= 3:
                add(
                    "info",
                    "SHORT_BULLET",
                    f"Very short bullet ({wc} words)",
                    "Very brief bullets may omit helpful context or outcomes.",
                    "Expand briefly to explain what you did and why it mattered.",
                    section=section,
                    entry_id=entry_id,
                    evidence=text[:80],
                )

    # 6. Summary length bounds
    summary_text = content.summary.text.strip()
    if summary_text:
        swc = _word_count(summary_text)
        if swc < 15:
            add(
                "info",
                "SHORT_SUMMARY",
                f"Professional summary is very short ({swc} words)",
                "A summary under 15 words may not convey your target role or strengths.",
                "Aim for roughly 25-75 clear, factual words.",
                section="summary",
            )
        elif swc > 120:
            add(
                "info",
                "LONG_SUMMARY",
                f"Professional summary is lengthy ({swc} words)",
                "Long summary paragraphs can push core experience below the fold.",
                "Trim to 2-4 concise sentences (roughly 25-75 words).",
                section="summary",
            )

    # 7. Total word count bounds
    parts: list[str] = [content.summary.text]
    for work in content.workExperience:
        parts.extend([work.company, work.position, work.summary, *work.highlights])
    for intern in content.internships:
        parts.extend([intern.company, intern.role, intern.summary, *intern.highlights])
    for edu in content.education:
        parts.extend([edu.institution, edu.degree, edu.fieldOfStudy, *edu.highlights])
    for proj in content.projects:
        parts.extend([proj.name, proj.description, *proj.technologies, *proj.highlights])
    for sg in content.skills:
        parts.extend([sg.category, *sg.items])
    for cert in content.certifications:
        parts.extend([cert.name, cert.issuer])
    for pub in content.publications:
        parts.extend([pub.title, pub.summary])
    for ach in content.achievements:
        parts.extend([ach.title, ach.description])
    for cs in content.customSections:
        parts.append(cs.title)
        for item in cs.items:
            parts.extend([item.title, item.description, *item.highlights])

    total_words = sum(_word_count(p) for p in parts if p)
    has_any_entries = bool(
        content.workExperience
        or content.internships
        or content.projects
        or content.education
        or content.skills
    )
    if has_any_entries and total_words < 120:
        add(
            "warning",
            "SPARSE_CONTENT",
            f"Resume content is sparse ({total_words} words)",
            "Very short resumes may lack enough detail for reviewers or keyword matching.",
            "Expand your existing experience, projects, or education with factual detail.",
            section="workExperience",
        )
    elif total_words > 1100:
        add(
            "info",
            "DENSE_CONTENT",
            f"Resume is quite lengthy ({total_words} words)",
            "Dense resumes above ~1,100 words can dilute focus unless applying for academic "
            "or senior research roles.",
            "Consider prioritizing the most relevant roles and trimming older details.",
            section="workExperience",
        )

    return findings
