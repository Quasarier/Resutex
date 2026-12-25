# Resutex — System Architecture Specification

**Document Type:** Architecture & Engineering Design Specification  
**Status:** Complete — All 10 Phases Implemented (Local Production Verified; Cloud Provisioning Ready)  
**Source Requirements:** [MASTER_AI_AGENT_PROMPTS.md](./MASTER_AI_AGENT_PROMPTS.md)  
**Roadmap & Tracking:** [MASTER_ROADMAP.md](./MASTER_ROADMAP.md)  
**Engineering Rules:** [AGENTS.md](./AGENTS.md)

---

## 1. Architectural Vision & Core Principles

Resutex is a hybrid career-document platform pairing a modern, commercial-grade React workspace with a deterministic, security-isolated LaTeX (XeLaTeX) PDF typesetting engine.

Five non-negotiable architectural invariants govern every component:

1. **Data Independence:** Structured canonical JSON (`resume.v1`) stored in PostgreSQL `JSONB` is the single source of truth. Raw LaTeX or HTML is never persisted as the primary resume record.
2. **Template Independence:** Visual designs and typography settings are stored separately from resume content. Switching templates or editing layout settings must never lose or mutate user content.
3. **Rendering Independence:** The LaTeX compilation engine is an isolated Python package and dedicated worker runtime with zero dependency on FastAPI or React. It must be independently testable via CLI and Pytest.
4. **Defense-in-Depth Security:** Never trust user input. Never execute arbitrary LaTeX. Isolate untrusted compilation outside the API process. Enforce strict row-level ownership authorization on every private resource. Never expose secrets to clients.
5. **No Fake Functionality:** All UI controls, dashboard metrics, previews, analyses, and downloads must connect to genuine, tested implementations.

---

## 2. High-Level System Architecture

```mermaid
flowchart TD
    Browser["Browser Client (React + TypeScript + Vite + PDF.js)"]
    API["Backend API (FastAPI + Pydantic v2 + SQLAlchemy Async)"]
    DB["PostgreSQL (Users, Resumes JSONB, Versions, Jobs)"]
    Redis["Redis (ARQ Queue, Rate Limits, Ephemeral Cache)"]
    Worker["Rendering Worker (ARQ Orchestrator + Isolated Container)"]
    TeX["Sandboxed XeLaTeX Subprocess (Offline TeX Live, No Network)"]
    Storage["Object Storage (Local FS in Dev / S3 or R2 in Prod)"]
    LLM["External OpenAI-Compatible LLM API"]

    Browser -->|"HTTPS REST / Cookies"| API
    API -->|"Async SQL (asyncpg)"| DB
    API -->|"Enqueue Jobs / Rate Limit"| Redis
    API -->|"Fetch/Stream Validated PDF"| Storage
    API -->|"Server-Side Proxy (Phase 8)"| LLM
    Redis -->|"Dequeue Render Job"| Worker
    Worker -->|"Update Job Status"| DB
    Worker -->|"Spawn Restricted Subprocess"| TeX
    TeX -->|"Validated PDF Output"| Worker
    Worker -->|"Store PDF Artifact"| Storage
```

### Core Request Flows

1. **Auth & Autosave Flow:** Browser submits credentials or debounced JSON edits → FastAPI validates via Pydantic v2 → enforces JWT/session & `user_id` ownership → checks `revision` for optimistic concurrency → writes to PostgreSQL `JSONB` → returns updated `revision` and timestamp.
2. **Async PDF Rendering & Caching Flow:** Browser requests `POST /api/render` → FastAPI computes SHA-256 `input_hash` (`content + design + template_version + compiler_version`) → returns cached completed job immediately on hit; otherwise inserts `render_jobs` (`queued`) and enqueues to Redis/ARQ → worker renders `.tex.j2` with strict escaping, runs sandboxed XeLaTeX subprocess, validates PDF, uploads PDF to storage, marks job `completed` → browser fetches PDF via `GET /api/render/{job_id}/download` and renders via PDF.js.
3. **ATS Analysis Flow (Phase 7):** FastAPI retrieves the compiled PDF artifact + structured JSON → runs read-only layout/text extraction, structural checks, and optional JD keyword comparison → returns structured findings linked to resume sections.
4. **AI Assistant Flow (Phase 8):** FastAPI proxies structured field context + anti-hallucination system prompts to the configured OpenAI-compatible provider → validates JSON response → logs token metrics (no raw PII) → returns side-by-side proposals requiring explicit user acceptance in React.

