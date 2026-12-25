"""Deterministic job description keyword & terminology comparison."""

from __future__ import annotations

import re
from collections import Counter

from app.schemas.ats_api import AtsFinding, JobDescriptionComparison, RelatedKeywordMatch
from app.schemas.resume import ResumeContent

_HTML_TAG_RE = re.compile(r"<[^>]+>")
_CTRL_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_TOKEN_RE = re.compile(r"[a-zA-Z0-9][a-zA-Z0-9.+#/-]*")
_YEARS_EXP_RE = re.compile(r"\b(\d+)\+?\s*(?:-\s*\d+\s*)?years?\s+(?:of\s+)?experience\b", re.I)

# Curated technical, cloud, data, and engineering methodology terms.
_CANONICAL_TERMS: tuple[str, ...] = (
    "python",
    "typescript",
    "javascript",
    "java",
    "c++",
    "c#",
    "go",
    "golang",
    "rust",
    "ruby",
    "php",
    "kotlin",
    "swift",
    "scala",
    "sql",
    "react",
    "next.js",
    "vue",
    "angular",
    "svelte",
    "node.js",
    "express",
    "fastapi",
    "django",
    "flask",
    "spring boot",
    "graphql",
    "rest api",
    "grpc",
    "html",
    "css",
    "tailwind",
    "postgresql",
    "mysql",
    "sqlite",
    "mongodb",
    "redis",
    "elasticsearch",
    "dynamodb",
    "cassandra",
    "docker",
    "kubernetes",
    "terraform",
    "ansible",
    "helm",
    "aws",
    "gcp",
    "azure",
    "linux",
    "nginx",
    "ci/cd",
    "github actions",
    "gitlab ci",
    "jenkins",
    "git",
    "microservices",
    "distributed systems",
    "event-driven",
    "kafka",
    "rabbitmq",
    "celery",
    "machine learning",
    "deep learning",
    "nlp",
    "computer vision",
    "pytorch",
    "tensorflow",
    "scikit-learn",
    "pandas",
    "numpy",
    "data engineering",
    "etl",
    "airflow",
    "spark",
    "dbt",
    "snowflake",
    "bigquery",
    "observability",
    "prometheus",
    "grafana",
    "opentelemetry",
    "datadog",
    "unit testing",
    "integration testing",
    "end-to-end testing",
    "pytest",
    "jest",
    "vitest",
    "playwright",
    "cypress",
    "security",
    "oauth",
    "jwt",
    "rbac",
    "owasp",
    "tls",
    "agile",
    "scrum",
    "system design",
    "accessibility",
    "wcag",
    "internationalization",
    "latency",
    "scalability",
    "reliability",
    "product management",
    "stakeholder management",
    "mentorship",
    "code review",
    "technical writing",
)