---

## 3. Technology Stack Evaluation

| Layer | Proposed Stack | Assessment | Key Risks & Required Guardrails |
| :--- | :--- | :--- | :--- |
| **Frontend** | React, TypeScript (strict), Vite, Tailwind CSS, `shadcn/ui`, React Router, Zustand, TanStack Query, React Hook Form, Zod, PDF.js, `dnd-kit` | **Strong fit.** Cohesive, fast, well-supported ecosystem matching Reactive Resume-style UX. | Enforce strict state ownership: **TanStack Query** = server cache; **Zustand** = ephemeral UI state (active section, zoom, preview mode); **RHF** = active form state. Lazy-load PDF.js and configure its worker explicitly for Vite builds. |
| **Backend** | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0 Async, Alembic, PostgreSQL (`asyncpg`) | **Strong fit.** Shares Python ecosystem with rendering, ATS extraction, and AI services; `JSONB` handles evolving resume schemas cleanly. | Use `uv` for deterministic lockfiles. Pair async SQLAlchemy with explicit `revision` concurrency checks and UUID PKs. Never block the event loop with CPU-bound PDF/LaTeX work. |
| **LaTeX Compiler** | XeLaTeX (primary), Tectonic (evaluated alternative) | **Strong fit.** XeLaTeX gives mature Unicode/OpenType (`fontspec`) support and deterministic offline builds. | **Tectonic caveat:** Downloads TeX bundles over the network at runtime unless pre-cached offline — conflicts with zero-network sandbox policy unless carefully baked into the image. Benchmark Tectonic behind a `CompilerBackend` interface in Phase 5; keep **XeLaTeX + offline slim TeX Live** as primary. |
| **PDF Inspection** | `pypdf` + `pdfplumber` + `pypdfium2` (approved) | **Approved permissive stack.** Replaces `PyMuPDF` (`fitz`) to avoid AGPLv3 copyleft obligations. | Use `pypdf` for PDF operations, `pdfplumber` for text and layout extraction, and `pypdfium2` where additional PDF rendering/inspection is required. Keep dependencies modular and verify licenses before Phase 5/7. |
| **Queue & Cache** | Redis + `ARQ` (approved) | **Approved.** Lightweight native-asyncio job queue with clean FastAPI integration, retries, and low ops overhead compared to Celery. | Store durable job state in PostgreSQL (`render_jobs`), not solely in Redis, with retry handling, job status tracking, and failure recovery. |
| **Infrastructure** | Docker, Docker Compose, Vercel (FE), Render (BE + Worker), Managed PG, Redis, S3/R2 | **Finalized (Phase 10).** | **Auth domain topology finalized:** Vercel same-origin `/api/*` rewrite proxy is the recommended default (first-party `HttpOnly; Secure; SameSite=Lax` cookies, blank `COOKIE_DOMAIN`); optional shared parent-domain subdomain (`COOKIE_DOMAIN=.example.com`) remains supported via env config. Render workers cannot run Docker-in-Docker; OS/process-level sandboxing runs inside the dedicated non-root worker container. Private `S3ArtifactStorage` (Cloudflare R2 / AWS S3) preserves the `ArtifactStorage` protocol alongside `LocalFileStorage`. |

### Observed Local Host Constraints
Inspection of the Windows development host confirmed:
- Available: `node` v24.19.0, `npm` 11.17.0, `python` 3.12.10, `uv` 0.12.5, `docker` 29.10.1, `Docker Compose` v5.8.1, `git`.
- Local Windows service `postgresql-x64-17` occupies port `5432`; existing host Docker containers (`eventpulse-postgres-1`, `eventpulse-redis-1`) occupy `5433` and `6379`.
- Not installed natively: `pnpm`, `xelatex`, `pdflatex`, `tectonic`, `psql`.
- **Architectural consequence:** Use **`npm`** (frontend) and **`uv`** (backend/rendering) — do **not** introduce `pnpm`. Map Docker Compose PostgreSQL host port to `${POSTGRES_HOST_PORT:-5434}:5432` (and plan Redis host port `${REDIS_HOST_PORT:-6380}:6379` in Phase 6) to avoid collisions, and run PostgreSQL, Redis, and the Linux TeX Live rendering worker inside Docker containers.