# Bidirectional related/alias terms. Always reported separately from exact matches.
_RELATED_ALIASES: dict[str, tuple[tuple[str, str], ...]] = {
    "postgresql": (("postgres", "common abbreviation"), ("psql", "CLI/alias")),
    "postgres": (("postgresql", "full name"),),
    "kubernetes": (("k8s", "common abbreviation"),),
    "k8s": (("kubernetes", "full name"),),
    "typescript": (("ts", "common abbreviation"),),
    "javascript": (("js", "common abbreviation"), ("ecmascript", "standard name")),
    "aws": (("amazon web services", "full name"),),
    "amazon web services": (("aws", "common abbreviation"),),
    "gcp": (("google cloud", "full name"), ("google cloud platform", "full name")),
    "google cloud": (("gcp", "common abbreviation"),),
    "azure": (("microsoft azure", "full name"),),
    "ci/cd": (
        ("continuous integration", "component practice"),
        ("continuous delivery", "component practice"),
        ("github actions", "CI/CD tool"),
        ("gitlab ci", "CI/CD tool"),
        ("jenkins", "CI/CD tool"),
    ),
    "react": (("reactjs", "alias"), ("react.js", "alias"), ("next.js", "React framework")),
    "node.js": (("nodejs", "alias"), ("node", "common abbreviation")),
    "next.js": (("nextjs", "alias"),),
    "go": (("golang", "alias"),),
    "golang": (("go", "alias"),),
    "docker": (("containers", "related concept"), ("containerization", "related concept")),
    "rest api": (
        ("restful", "related phrasing"),
        ("rest apis", "plural form"),
        ("rest", "short form"),
    ),
    "machine learning": (("ml", "common abbreviation"),),
    "deep learning": (("neural networks", "related concept"),),
    "nlp": (("natural language processing", "full name"),),
    "natural language processing": (("nlp", "common abbreviation"),),
    "end-to-end testing": (
        ("e2e", "common abbreviation"),
        ("playwright", "E2E tool"),
        ("cypress", "E2E tool"),
    ),
    "observability": (
        ("monitoring", "related concept"),
        ("prometheus", "tool"),
        ("grafana", "tool"),
    ),
    "terraform": (("infrastructure as code", "category"), ("iac", "abbreviation")),
    "accessibility": (("a11y", "common abbreviation"), ("wcag", "standard")),
}

_STOPWORDS: frozenset[str] = frozenset(
    {
        "about",
        "above",
        "across",
        "after",
        "again",
        "against",
        "ability",
        "all",
        "also",
        "always",
        "among",
        "and",
        "any",
        "apply",
        "are",
        "around",
        "benefits",
        "being",
        "between",
        "both",
        "build",
        "building",
        "candidate",
        "collaborate",
        "collaboration",
        "comfortable",
        "communication",
        "company",
        "compensation",
        "competitive",
        "cross-functional",
        "culture",
        "day",
        "deliver",
        "delivery",
        "department",
        "description",
        "develop",
        "developing",
        "development",
        "diversity",
        "drive",
        "duties",
        "education",
        "effective",
        "employee",
        "employment",
        "engineer",
        "engineering",
        "ensure",
        "environment",
        "equal",
        "equity",
        "equivalent",
        "excellent",
        "experience",
        "experienced",
        "familiarity",
        "fast-paced",
        "features",
        "following",
        "from",
        "full-time",
        "great",
        "growth",
        "hands-on",
        "have",
        "having",
        "help",
        "high",
        "hiring",
        "hybrid",
        "ideal",
        "impact",
        "improve",
        "including",
        "inclusion",
        "individual",
        "industry",
        "into",
        "job",
        "join",
        "knowledge",
        "language",
        "large",
        "lead",
        "leading",
        "learning",
        "level",
        "life",
        "like",
        "looking",
        "maintain",
        "make",
        "manage",
        "management",
        "manager",
        "minimum",
        "mission",
        "modern",
        "more",
        "most",
        "must",
        "need",
        "needed",
        "new",
        "next",
        "nice",
        "not",
        "office",
        "onboarding",
        "only",
        "opportunity",
        "opportunities",
        "optional",
        "organization",
        "other",
        "our",
        "own",
        "ownership",
        "paid",
        "part",
        "partner",
        "passion",
        "people",
        "performance",
        "platform",
        "plus",
        "position",
        "preferred",
        "prior",
        "problem",
        "problems",
        "process",
        "product",
        "products",
        "proficiency",
        "program",
        "project",
        "projects",
        "proven",
        "qualifications",
        "qualified",
        "quality",
        "range",
        "real",
        "related",
        "relevant",
        "remote",
        "required",
        "requirements",
        "requires",
        "responsibilities",
        "responsibility",
        "results",
        "role",
        "salary",
        "scale",
        "seeking",
        "senior",
        "services",
        "share",
        "skills",
        "software",
        "solutions",
        "some",
        "staff",
        "standards",
        "status",
        "strong",
        "success",
        "successful",
        "support",
        "system",
        "systems",
        "team",
        "teams",
        "technical",
        "technologies",
        "technology",
        "that",
        "the",
        "their",
        "them",
        "then",
        "this",
        "through",
        "time",
        "together",
        "tools",
        "track",
        "understand",
        "understanding",
        "until",
        "using",
        "vacation",
        "value",
        "values",
        "various",
        "well",
        "what",
        "when",
        "where",
        "which",
        "while",
        "who",
        "will",
        "with",
        "within",
        "without",
        "work",
        "working",
        "world",
        "would",
        "write",
        "writing",
        "written",
        "years",
        "you",
        "your",
    }
)


def sanitize_job_description(raw: str) -> str:
    cleaned = _HTML_TAG_RE.sub(" ", raw)
    cleaned = _CTRL_RE.sub(" ", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


def _flatten_resume_text(content: ResumeContent, pdf_text: str | None) -> str:
    parts: list[str] = [
        content.personalInfo.headline,
        content.summary.text,
    ]
    for work in content.workExperience:
        parts.extend([work.company, work.position, work.summary, *work.highlights])
    for intern in content.internships:
        parts.extend([intern.company, intern.role, intern.summary, *intern.highlights])
    for edu in content.education:
        parts.extend([edu.institution, edu.degree, edu.fieldOfStudy, *edu.highlights])
    for proj in content.projects:
        parts.extend([proj.name, proj.role, proj.description, *proj.technologies, *proj.highlights])
    for sg in content.skills:
        parts.extend([sg.category, *sg.items])
    for cert in content.certifications:
        parts.extend([cert.name, cert.issuer])
    for pub in content.publications:
        parts.extend([pub.title, pub.publisher, pub.summary])
    for ach in content.achievements:
        parts.extend([ach.title, ach.description])
    for cs in content.customSections:
        parts.append(cs.title)
        for item in cs.items:
            parts.extend([item.title, item.subtitle, item.description, *item.highlights])
    if pdf_text:
        parts.append(pdf_text)
    return " ".join(p for p in parts if p).lower()


def _contains_term(haystack: str, term: str) -> bool:
    escaped = re.escape(term.lower())
    pattern = rf"(?<![A-Za-z0-9]){escaped}(?![A-Za-z0-9])"
    return re.search(pattern, haystack) is not None


def _extract_jd_terms(jd_lower: str) -> list[str]:
    extracted: list[str] = []
    seen: set[str] = set()

    for term in _CANONICAL_TERMS:
        if _contains_term(jd_lower, term) and term not in seen:
            seen.add(term)
            extracted.append(term)

    # Also check alias keys appearing directly in the JD.
    for alias in _RELATED_ALIASES:
        if _contains_term(jd_lower, alias) and alias not in seen:
            seen.add(alias)
            extracted.append(alias)

    # Supplement with recurring meaningful domain tokens if taxonomy yielded few terms.
    if len(extracted) < 12:
        tokens = _TOKEN_RE.findall(jd_lower)
        counts: Counter[str] = Counter()
        for tok in tokens:
            t = tok.strip(".,;:()[]{}")
            if len(t) < 4 or t.isdigit() or t in _STOPWORDS:
                continue
            counts[t] += 1
        for tok, count in counts.most_common(15):
            if count >= 2 and tok not in seen:
                seen.add(tok)
                extracted.append(tok)
            if len(extracted) >= 30:
                break

    return extracted[:40]


def _extract_qualification_notes(jd_text: str) -> list[str]:
    notes: list[str] = []
    lower = jd_text.lower()
    m = _YEARS_EXP_RE.search(jd_text)
    if m:
        notes.append(f"Mentions {m.group(1)}+ years of experience (verify against your timeline).")
    if re.search(r"\b(bachelor'?s?|b\.s\.|b\.sc|bs degree)\b", lower):
        notes.append("References a Bachelor's degree or equivalent qualification.")
    if re.search(r"\b(master'?s?|m\.s\.|m\.sc|ms degree)\b", lower):
        notes.append("References a Master's degree (check if required or preferred).")
    if re.search(r"\b(ph\.?d|doctorate)\b", lower):
        notes.append("References a PhD / doctorate.")
    if "security clearance" in lower:
        notes.append("Mentions security clearance requirements.")
    return notes


def compare_job_description(
    content: ResumeContent,
    raw_jd: str,
    *,
    pdf_text: str | None = None,
) -> tuple[JobDescriptionComparison, list[AtsFinding]]:
    """Deterministically compare a sanitized JD against resume content."""
    jd_clean = sanitize_job_description(raw_jd)
    jd_lower = jd_clean.lower()
    resume_haystack = _flatten_resume_text(content, pdf_text)

    jd_terms = _extract_jd_terms(jd_lower)
    exact_matches: list[str] = []
    related_matches: list[RelatedKeywordMatch] = []
    missing_keywords: list[str] = []

    for term in jd_terms:
        if _contains_term(resume_haystack, term):
            exact_matches.append(term)
            continue

        matched_alias: RelatedKeywordMatch | None = None
        for alias, relationship in _RELATED_ALIASES.get(term, ()):
            if _contains_term(resume_haystack, alias):
                matched_alias = RelatedKeywordMatch(
                    jd_term=term,
                    matched_term=alias,
                    relationship=relationship,
                )
                break
        if matched_alias is not None:
            related_matches.append(matched_alias)
        else:
            missing_keywords.append(term)

    total = len(jd_terms)
    if total == 0:
        coverage = 0
    else:
        weighted = len(exact_matches) * 1.0 + len(related_matches) * 0.6
        coverage = min(100, round((weighted / total) * 100))

    comparison = JobDescriptionComparison(
        jd_excerpt=jd_clean[:220] + ("…" if len(jd_clean) > 220 else ""),
        total_extracted_terms=total,
        exact_matches=exact_matches,
        related_matches=related_matches,
        missing_keywords=missing_keywords[:25],
        qualification_notes=_extract_qualification_notes(jd_clean),
        coverage_percent=coverage,
        guidance_note=(
            "Missing keywords are reviewable gaps — never proof that you lack the qualification. "
            "Only add terms that reflect your genuine experience, and avoid keyword stuffing."
        ),
    )

    findings: list[AtsFinding] = []
    if total == 0:
        findings.append(
            AtsFinding(
                id="jd-1",
                severity="info",
                category="job_description",
                code="JD_NO_TERMS_EXTRACTED",
                title="Few recognizable skills extracted from job description",
                explanation=(
                    "The pasted text did not contain enough recognizable technical or domain "
                    "terms for a reliable keyword comparison."
                ),
                suggestion="Paste the full requirements and responsibilities sections of the JD.",
                section="skills",
            )
        )
    elif missing_keywords:
        top_missing = ", ".join(missing_keywords[:8])
        findings.append(
            AtsFinding(
                id="jd-1",
                severity="warning" if coverage < 50 else "info",
                category="job_description",
                code="JD_REVIEWABLE_GAPS",
                title=f"{len(missing_keywords)} job-description terms not found verbatim",
                explanation=(
                    f"Terms such as {top_missing} were not detected in your saved resume. "
                    "This does not mean you lack the skill — you may have phrased it differently "
                    "or omitted it."
                ),
                suggestion=(
                    "Review each missing term honestly and only reflect experience you actually "
                    "have. Never keyword-stuff your resume."
                ),
                section="skills",
                evidence=top_missing,
            )
        )
    elif total > 0:
        findings.append(
            AtsFinding(
                id="jd-1",
                severity="info",
                category="job_description",
                code="JD_STRONG_ALIGNMENT",
                title="All extracted job-description terms are represented",
                explanation=(
                    f"Every extracted term ({len(exact_matches)} exact, {len(related_matches)} "
                    "related) appears in your resume."
                ),
                suggestion="Ensure matching skills are supported by concrete experience bullets.",
                section="skills",
            )
        )

    return (comparison, findings)