---

## 4. Monorepo Structure & Component Boundaries

```text
Resutex/
├── AGENTS.md                       # Repository engineering rules
├── MASTER_AI_AGENT_PROMPTS.md      # Read-only product specification
├── MASTER_ROADMAP.md               # Authoritative progress tracker
├── ARCHITECTURE.md                 # This document
├── README.md                       # Product overview & quickstart (Phase 1+)
├── .env.example                    # Template env vars (no secrets)
├── .gitignore
├── shared/                         # Framework-agnostic contracts (zero deps)
│   ├── schemas/
│   │   └── resume.v1.schema.json   # Canonical JSON Schema Draft 2020-12
│   ├── templates/
│   │   └── registry.json           # Template IDs, metadata & design bounds
│   └── fixtures/                   # Shared valid/invalid parity test payloads
├── frontend/                       # React + Vite + Strict TS SPA
│   ├── src/
│   │   ├── app/                    # Router, providers, app shell
│   │   ├── features/               # Domain modules (auth, dashboard, editor, templates, preview, ats, ai)
│   │   ├── components/ui/          # shadcn/ui primitives
│   │   ├── lib/                    # API client, Zod schemas, utils
│   │   └── stores/                 # Zustand ephemeral UI stores
│   └── tests/                      # Vitest + RTL + Playwright E2E
├── backend/                        # FastAPI HTTP service
│   ├── app/
│   │   ├── api/v1/                 # Thin route handlers (no business/TeX logic)
│   │   ├── core/                   # Config, security, logging, errors, rate limits
│   │   ├── db/                     # SQLAlchemy engine, base, models, Alembic
│   │   ├── schemas/                # Pydantic v2 request/response/resume models
│   │   ├── services/               # Auth, resume, version, render queue, ATS, AI, storage
│   │   └── main.py
│   └── tests/                      # Pytest unit & integration suites
├── rendering/                      # Standalone LaTeX rendering engine & worker
│   ├── resutex_render/
│   │   ├── registry.py             # Reads shared/templates/registry.json
│   │   ├── normalizer.py           # Canonical data normalization
│   │   ├── escaper.py              # Strict LaTeX escaper & URL sanitizer
│   │   ├── generator.py            # Jinja2 (.tex.j2) source builder
│   │   ├── compilers/              # CompilerBackend ABC + xelatex.py (+ tectonic.py eval)
│   │   ├── validator.py            # PDF validity, text, font & field checks
│   │   ├── diagnostics.py          # Sanitized error classification
│   │   ├── templates/              # 6 distinct .tex.j2 templates + shared macros
│   │   └── worker.py               # ARQ worker entrypoint
│   └── tests/                      # Escaping, injection & PDF regression suite
├── infrastructure/
│   ├── docker/                     # Dockerfiles (frontend, backend, rendering-worker)
│   ├── docker-compose.yml          # Local orchestration
│   └── tex/                        # Restricted texmf.cnf & font manifest
└── docs/
    ├── API.md
    ├── DATABASE.md
    ├── RENDERING_ENGINE.md
    └── SECURITY.md
```

### Strict Dependency Matrix

| Module | May Depend On | Must NOT Depend On |
| :--- | :--- | :--- |
| `shared/` | Nothing | `frontend/`, `backend/`, `rendering/` |
| `frontend/` | `shared/`, Backend HTTP API | `backend/` code, `rendering/`, PostgreSQL, Redis, LLM keys |
| `backend/` | `shared/`, PostgreSQL, Redis, Storage, LLM API | `frontend/`, direct `xelatex` subprocess calls |
| `rendering/` | `shared/`, TeX Live binary, Storage, Redis/DB (worker entrypoint only) | `frontend/`, `backend/` FastAPI routes |

---

## 5. Shared Data Contracts & Schema Strategy

- **Canonical Schema:** `shared/schemas/resume.v1.schema.json` (JSON Schema Draft 2020-12) with explicit `schemaVersion: "1.0.0"` to support forward schema migrations in JSON import/export and DB reads.
- **Content vs Design Separation:**
  - `content`: Personal info, summary, education, work experience, internships, projects, skills, certifications, achievements, publications, languages, custom sections (all multi-entry arrays with stable item `id` UUIDs for drag-and-drop and AI diff targeting).
  - `design`: `templateId`, `fontFamily`, `fontSizePt`, `headingScale`, `pageSize` (`A4` | `Letter`), `marginsMm`, `sectionSpacingPt`, `lineSpacing`, `accentColor`, `sectionOrder[]`, `hiddenSections[]`.
- **Cross-Language Parity:** CI validates the exact same `shared/fixtures/` corpus (valid + invalid cases) against both **Zod** (`frontend/`) and **Pydantic v2** (`backend/` and `rendering/`). No silent contract drift is permitted.

---

## 6. Database Architecture

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "has"
    users ||--o{ password_reset_tokens : "has"
    users ||--o{ resumes : "owns"
    users ||--o{ render_jobs : "requests"
    users ||--o{ ai_usage_logs : "incurs"
    resumes ||--o{ resume_versions : "snapshots"
    resumes ||--o{ render_jobs : "renders"

    users {
        uuid id PK
        string email UK
        string password_hash
        string full_name
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }
    refresh_tokens {
        uuid id PK
        uuid user_id FK
        string token_hash UK
        timestamp expires_at
        timestamp revoked_at
        timestamp created_at
    }
    password_reset_tokens {
        uuid id PK
        uuid user_id FK
        string token_hash UK
        timestamp expires_at
        timestamp used_at
    }
    resumes {
        uuid id PK
        uuid user_id FK
        string title
        string status
        string schema_version
        jsonb content
        jsonb design
        int revision
        timestamp created_at
        timestamp updated_at
    }
    resume_versions {
        uuid id PK
        uuid resume_id FK
        int version_number
        string label
        jsonb content
        jsonb design
        timestamp created_at
    }
    render_jobs {
        uuid id PK
        uuid user_id FK
        uuid resume_id FK
        uuid resume_version_id FK "nullable"
        string input_hash
        string compiler
        string status
        string storage_key
        int page_count
        string error_code
        jsonb diagnostics
        timestamp created_at
        timestamp completed_at
    }
    ai_usage_logs {
        uuid id PK
        uuid user_id FK
        string action_type
        string model
        int prompt_tokens
        int completion_tokens
        int latency_ms
        string status
        timestamp created_at
    }
```

**Key Database Decisions:**
- **UUID Primary Keys:** Prevent sequential ID enumeration and reduce IDOR surface.
- **Optimistic Concurrency Control (`resumes.revision`):** Every autosave passes `expected_revision`; mismatch returns `409 Conflict` so stale browser tabs never silently overwrite newer edits.
- **Deterministic Render Caching (`render_jobs.input_hash`):** Indexed SHA-256 hash of canonical JSON (`content + design + template_version + compiler_version`) lets identical requests reuse existing PDF artifacts instantly.
- **No Raw PII in Logs/Telemetry:** `ai_usage_logs` stores only token counts, model, latency, and status.
- **Migrations:** Alembic is the sole mechanism for schema changes. Every migration must support clean `upgrade` and `downgrade`.

---

## 7. Authentication, Authorization & Cross-Origin Security

- **Password Hashing:** Argon2id (`pwdlib[argon2]` / `argon2-cffi`) with safe memory/time parameters.
- **Session & Token Model:**
  - Short-lived JWT access token (15 min TTL, HS256/RS256 via server secret/key).
  - Opaque rotating refresh token (7–14 days TTL), stored **SHA-256 hashed** in `refresh_tokens`, delivered in `HttpOnly; Secure; SameSite=Lax` cookie.
  - Refresh token reuse detection revokes the entire token family for that user.
- **Cross-Origin Deployment Strategy (Finalized in Phase 10):** Production defaults to the **Vercel same-origin `/api/*` rewrite proxy** (`frontend/vercel.json`) so `HttpOnly; Secure; SameSite=Lax` refresh cookies and double-submit CSRF cookies remain strictly first-party (`COOKIE_DOMAIN` blank). Alternative custom shared parent-domain deployment (`app.<domain>` / `api.<domain>`) remains supported via `COOKIE_DOMAIN=.example.com`, `CORS_ORIGINS`, and `VITE_API_BASE_URL` without code changes. See [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md).
- **Authorization:** Every resume, version, render job, ATS report, and AI call verifies ownership inside the service/repository layer (`user_id == current_user.id`). Cross-user resource lookups return `404` (avoid leaking resource existence).

---

## 8. Template System & Dual-Layer Preview Architecture

- **Single Registry:** `shared/templates/registry.json` drives both React template selection/validation and the Python LaTeX generator.
- **Six Distinct Designs:** `classic`, `academic`, `modern`, `minimal`, `technical`, `compact` — each has distinct grid structure, header treatment, typographic hierarchy, and whitespace density.
- **Constrained Customization:** Design bounds (e.g., margins `10–25 mm`, body font `8.5–12 pt`, line spacing `1.0–1.5`) are validated server-side so user tweaks cannot break LaTeX page geometry.
- **Shared Curated Font Bundle:** Identical open-source fonts (e.g., *Inter*, *Source Serif 4*, *IBM Plex Sans*, *JetBrains Mono*, *TeX Gyre Termes/Heros*) shipped as WOFF2 (browser) and OTF/TTF (TeX Live container) to minimize metric drift between preview layers.
- **Explicit UX Contract:**
  - **Draft Preview (React HTML):** Instant feedback while typing; zero compiler load; clearly labeled as approximate draft.
  - **Print PDF (PDF.js + XeLaTeX):** Authoritative paginated output; asynchronously compiled, cached, and marked "Out of date" whenever `content`/`design` changes since the last render hash.

---

## 9. Isolated LaTeX Rendering Engine & Security Model

### Compilation Pipeline
`Canonical JSON + Design` → `Schema Validation` → `Normalization` → `Strict LaTeX Escaping & URL Allowlist` → `Jinja2 Template Render (custom TeX-safe delimiters)` → `Sandboxed XeLaTeX Subprocess` → `PDF Validation & Text Extraction` → `Artifact Storage`

### Custom Jinja2 Delimiters
Standard `{{ }}` / `{% %}` collide with LaTeX braces and comments. The generator uses unambiguous TeX-safe delimiters (e.g., `\BLOCK{...}`, `\VAR{...}`, `\#{...}`) with autoescaping wired directly to the LaTeX escaper function.

### Mandatory Security Controls
1. **No Arbitrary LaTeX:** User strings are always treated as plain text (plus strictly sanitized structured inline formatting if added later, never raw TeX).
2. **Complete Escaping:** Escape `\`, `{`, `}`, `$`, `&`, `%`, `#`, `_`, `~`, `^`, strip dangerous Unicode control/bidi characters, normalize CRLF, and validate all URLs strictly to `http://`, `https://`, or `mailto:`.
3. **Compiler Hardening:** Execute with `-no-shell-escape -interaction=nonstopmode -halt-on-error` and a custom read-only `texmf.cnf` setting `shell_escape = f`, `openin_any = p`, `openout_any = r`.
4. **Process & Container Isolation:**
   - Dedicated non-root `rendering-worker` container with read-only template directory and zero host mounts.
   - Compiler subprocess invoked with stripped environment (`PATH` and `TEXMFCNF` only — **no** DB URL, Redis URL, API keys, or cloud credentials).
   - Per-job ephemeral temporary directory deleted in a `finally` block regardless of success/failure.
   - Resource caps via POSIX `rlimit` + subprocess timeout (e.g., 20s wall clock, CPU time cap, virtual memory cap, max output PDF size e.g. 10 MB).
   - Network isolation on compilation execution path; offline pre-baked TeX Live image.
5. **Sanitized Diagnostics:** Parse `.log` output internally into safe error categories (`TIMEOUT`, `FONT_MISSING`, `INVALID_CHARACTER`, `COMPILE_ERROR`, `PDF_INVALID`) without exposing absolute paths or stack traces to clients.

---

## 10. ATS Analysis & AI Assistant Architecture

### ATS Analysis Engine (Phase 7)
- Purely deterministic and **read-only** — never alters `resumes.content`.
- Analyzes **actual compiled PDF** text/bounding-box output alongside structured JSON to catch real extraction issues (missing/garbled text, broken reading order in multi-column layouts, missing contact details, inconsistent dates, empty sections, JD keyword gaps).
- Reports qualitative severities and actionable fixes; **never** advertises guaranteed ATS pass scores.

### AI Resume Assistant (Phase 8)
- Provider-agnostic OpenAI-compatible client behind backend service boundary (`AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`).
- Uses strict structured JSON output schemas validated by Pydantic before returning to the frontend.
- Anti-hallucination policy enforced at prompt + response-schema level: never fabricate jobs, metrics, degrees, certifications, or skills; surface clarifying questions when quantitative impact is absent.
- Every suggestion renders in an explicit **Review / Diff UI** requiring user action (`Accept`, `Edit & Accept`, `Reject`).

---

## 11. Contradictions, Missing Decisions & Architectural Risks Register

| # | Area | Finding / Contradiction / Risk | Severity | Proposed Resolution |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **Scope Mismatch** | Part 1.2 & Part 8 list Cover Letters, Job Application Tracking, Public Resume Sharing, Version Diff/Restore UI, and Phase 9 mentions "File uploads". | **Resolved** | Deferred post-MVP: cover letters, job application tracking, public resume sharing, profile photo uploads, and advanced version comparison. **Approved in Phase 3:** basic resume version history, version listing, and restore functionality. |
| **2** | **Licensing Risk** | `MASTER_AI_AGENT_PROMPTS.md` specifies **PyMuPDF (`fitz`)**, which is licensed under **AGPLv3**. | **Resolved** | Approved permissive stack: `pypdf`, `pdfplumber`, and `pypdfium2`. Do not use PyMuPDF by default; verify licenses before Phase 5/7. |
| **3** | **Cross-Origin Auth** | Phase 10 suggests **Vercel (FE) + Render (BE)** while Phase 2 requires secure cookie/session management. | **Resolved (P10)** | Finalized on Vercel same-origin `/api/*` rewrite proxy (`frontend/vercel.json`, blank `COOKIE_DOMAIN`) as recommended default; shared-domain subdomain remains env-configurable. |
| **4** | **Worker Isolation** | Phase 5 requires network-isolated, resource-limited compilation; Phase 10 targets PaaS (Render), which lacks Docker-in-Docker and arbitrary kernel seccomp/cgroup nesting. | **Medium** | Run a dedicated non-root rendering worker container using `texmf.cnf` restrictions, `-no-shell-escape`, stripped env, `rlimit` caps, and timeouts; reserve container-level network-none isolation for self-hosted/ECS/Cloud Run/VPS setups if needed later. |
| **5** | **Tectonic Offline Conflict** | Tectonic fetches TeX bundles at runtime by default, conflicting with strict no-network compilation. | **Resolved** | **XeLaTeX** (offline slim TeX Live Linux container) is primary. Evaluate Tectonic only as an optional `CompilerBackend` adapter without unnecessary complexity. |
| **6** | **Preview Parity Drift** | Fast HTML preview (React/CSS) and authoritative PDF (XeLaTeX) use different layout engines; page breaks and line wraps can diverge slightly. | **Medium** | Ship identical curated open-source font families (WOFF2 + OTF/TTF), share exact spacing tokens, and label previews clearly as "Draft Preview" vs "Print PDF (Authoritative)". |
| **7** | **Host Tool Absence & Port Collisions** | Local Windows host lacks `xelatex`, `tectonic`, `psql`, `pnpm`; `5432` (Windows Postgres 17), `5433` (`eventpulse-postgres-1`), and `6379` (`eventpulse-redis-1`) are occupied. | **Resolved** | Use `npm` + `uv` (no `pnpm`), run Postgres/Redis/TeX Live in Docker Compose, default Docker Postgres host port to `${POSTGRES_HOST_PORT:-5434}:5432`, and plan Redis host port `6380:6379` in Phase 6. |
| **8** | **Timeline Realism** | Master prompt estimates "6–8 weeks" for full SaaS + 6 distinct HTML & LaTeX templates + isolated renderer + ATS engine + AI assistant + E2E/security audit + prod deployment. | **Medium** | Scope tightly per phase, avoid unrequested extras, and keep post-MVP features deferred. |

---

## 12. Development & Testing Strategy

### Local Development Workflow
- Infrastructure services (`postgres`, `redis`, and `rendering-worker` from Phase 5+) run via Docker Compose.
- `frontend/` runs with Vite HMR (`npm run dev`); `backend/` runs with Uvicorn reload (`uv run uvicorn app.main:app --reload`).
- All configuration comes from `.env` (never committed); `.env.example` documents every key.

### Automated Quality Gates (Executed Every Phase)
- **Frontend:** `npx tsc --noEmit` · `npm run lint` · `npm test` (Vitest) · `npm run build`
- **Backend:** `uv run ruff check .` · `uv run ruff format --check .` · `uv run mypy app` · `uv run pytest`
- **Rendering (Phase 5+):** `uv run ruff check` · `uv run mypy` · `uv run pytest` (escaping + injection + compilation matrix)
- **Schema Parity:** Automated check validating `shared/fixtures/` against both Zod and Pydantic v2.

### Testing Pyramid
1. **Unit Tests:** Schema parity, LaTeX escaper fuzzing & injection suite, date normalization, ATS heuristics, Zustand/RHF validation, UI components (Vitest + RTL).
2. **Integration Tests:** FastAPI + real PostgreSQL test database, Alembic `upgrade`/`downgrade` round-trips, refresh-token rotation/reuse detection, full IDOR authorization matrix, optimistic concurrency `409` checks.
3. **PDF Regression Tests (Phase 5+):** All 6 templates × edge-case dataset (Unicode, TeX specials, empty optional sections, long bullets, multi-page overflow) verifying valid PDF, expected text extraction, and page counts.
4. **End-to-End Tests (Phase 9):** Playwright running against full Compose stack: Register → Login → Create → Edit → Switch Template → Generate PDF → Preview → Download → Reload.

### Git & Documentation Discipline
- Always inspect `git status` before modifying files; never discard unrelated user changes.
- Make clean, incremental commits; never push without explicit user approval.
- Keep `MASTER_ROADMAP.md` updated at every phase boundary with actual command results and handoff reports.
- Create and maintain `docs/API.md`, `docs/DATABASE.md`, `docs/RENDERING_ENGINE.md`, and `docs/SECURITY.md` as their corresponding phases land.

---

## 13. Approved Architectural Decisions (Pre-Phase 1 Sign-Off)

1. **Feature Scope:** Defer Cover Letter Generation, Job Application Tracking, Public Resume Sharing, Profile Photo Uploads, and Advanced Version Comparison beyond the 10-phase MVP. **Include basic resume version history, version listing, and restore functionality in Phase 3.**
2. **PDF Inspection Libraries:** Approved permissive stack — `pypdf` (PDF operations), `pdfplumber` (text & layout extraction), and `pypdfium2` (additional PDF rendering/inspection where required). Do **not** use `PyMuPDF` by default (AGPLv3). Keep dependencies modular and verify licenses.
3. **Authentication Architecture:** **Finalized in Phase 10** — Vercel same-origin `/api/*` rewrite proxy (`frontend/vercel.json`, blank `COOKIE_DOMAIN`) is the recommended default for first-party `HttpOnly` refresh cookies and CSRF protection; shared-domain subdomain deployment remains supported via environment variables.
   - **Artifact Storage (Phase 10):** `ArtifactStorage` protocol implemented by `LocalFileStorage` (dev/single-host Compose, `0644` atomic temp-file writes across non-root uids) and private `S3ArtifactStorage` (Cloudflare R2 / AWS S3, `ACL="private"`), paired with `python -m app.services.storage_cleanup` CLI.
4. **Background Processing:** Approved **Redis + ARQ**, backed by durable PostgreSQL `render_jobs` records with retry handling, job status tracking, and failure recovery.
5. **PDF Compiler:** Approved **XeLaTeX** as primary compiler inside an offline TeX Live Linux container. Evaluate **Tectonic** only as an optional compiler adapter without unnecessary complexity.
6. **Package Managers:** Approved **`npm`** (frontend) and **`uv`** (backend & rendering). Do **not** introduce `pnpm`.
7. **Development & Testing Strategy:** Approved full testing discipline — TypeScript checks, frontend linting/tests, Ruff, mypy, Pytest, shared Zod/Pydantic schema fixtures, Alembic migration tests, PDF regression tests, and Playwright E2E tests.
8. **Agentic Engineering Model:** Orchestrator operates as the primary engineering agent, delegating independent tasks to specialist agents when useful while maintaining centralized architecture ownership, integration review, and final verification (using isolated worktrees for parallel implementation where appropriate).
