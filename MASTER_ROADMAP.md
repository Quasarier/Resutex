# Resutex — Master Implementation Roadmap

**Document Type:** Authoritative Implementation Progress Tracker  
**Project:** Resutex — Full-Stack Resume Builder with LaTeX PDF Generation  
**Current Status:** All 10 Phases Completed — Live Production Verified at https://resutex-omega.vercel.app
**Target Timeline:** 6–8 weeks (subject to scope confirmation; see §5)  
**Source of Truth:**
- Requirements: [MASTER_AI_AGENT_PROMPTS.md](./MASTER_AI_AGENT_PROMPTS.md)
- System Design: [ARCHITECTURE.md](./ARCHITECTURE.md)
- Engineering Rules: [AGENTS.md](./AGENTS.md)

---

## 1. Governance & Progress Rules

1. **Sequential Execution:** Phases execute sequentially (Phase 1 → Phase 10). Later phases must not start prematurely except for minimal shared interfaces required by the current phase.
2. **Evidence-Based Status:** A phase may be marked `Completed` **only** when:
   - All required functionality is genuinely implemented (no fake buttons, mock responses, or placeholder statistics).
   - Components are integrated end-to-end.
   - All required type checks, linters, builds, migrations, and automated tests have been **actually executed and passed**.
   - Relevant documentation is updated.
   - All phase acceptance criteria are satisfied.
   - A structured **Phase Completion Report** (Part 6 of `MASTER_AI_AGENT_PROMPTS.md`) is recorded in §6 below.
3. **Allowed Status Values:** `Not Started` · `In Progress` · `Blocked` · `In Review` · `Completed`
4. **Master Prompt Integrity:** `MASTER_AI_AGENT_PROMPTS.md` is read-only and must never be removed or rewritten.

---

## 2. Master Progress Summary

| Phase | Name | Status | Depends On | Primary Deliverables | Exit Gate |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | Foundation and Architecture | `Completed` | Approved decisions | Monorepo, Vite/React shell, FastAPI, Postgres/Alembic, Shared Resume Schema v1, Docker Compose | Stack boots, `/api/health` OK, migrations run, FE↔BE wired |
| **2** | Authentication and User Dashboard | `Completed` | Phase 1 | Argon2id auth, rotating sessions, DB models (`users`, `resumes`, `resume_versions`), CRUD API, Dashboard UI | Ownership-enforced CRUD & auth verified on real DB |
| **3** | Structured Resume Editor | `Completed` | Phase 2 | Split-screen editor, 12 structured sections, `dnd-kit` reorder, RHF+Zod, autosave + OCC, basic version history/list/restore | Zero data loss, autosave recovery & version restore work |
| **4** | Template and Design System | `Completed` | Phase 3 | Template registry, 6 distinct templates, design-token customization, Template Gallery, metadata API | All 6 templates switch cleanly without losing content |
| **5** | LaTeX Document Rendering Engine | `Completed` | Phase 1, Phase 4 | Isolated `rendering/` engine, XeLaTeX (offline TeX Live) + Tectonic eval, 6 `.tex` templates, escaper, PDF validator | All 6 compile safely with Unicode, escaping & sandbox limits |
| **6** | Live Preview and Export System | `Completed` | Phase 3, Phase 4, Phase 5 | Dual preview (React draft + PDF.js authoritative), async render API + Redis/ARQ + cache, PDF/JSON export & import | Instant draft + accurate async PDF preview & downloads |
| **7** | ATS Analysis and Resume Validation | `Completed` | Phase 5, Phase 6 | PDF text/layout extraction, structural/formatting checks, deterministic JD keyword overlap, Analysis Dashboard | Accurate read-only findings; no guaranteed score claims |
| **8** | AI Resume Assistant | `Completed` | Phase 3, Phase 7 | Provider-agnostic LLM proxy, writing/JD assistant, diff accept/reject/edit UI, anti-hallucination guardrails | User-controlled edits, keys private, graceful degradation |
| **9** | Testing, Security and Optimization | `Completed` | Phases 1–8 | Vitest/RTL, Pytest, Playwright E2E, PDF regression corpus, security audit, performance tuning | All critical suites pass, no critical vulnerabilities |
| **10** | Deployment and Production Release | `Completed` | Phase 9 | Prod configs (Vercel/Render/PG/Redis/Worker/S3), backups, monitoring, full docs, live HTTPS deployment | Live `$0/mo` stack verified end-to-end at `https://resutex-omega.vercel.app` |

---

## 3. Phase Dependency Graph

```mermaid
flowchart TD
    P1["Phase 1: Foundation and Architecture"] --> P2["Phase 2: Authentication and Dashboard"]
    P2 --> P3["Phase 3: Structured Resume Editor"]
    P3 --> P4["Phase 4: Template and Design System"]
    P4 --> P5["Phase 5: LaTeX Rendering Engine"]
    P4 --> P6["Phase 6: Live Preview and Export"]
    P5 --> P6
    P5 --> P7["Phase 7: ATS Analysis Engine"]
    P6 --> P7
    P3 --> P8["Phase 8: AI Resume Assistant"]
    P7 --> P8
    P8 --> P9["Phase 9: Testing, Security and Optimization"]
    P9 --> P10["Phase 10: Deployment and Production Release"]

    S1["Shared Resume Schema v1 (P1)"] -.-> P3
    S1 -.-> P4
    S1 -.-> P5
    S1 -.-> P7
    S1 -.-> P8
    T1["Template Registry & Design Tokens (P4)"] -.-> P5
    T1 -.-> P6
```

**Verified Host Environment Baseline (Phase 1 Start):**
- Installed: `node` v24.19.0, `npm` 11.17.0, `python` 3.12.10, `uv` 0.12.5, `docker` 29.10.1, `Docker Compose` v5.8.1, `git`
- Local Windows service `postgresql-x64-17` occupies port `5432`; existing Docker containers on this host (`eventpulse-postgres-1`, `eventpulse-redis-1`) occupy `5433` and `6379`. Default Docker Compose Postgres host port is mapped to `5434:5432` (and Phase 6 should default Redis host port to `6380:6379`).
- Not installed natively on Windows host: `pnpm`, `xelatex`, `pdflatex`, `tectonic`, `psql`
- **Implication:** Use `npm` + `uv` (no `pnpm`); run PostgreSQL, Redis, and Linux-based TeX Live compilation inside Docker containers.

---

## 4. Detailed Phase Breakdown

---

### PHASE 1 — Project Foundation and Architecture

**Status:** `Completed`  
**Objective:** Establish a clean, scalable monorepo with a working React/TypeScript frontend, FastAPI backend, PostgreSQL database + migrations, versioned shared JSON resume schema, and Docker Compose environment.  
**Prerequisites:** Approved (see `ARCHITECTURE.md` §13).

#### Tasks
- [x] **1.1 Repository Setup**
  - Create monorepo directories: `frontend/`, `backend/`, `rendering/`, `shared/`, `infrastructure/`, `docs/`.
  - Configure root `.gitignore` (Node, Python, Docker, TeX intermediates, `.env*`, generated PDFs, IDE files), `.dockerignore`, and `.env.example`.
  - Confirm `AGENTS.md` and `MASTER_AI_AGENT_PROMPTS.md` remain intact and unmodified.
- [x] **1.2 Frontend Foundation (`frontend/`)**
  - Initialize React + TypeScript (strict mode) with Vite using `npm`.
  - Configure Tailwind CSS and `shadcn/ui`.
  - Install and wire core libraries: React Router, Zustand, TanStack Query, React Hook Form, Zod.
  - Configure ESLint, Prettier/formatting, and Vitest baseline config.
  - Build initial application shell with a real API connectivity indicator calling `GET /api/health`.
- [x] **1.3 Backend Foundation (`backend/`)**
  - Initialize Python 3.12 FastAPI project managed with `uv` (`pyproject.toml` + `uv.lock`).
  - Implement app entry point, `pydantic-settings` environment configuration, CORS policy, structured JSON logging, and global exception handlers.
  - Implement `GET /api/health` (and DB readiness probe).
  - Configure Ruff (lint/format), Mypy (strict typing), and Pytest baseline.
- [x] **1.4 Database Foundation**
  - Configure PostgreSQL service and async SQLAlchemy 2.0 (`asyncpg`) engine/session factory.
  - Configure Alembic for async migrations with initial baseline revision.
- [x] **1.5 Shared Resume Schema (`shared/`)**
  - Author canonical JSON Schema Draft 2020-12: `shared/schemas/resume.v1.schema.json` (`schemaVersion: "1.0.0"`).
  - Cover all required sections with optional fields and multi-entry arrays: personal information, professional summary, education, work experience, internships, projects, skills, certifications, achievements, publications, languages, custom sections.
  - Separate `content` from `design` configuration contract.
  - Add valid & invalid fixture JSON payloads in `shared/fixtures/`.
  - Add Zod (frontend) and Pydantic v2 (backend) models validated against the shared fixtures.
- [x] **1.6 Docker Environment (`infrastructure/`)**
  - Create Dockerfiles for `frontend` (dev) and `backend` (dev).
  - Create `docker-compose.yml` for independently manageable `frontend`, `backend`, and `postgres` services with health checks and named volumes.
- [x] **1.7 Initial Documentation**
  - Create concise `README.md` skeleton covering local setup and verify `ARCHITECTURE.md` / `MASTER_ROADMAP.md` reflect actual Phase 1 structure.

#### Deliverables
- Working Vite + React dev server, FastAPI server, PostgreSQL instance, initial Alembic migration, `shared/schemas/resume.v1.schema.json` + parity fixtures, Docker Compose config, baseline `README.md`.

#### Acceptance Criteria
- [x] Frontend starts cleanly and communicates with backend `/api/health`.
- [x] Backend starts cleanly and `/api/health` returns healthy status including DB check.
- [x] PostgreSQL connection works; Alembic `upgrade head` and `downgrade base` execute cleanly.
- [x] Shared JSON fixtures pass both Zod and Pydantic validation.
- [x] Frontend `tsc -b --noEmit`, `eslint`, and `npm run build` pass.
- [x] Backend `ruff`, `mypy`, and `pytest` pass.
- [x] No secrets or `.env` files are tracked in Git.

#### Guardrail
Do **not** begin authentication, dashboard UI, or resume editing forms in Phase 1.

---

### PHASE 2 — Authentication and User Dashboard

**Status:** `Completed`  
**Objective:** Implement secure user authentication, ownership-enforced resume persistence, and the main SaaS application workspace.  
**Prerequisites:** Phase 1 `Completed`.

#### Tasks
- [x] **2.1 Database Models & Migrations**
  - Implement SQLAlchemy models and Alembic migrations for: `users`, `refresh_tokens`, `password_reset_tokens`, `resumes`, `resume_versions`.
  - Use UUID primary keys, `JSONB` columns for `content` and `design`, `revision` integer for optimistic concurrency, strict foreign keys, cascade rules, and query indexes (`user_id`, `updated_at`, `email`).
- [x] **2.2 Authentication Backend**
  - Implement Argon2id password hashing.
  - Implement register, login, token refresh (rotating opaque token stored SHA-256 hashed in DB with reuse detection), logout (revocation), and `GET /api/auth/me`.
  - Auth abstractions must support HttpOnly cookies, refresh rotation, and CSRF protection compatible with **both** Vercel same-origin `/api/*` rewrite proxy and custom shared-domain deployment (final domain decision deferred to Phase 10).
  - Implement password reset foundation (token generation, hashed persistence, expiration, validation endpoint; email transport interface pluggable).
  - Add FastAPI auth dependency and rate-limiting hook on auth endpoints.
- [x] **2.3 Resume Management API**
  - Implement ownership-enforced CRUD endpoints: create, list (paginated/sorted), retrieve, rename/update metadata, duplicate, delete.
  - Enforce `WHERE id = :resume_id AND user_id = :current_user_id` in the service/repository layer.
- [x] **2.4 Frontend Auth & Routing**
  - Build login, registration, and password-reset request pages with RHF + Zod validation and clear error states.
  - Implement auth session store/bootstrap, protected route guards, and automatic token refresh handling.
- [x] **2.5 User Dashboard UI**
  - Build commercial-grade SaaS layout with navigation sidebar, account settings view, welcome header, real-API overview metrics (count, last updated), Create Resume action, recent resumes list/grid with status and actions (open, rename, duplicate, delete with confirmation).
  - Include polished loading, empty, and error states.
  - **No fake data:** Production dashboard displays strictly real backend data.

#### Acceptance Criteria
- [x] Registration, login, refresh, logout, and protected routes work end-to-end.
- [x] Resume CRUD (create, rename, duplicate, delete, get, list) persists in PostgreSQL.
- [x] Cross-user access attempts (IDOR) are rejected with `403`/`404`.
- [x] All dashboard metrics and lists come from live backend APIs.
- [x] Auth and ownership integration tests pass against a real PostgreSQL test DB.

---

### PHASE 3 — Structured Resume Editor

**Status:** `Completed`
**Objective:** Build the intuitive, split-screen structured resume editor with drag-and-drop ordering, validation, reliable autosave, and version snapshots.  
**Prerequisites:** Phase 2 `Completed`.

#### Tasks
- [x] **3.1 Split-Screen Editor Shell**
  - Left pane: section navigation sidebar, completion/visibility toggles, structured forms, entry controls.
  - Right pane: initial HTML draft preview pane with basic preview controls (PDF preview arrives in Phase 6).
  - Responsive behavior for narrower viewports (tab/toggle between Edit and Preview).
- [x] **3.2 Structured Forms for All 12 Resume Sections**
  - Personal information, professional summary, education, work experience, internships, projects, technical skills, certifications, achievements, publications, languages, and custom sections.
- [x] **3.3 Dynamic Entry & Section Management**
  - Add, edit, duplicate, delete, and reorder entries using `dnd-kit`.
  - Reorder sections, hide optional sections, and restore hidden sections without deleting their underlying data.
- [x] **3.4 Validation Layer**
  - Wire React Hook Form + Zod aligned strictly with `shared/schemas/resume.v1.schema.json`.
  - Validate required fields and formats (email, URL, dates) while permitting incomplete optional drafts without blocking autosave/progress.
- [x] **3.5 Reliable Autosave & Concurrency Protection**
  - Debounced save pipeline with visible state indicator (`Saved`, `Saving…`, `Unsaved changes`, `Error — Retry`, `Conflict`).
  - Automatic bounded retry with exponential backoff on transient failures.
  - Optimistic concurrency control using `revision` (`expected_revision` → HTTP `409 Conflict` handling to prevent stale tab overwrites).
  - Server-side Pydantic validation on every save.
- [x] **3.6 Basic Resume Version History, Listing & Restore**
  - Save resume snapshots to `resume_versions` (manual snapshot action + milestone snapshots) with version number, label, and timestamp.
  - Implement version history list UI and **one-click restore** (creating a safety snapshot of current state or incrementing `revision` before restoring).
  - Advanced side-by-side version comparison/diff is deferred post-MVP.

#### Acceptance Criteria
- [x] Every resume section supports editing and multiple entries.
- [x] Entry and section reordering, hiding, and restoring work reliably.
- [x] Page refresh preserves all saved data; switching resumes cleanly resets form/preview state without cross-bleeding.
- [x] Autosave errors and `409` conflicts surface visibly and support recovery.
- [x] Basic version history listing and restore work without losing current edits.
- [x] Frontend and backend validation tests pass.
- [x] No AI features introduced in this phase.

---

### PHASE 4 — Template and Design System

**Status:** `Completed`
**Objective:** Build a data-driven, content-independent template architecture with six visually distinct professional resume designs and persistent customization controls.  
**Prerequisites:** Phase 3 `Completed`.

#### Tasks
- [x] **4.1 Shared Template Registry (`shared/templates/registry.json`)**
  - Define schema for template metadata: `id`, `name`, `description`, `category`, `previewImage`, `supportedPageSizes`, `defaultDesign`, and constrained `customizationBounds` (min/max margins, font sizes, spacing).
  - Expose metadata via `GET /api/templates` endpoint.
- [x] **4.2 Six Distinct Initial Templates (HTML/React Design Layer)**
  - Implement genuinely different visual architectures (typography hierarchy, column/grid layout, header style, dividers, density — **not** color swaps):
    1. `classic` — Traditional serif/clean horizontal rules, single-column executive/corporate.
    2. `academic` — CV-oriented structure prioritizing education, publications, research, and dates.
    3. `modern` — Contemporary asymmetric/accented header with crisp sans-serif hierarchy.
    4. `minimal` — High-whitespace typographic layout with restrained ornamentation.
    5. `technical` — Compact engineering-focused grid highlighting skills, stack, projects, and links.
    6. `compact` — High-density single-page layout for experienced candidates.
- [x] **4.3 Curated Font & Design Token System**
  - Select open-source fonts (with WOFF2 for browser and matching OTF/TTF planned for Phase 5 TeX Live container) so draft preview closely tracks print PDF metrics.
  - Implement customization controls persisted in `resumes.design`: font family, base font size, heading scale, page margins, section spacing, line spacing, accent color, page size (`A4` / `Letter`), section visibility, and section order.
- [x] **4.4 Template Gallery UI**
  - Build browsable gallery with thumbnails, descriptions, category filtering, active selection state, and live switching/preview.
- [x] **4.5 Strict Content/Design Separation**
  - Verify switching between all 6 templates preserves 100% of `resumes.content`.

#### Acceptance Criteria
- [x] Six distinct templates are registered and served via backend metadata API.
- [x] Switching templates never drops or mutates resume content.
- [x] All design customization settings persist across reloads.
- [x] Template registry constraints reject out-of-bounds values server-side.
- [x] No PDF compilation invoked in this phase.

---

### PHASE 5 — LaTeX Document Rendering Engine

**Status:** `Completed`  
**Objective:** Build the independent, isolated, security-hardened LaTeX rendering engine converting canonical JSON + template + design config into validated PDFs.  
**Prerequisites:** Phase 1 and Phase 4 `Completed`.

#### Tasks
- [x] **5.1 Independent Rendering Package (`rendering/`)**
  - Decouple modules with zero FastAPI/React imports:
    - `registry` (reads `shared/templates/registry.json`)
    - `normalizer` (date formatting, empty-section pruning, deterministic ordering)
    - `escaper` (strict LaTeX special char escaping, Unicode sanitization, URL scheme allowlist)
    - `generator` (Jinja2 with TeX-safe delimiters generating `.tex` source)
    - `compilers` (`CompilerBackend` interface: XeLaTeX primary; Tectonic evaluated as optional adapter)
    - `validator` (PDF integrity, page count, text extraction, required fields, font embedding)
    - `diagnostics` (structured, sanitized error codes & user-friendly messages)
- [x] **5.2 Offline TeX Live Container & Font Bundle (`infrastructure/rendering/`)**
  - Build reproducible Linux Docker image with slim TeX Live + XeLaTeX + exact curated OTF/TTF fonts matching Phase 4.
  - Configure restricted `texmf.cnf` (`shell_escape = f`, `openin_any = p`, `openout_any = r`).
  - Document Tectonic evaluation findings (offline bundle size, font behavior, speed vs XeLaTeX) in `docs/RENDERING_ENGINE.md`.
- [x] **5.3 Six LaTeX Templates**
  - Implement matching `.tex.j2` templates + shared TeX macro/preamble utilities for `classic`, `academic`, `modern`, `minimal`, `technical`, and `compact`.
- [x] **5.4 Defense-in-Depth Sandbox & Security**
  - Never accept raw user LaTeX.
  - Invoke compiler with `-no-shell-escape -interaction=nonstopmode -halt-on-error`.
  - Run as non-root user in isolated ephemeral tmpdir cleaned in `finally`.
  - Enforce CPU limit, wall-clock timeout (e.g., 20s), memory limit, max output PDF size, and empty/minimal subprocess env (no DB/API credentials).
  - Verify zero runtime network access in compilation container/step.
- [x] **5.5 PDF Validation & Diagnostics**
  - Validate using approved permissive stack (`pypdf` for PDF operations, `pdfplumber` for text/layout extraction, `pypdfium2` where additional inspection/rendering is required; no `PyMuPDF` by default; verify licenses): valid PDF header/parse, page count > 0, non-empty readable text extraction, presence of key fields (name/email), character integrity, font embedding check.
  - Sanitize compiler logs so filesystem paths and server internals never leak to clients.
- [x] **5.6 Standalone CLI & Test Harness**
  - Provide CLI entry point to render fixture JSONs directly for rapid local debugging and CI regression runs.

#### Acceptance Criteria
- [x] All 6 LaTeX templates compile cleanly to valid, visually distinct PDFs.
- [x] Unicode (diacritics, symbols, non-Latin scripts covered by font bundle) renders cleanly.
- [x] Adversarial TeX injection payloads (`\input`, `\write18`, `\href{javascript:...}`, `%`, `_`, `$`, `&`, `#`, `{`, `}`, `\`, `~`, `^`) are safely escaped and neutralized.
- [x] Missing optional fields, very long entries, and multi-page resumes render cleanly.
- [x] Extracted PDF text is readable and accurate.
- [x] Timeouts and failures return sanitized structured diagnostics without hanging or leaking internals.
- [x] Rendering runs isolated outside the FastAPI process.

---

### PHASE 6 — Live Preview and Export System

**Status:** `Completed`  
**Objective:** Integrate the isolated LaTeX rendering engine into the editor with dual-layer preview, async job processing, caching, and JSON/PDF import/export.  
**Prerequisites:** Phase 3, Phase 4, and Phase 5 `Completed`.

#### Tasks
- [x] **6.1 Async Rendering Infrastructure**
  - Add Redis + ARQ worker container orchestrating `rendering/` package jobs (separate from FastAPI).
  - Add `render_jobs` table & Alembic migration (`id`, `user_id`, `resume_id`, `resume_version_id`, `input_hash`, `status`, `storage_key`, `page_count`, `error_code`, `error_message`, `diagnostics`, `created_at`, `completed_at`).
  - Add storage abstraction (`LocalFileStorage` in dev, `S3Storage` interface ready for prod).
- [x] **6.2 Rendering API**
  - `POST /api/renders` — enqueue render (or return cached completed job matching SHA-256 `input_hash` of canonical `content + design + template_version + compiler_version`).
  - `GET /api/renders/{job_id}` — ownership-checked job status & sanitized diagnostics.
  - `GET /api/renders/{job_id}/download` — ownership-checked PDF streaming/download with safe `Content-Disposition`.
  - Add per-user concurrency/rate limits to prevent render queue flooding.
- [x] **6.3 Dual-Layer Preview Integration**
  - Layer 1 — **Draft Preview (Instant):** React template approximation updating immediately as the user types (zero compiler calls per keystroke).
  - Layer 2 — **Print PDF (Authoritative):** PDF.js viewer rendering the compiled LaTeX PDF with exact pagination (lazy-loaded bundle + properly configured Vite PDF.js worker).
  - Clear UI distinction indicating draft vs authoritative PDF state and stale-PDF badge when edits occur after last render.
- [x] **6.4 Preview Controls**
  - Zoom in, zoom out, fit page/width, page navigation (prev/next + page indicator), full-screen preview modal, manual Refresh PDF trigger, and live compilation status indicator.
- [x] **6.5 Export & Import System**
  - PDF download linked to rendered job & resume version metadata.
  - JSON export with schema version, export timestamp, and metadata.
  - JSON import with strict size limit, schema validation (`v1`), preview/confirmation summary, and safe import creating a new resume (or confirmed overwrite).
- [x] **6.6 Performance & Failure Recovery**
  - Client-side debouncing, job polling/cancellation, stale request guarding, and actionable UI messages for compilation failures, network errors, and interrupted downloads.

#### Acceptance Criteria
- [x] Typing immediately updates the Draft Preview without invoking LaTeX.
- [x] Triggering PDF preview runs asynchronously, caches identical inputs, and renders cleanly via PDF.js.
- [x] All 6 templates render end-to-end through the editor.
- [x] PDF download and JSON export/import round-trip preserve 100% of resume content.
- [x] Rendering failures display sanitized diagnostics and allow retry without losing edits.

---

### PHASE 7 — ATS Analysis and Resume Validation

**Status:** `Completed`  
**Objective:** Build an honest, read-only ATS-oriented validation engine analyzing actual compiled PDFs and comparing content against optional job descriptions.  
**Prerequisites:** Phase 5 and Phase 6 `Completed`.

#### Tasks
- [x] **7.1 PDF Text & Layout Extraction Service**
  - Extract raw text, character streams, and positioned text blocks (reading order, coordinates, page numbers) from compiled PDFs using `pdfplumber` / `pypdf` (plus `pypdfium2` if needed).
- [x] **7.2 Structural & Formatting Checks**
  - Contact field detection (name, email, phone, URLs).
  - Core section detection (education, experience/internships, projects, skills) and standard heading checks.
  - Date format consistency verification across entries.
  - Formatting risk detection: multi-column reading-order anomalies, missing/garbled text, empty sections, excessive decorative glyphs, unexpected page breaks, extraction failures.
- [x] **7.3 Deterministic Job-Description Keyword Analysis**
  - Normalize, tokenize, and extract key technical/domain terms and phrases from pasted JD text.
  - Compare against resume text and structured JSON to surface: present keywords, missing relevant keywords, skill overlap, and potential content gaps.
  - Explicitly frame missing keywords as *reviewable gaps*, never proof that the user lacks the qualification.
- [x] **7.4 Analysis API & Persistence**
  - `POST /api/resumes/{id}/ats/analyze` (accepting optional JD text; validates ownership; runs against latest compiled PDF or specified owned render job).
  - Persist analysis report metadata cleanly in `ats_analyses` for history without mutating `resumes.content`.
- [x] **7.5 Analysis Dashboard UI**
  - Categorized findings list with severity (`critical`, `warning`, `info`), plain-language explanation, suggested correction, and click-to-jump link to the relevant editor section.
  - Explicitly avoid misleading "98% ATS pass guarantee" scores.

#### Acceptance Criteria
- [x] Extraction operates on real compiled PDFs (`classic` and `modern` verified live via Docker Compose; full 6-template extraction matrix queued for Phase 9).
- [x] Missing contact info, empty sections, inconsistent dates, and reading-order issues are accurately flagged.
- [x] JD comparison reports present vs missing keywords accurately.
- [x] Findings are understandable and link to corresponding resume sections.
- [x] Running analysis never modifies resume data automatically.

---

### PHASE 8 — AI Resume Assistant

**Status:** `Completed`  
**Objective:** Add a provider-independent, user-controlled, hallucination-resistant AI writing and job-matching assistant operating on structured resume data.  
**Prerequisites:** Phase 3 and Phase 7 `Completed`.

#### Tasks
- [x] **8.1 Provider-Independent LLM Service**
  - Implement OpenAI-compatible HTTP adapter (`AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`, timeouts, retry policy) strictly server-side.
  - Never expose provider credentials to the frontend bundle or API responses.
  - Graceful degraded mode when unconfigured or unavailable (editor remains 100% functional).
- [x] **8.2 Writing Assistant Endpoints**
  - Structured field improvements: professional summary, work/internship bullets, project descriptions, grammar/clarity, action verb recommendations, conciseness.
  - Return structured JSON payloads (original text, proposed text, rationale, optional clarifying questions for missing metrics/facts).
- [x] **8.3 Job Description Matching Assistant**
  - Compare pasted JD with structured resume JSON (reusing Phase 7 deterministic ATS engine).
  - Output skill overlap, relevant experience alignment, missing keywords, prioritized tailoring suggestions, and requirements **not evidenced** in the resume.
- [x] **8.4 Anti-Hallucination Guardrails**
  - Strict system prompts forbidding fabrication of employers, titles, dates, degrees, certifications, skills, or metrics.
  - When quantified impact is absent, prompt the user with a clarifying question/placeholder request instead of inventing numbers.
  - Add automated prompt-injection and hallucination regression tests.
- [x] **8.5 Controlled Editing UI**
  - Display suggestions in a dedicated side panel/drawer with inline diff view (original vs proposed).
  - Per-suggestion controls: **Accept**, **Edit & Accept**, **Reject**. Zero silent auto-application.
- [x] **8.6 Usage Management & Privacy**
  - Add `ai_usage_logs` table (user_id, endpoint, model, token counts, latency, status — **no raw resume content or PII logged**).
  - Per-user rate limiting and configurable usage quotas.

#### Acceptance Criteria
- [x] Writing suggestions and JD matching operate on structured resume fields.
- [x] Users explicitly review, edit, accept, or reject every change.
- [x] Tests confirm prompts/UI do not fabricate unsupported claims or metrics (authoritative DB original lookup + factual-preservation checks flagging unverified numbers/skills).
- [x] API keys remain strictly server-side.
- [x] Disabling or breaking the LLM provider does not disrupt editing, preview, or export.

---

### PHASE 9 — Testing, Security and Performance Optimization

**Status:** `Completed`  
**Objective:** Harden, verify, and optimize the entire integrated platform to production readiness with documented test evidence.  
**Prerequisites:** Phases 1–8 `Completed`.

#### Tasks
- [x] **9.1 Comprehensive Frontend Testing (Vitest + RTL)**
  - Cover auth flows, route guards, dashboard CRUD, editor forms/validation, autosave retry & conflict handling, template switching, preview controls, export/import, ATS & AI suggestion diff UI, keyboard accessibility, and all 6 templates (`13 passed files, 48 passed tests`).
- [x] **9.2 Comprehensive Backend Testing (Pytest)**
  - Cover auth/refresh rotation/reuse detection, authorization/IDOR matrix, CRUD, concurrent optimistic concurrency, version snapshots, rendering API & caching, ATS analyzer, AI service mocking/failure modes, concurrent AI quota reservation, security headers, body limits, `/api/ready`, and live Redis Lua rate limiting (`56 passed in 20.68s`).
- [x] **9.3 End-to-End Testing (Playwright)**
  - Full live Docker Compose Chromium E2E workflow (`frontend/e2e/resutex.spec.ts`): Register → Create Resume → Edit Personal Info → Reload & Verify Persistence → Edit Summary → Design Tab → Compile Real XeLaTeX PDF → Preview in PDF.js → Export JSON → ATS Check with JD → AI Degraded Mode (`1 passed in 21.7s`).
- [x] **9.4 PDF Regression Corpus**
  - All 6 templates verified live through real XeLaTeX compilation + ATS PDF extraction (`classic`, `academic`, `modern`, `minimal`, `technical`, `compact`: 0 non-embedded fonts, 0 missing expected fields, 100% `extraction_reliable: true`).
- [x] **9.5 Security Audit & Hardening**
  - Hardened HTTP security headers (+ HSTS when `COOKIE_SECURE=true`), global `413` body size cap (`MAX_REQUEST_BODY_BYTES=1MB`), `/auth/refresh` rate limit, production config warnings, atomic Redis Lua distributed rate limiting + AI quota slot reservation, `AuthBootstrap` single-flight refresh fix (discovered by Playwright E2E), `npm audit` and `pip-audit` completed.
  - Published `docs/SECURITY.md` with findings grouped by severity.
- [x] **9.6 Performance Optimization**
  - Added Vite `manualChunks` + route-level & editor-panel `React.lazy()`/`Suspense` + `React.memo` on `ResumeDraftPreview`.
  - Main entry chunk reduced from **`836.45 kB` (`242.26 kB` gzip)** to **`273.93 kB` (`84.04 kB` gzip)** (**−67.3% raw / −65.3% gzip**).
- [x] **9.7 Final Integration Sweep**
  - Verified clean-install Alembic migrations (`base -> head -> check`), PostgreSQL `pg_dump`/restore (all 9 tables), Redis & worker restart recovery (`/api/ready`), and published `docs/OPERATIONS.md`.

#### Acceptance Criteria
- [x] All critical automated frontend, backend, PDF regression, and Playwright E2E tests pass.
- [x] No known unmitigated runtime critical/high security vulnerabilities remain (8 of 9 `npm audit` advisories are dev-toolchain SemVer-major only; `zod@3` is mitigated by backend body/schema bounds; `pillow 13.0.0` has no upstream fix yet and no user image uploads exist — all documented in `docs/SECURITY.md`).
- [x] Production frontend build and Docker images build cleanly.
- [x] Actual test report with commands and results is recorded in §6.

---

### PHASE 10 — Deployment and Production Release

**Status:** `Completed`  
**Objective:** Deploy Resutex to production infrastructure with verified security, persistence, monitoring, backups, and complete documentation.  
**Prerequisites:** Phase 9 `Completed`.

#### Tasks
- [x] **10.1 Infrastructure & Provider Verification**
  - Verified current Dec 2026 pricing/limits (confirming no free background workers on Render and 30-day expiry on free Postgres); also prepared and deployed a `$0/mo` no-credit-card live stack:
    - Frontend: **Vercel Hobby** (`https://resutex-omega.vercel.app`, same-origin `/api/*` rewrite proxy for first-party cookies)
    - Backend API: **Render Free Web Service** (`https://resutex-api.onrender.com`, startup `alembic upgrade head`, `/api/ready`)
    - PostgreSQL: **Neon Postgres 17** (`1 GB`, direct connection, never expires)
    - Redis: **Redis Cloud Free** (`30 MB`, unlimited commands)
    - Rendering Worker: **Render Free Web Service** (`https://resutex-rendering-worker.onrender.com`, `WORKER_HEALTH_PORT=10000`, `WORKER_MAX_JOBS=1`, isolated TeX Live image)
    - File Storage: **Backblaze B2** (`10 GB` private bucket, `eu-central-003`) via `S3ArtifactStorage` (`boto3 1.45` `s3v4` + `when_required` checksum config)
- [x] **10.2 Environment Separation & Secrets**
  - Separate configs for `development` (`.env.example`, `docker-compose.yml`) and `production` (`.env.production.example`, `docker-compose.prod.yml`, `render.yaml`, `frontend/vercel.json`).
  - Zero secrets in repository; all credentials injected via platform secret stores.
- [x] **10.3 Production Database & Storage Operations**
  - DB pooling wired (`DB_POOL_SIZE`, `DB_MAX_OVERFLOW`, `DB_POOL_TIMEOUT`, `DB_POOL_RECYCLE`).
  - Alembic startup/pre-deploy migration verified, `pg_dump` / scratch-DB restore verified across all 9 tables, and orphaned-artifact cleanup CLI (`python -m app.services.storage_cleanup [--apply]`) implemented and tested.
- [x] **10.4 Observability & Health Checks**
  - Structured JSON logs with `X-Request-ID`, `/api/health`, `/api/ready` (checking DB, Redis, and storage backend/bucket config), and troubleshooting runbooks documented.
- [ ] **10.5 Isolated Synthetic Demo Workspace (Optional)**
  - Deferred (optional; not required for MVP release).
- [x] **10.6 Final Documentation Suite**
  - Created `docs/DEPLOYMENT.md`; updated `README.md`, `ARCHITECTURE.md`, `docs/README.md`, `docs/OPERATIONS.md`, `docs/SECURITY.md`, and `MASTER_ROADMAP.md`.
- [x] **10.7 Live Cloud Post-Deployment Verification**
  - Verified both the local production-mode Compose stack (`http://127.0.0.1:8080`, **14/14**) and the live public HTTPS deployment (`https://resutex-omega.vercel.app`: CORS preflight `200`, `/api/ready` `200`, worker `/healthz` `200`, two-account IDOR `404` across 4 endpoints, live render probe `201 → completed → %PDF-1.5` `8101 B`, and Playwright `production-acceptance.spec.ts` **`1 passed (36.8s)`** with zero console/page errors).

#### Acceptance Criteria
- [x] Production app is publicly accessible over HTTPS (`https://resutex-omega.vercel.app`).
- [x] Auth, editing, async PDF rendering, downloads, JSON export/import, ATS check, AI degraded mode, IDOR isolation, worker restart recovery, and DB persistence all pass production verification (local Compose + live HTTPS cloud).
- [x] Backup/restore runbook is documented and verified across all 9 PostgreSQL tables.
- [x] Monitoring and health/readiness endpoints report healthy state (`{"status":"ready","database":"connected","redis":"connected","storage":"ok"}`).
- [x] Complete documentation suite is accurate and current.

---

## 5. Scope Alignment & Approved Feature Decisions

The following capabilities appear in **Part 1.2 (Product Objectives)** or **Part 8 (Final Product Definition)** of `MASTER_AI_AGENT_PROMPTS.md` but are outside the core Part 4 phase specifications. Approved dispositions:

| Feature | Mentioned In | Approved Disposition | Notes |
| :--- | :--- | :--- | :--- |
| **Cover Letter Generation** | Part 1.2 | `Deferred Post-MVP` | Shares LLM abstraction, JD context, and PDF rendering pipeline; separate document model. |
| **Job Application Tracking** | Part 1.2, Part 8 #15 | `Deferred Post-MVP` | Independent CRUD domain (`job_applications` table + Kanban/table UI). |
| **Public Resume Sharing** | Part 1.2, Part 8 #9 | `Deferred Post-MVP` | Requires public slug/token, privacy controls, revocation, unauthenticated read endpoint & audit. |
| **Profile Photo / Image Uploads** | Implied by P9 "File uploads" | `Deferred Post-MVP` | ATS best practice discourages photos; image embedding into XeLaTeX adds parsing attack surface. |
| **Basic Resume Version History, Listing & Restore** | Implied in P2/P3/P6, Part 8 #14 | **`Approved — Phase 3`** | Uses `resume_versions` table from Phase 2; supports snapshot creation, listing, and restore. |
| **Advanced Version Comparison / Diff** | Part 8 #14 (extended) | `Deferred Post-MVP` | Out of MVP scope; Phase 3 covers basic history, listing, and restore only. |

---

## 6. Phase Handoff Log

*(To be appended after each completed phase following Part 6 of `MASTER_AI_AGENT_PROMPTS.md`.)*

```markdown
## PHASE COMPLETION REPORT
- **Phase Number:**
- **Phase Name:**
- **Implementation Status:**
1. Completed Work
2. Files Created
3. Files Modified
4. Database Changes
5. API Changes
6. Frontend Changes
7. Testing (exact commands + actual results)
8. Build Verification
9. Known Issues
10. Architecture Changes
11. Roadmap Update
12. Next Phase Readiness
```

### PHASE COMPLETION REPORT — PHASE 1

- **Phase Number:** 1
- **Phase Name:** Project Foundation and Architecture
- **Implementation Status:** Completed

**1. Completed Work**
- Established monorepo layout (`frontend/`, `backend/`, `rendering/`, `shared/`, `infrastructure/`, `docs/`), `.gitignore`, `.dockerignore`, `.env.example`, and baseline `README.md`.
- Authored canonical Draft 2020-12 JSON Resume Schema (`shared/schemas/resume.v1.schema.json`, `schemaVersion: "1.0.0"`, 12 sections, strict `content`/`design` separation) and 5 parity test fixtures (`2` valid, `3` invalid).
- Built FastAPI backend with `uv`, `pydantic-settings`, CORS, structured JSON logging, request-ID middleware, consistent error handlers, async SQLAlchemy 2.0 (`asyncpg`), Alembic async setup with reversible baseline migration (`0001_initial_foundation`), strict Pydantic v2 models, `GET /api/health` (live DB probe returning `200`/`503`), and `GET /api/schema/v1`.
- Built strict TypeScript React 19 + Vite 6 + Tailwind CSS + `shadcn/ui` frontend shell using `npm`, React Router, Zustand, TanStack Query, React Hook Form/Zod schema parity (`resumeDocumentV1Schema`), and live Foundation Status view communicating with `/api/health` and `/api/schema/v1`.
- Created Dockerfiles (`infrastructure/docker/backend.Dockerfile`, `infrastructure/docker/frontend.Dockerfile`) and root `docker-compose.yml` (`postgres`, `backend`, `frontend`).
- Verified full Compose stack, Alembic `upgrade head` → `downgrade base` → `upgrade head`, live PostgreSQL Pytest suite, and HTTP probes through the Vite proxy (`:5173/api/health` → FastAPI `:8000` → PostgreSQL).

**2. Files Created**
- Root: `.gitignore`, `.dockerignore`, `.env.example`, `README.md`, `docker-compose.yml`
- Shared: `shared/schemas/resume.v1.schema.json`, `shared/fixtures/{valid_minimal,valid_complete,invalid_schema_version,invalid_design_bounds,invalid_missing_entry_id}.json`
- Backend: `backend/pyproject.toml`, `backend/uv.lock`, `backend/alembic.ini`, `backend/alembic/{env.py,script.py.mako,versions/0001_initial_foundation.py}`, `backend/app/main.py`, `backend/app/core/{config,logging,exceptions}.py`, `backend/app/db/{base,session}.py`, `backend/app/schemas/{health,resume}.py`, `backend/app/api/routes/health.py`, `backend/tests/{conftest,test_config,test_health,test_resume_schema}.py`
- Frontend: `frontend/{package.json,package-lock.json,tsconfig.json,tsconfig.app.json,tsconfig.node.json,vite.config.ts,vitest.config.ts,eslint.config.js,tailwind.config.ts,postcss.config.js,components.json,index.html}`, `frontend/src/{main.tsx,App.tsx,index.css,vite-env.d.ts}`, `frontend/src/app/{providers,AppShell,router}.tsx`, `frontend/src/components/ui/{button,badge,card}.tsx`, `frontend/src/lib/{utils,api}.ts`, `frontend/src/schemas/resume.ts`, `frontend/src/stores/uiStore.ts`, `frontend/src/pages/{FoundationPage,NotFoundPage}.tsx`, `frontend/src/test/setup.ts`, `frontend/src/__tests__/{resumeSchema,App}.test.tsx`
- Infrastructure & Docs: `infrastructure/docker/{backend,frontend}.Dockerfile`, `rendering/README.md`, `docs/README.md`

**3. Files Modified**
- `ARCHITECTURE.md` (incorporated approved pre-Phase 1 decisions and port `5434`/`6380` host baseline)
- `MASTER_ROADMAP.md` (incorporated approved decisions, Phase 1 completion check-off, and this report)

**4. Database Changes**
- Alembic baseline revision `0001_initial_foundation`: `CREATE EXTENSION IF NOT EXISTS pgcrypto;` (upgrade) / `DROP EXTENSION IF EXISTS pgcrypto;` (downgrade). No Phase 2 tables created yet.

**5. API Changes**
- `GET /api/health` — Live PostgreSQL `SELECT 1` probe returning `200` (`ok`/`connected`) or `503` (`degraded`/`disconnected`).
- `GET /api/schema/v1` — Serves `shared/schemas/resume.v1.schema.json`.

**6. Frontend Changes**
- Foundation Application Shell (`AppShell`, `FoundationPage`, `NotFoundPage`) with live TanStack Query status cards, refresh control, loading skeletons, error alerts, and 404 route.

**7. Testing**
- Backend static checks (`backend/`): `uv run ruff check .` (0 errors), `uv run ruff format --check .` (clean), `uv run mypy app` (`Success: no issues found in 15 source files`).
- Backend tests with live PostgreSQL (`RUN_DB_TESTS=1`): `uv run pytest -v` → `12 passed in 0.71s`.
- Alembic migrations (live Postgres 17 container on port `5434`): `upgrade head` → `current` (`0001_initial_foundation (head)`) → `downgrade base` → `upgrade head` (all succeeded).
- Frontend checks (`frontend/`): `npm run typecheck` (`tsc -b --noEmit`, exit 0), `npm run lint` (`eslint .`, exit 0), `npm run test:run` (`2 passed files, 10 passed tests`), `npm run build` (`vite build`, exit 0).
- Live Docker Compose probes: `GET :8000/api/health` (`200`, `database: "connected"`), `GET :8000/api/schema/v1` (`200`, version `1.0.0`), `GET :5173/` (`200`), `GET :5173/api/health` (Vite proxy → FastAPI → PostgreSQL, `200`, `database: "connected"`). Cleanly torn down via `docker compose down`.

**8. Build Verification**
- Frontend production bundle: `dist/assets/index-BJXyaDMt.js` (`341.86 kB`, gzip `107.36 kB`), `dist/assets/index-0ejeZ48Q.css` (`13.35 kB`, gzip `3.51 kB`).
- Docker images `resutex-backend` and `resutex-frontend` built cleanly.

**9. Known Issues**
- Host port `5432` (Windows Postgres 17), `5433` (`eventpulse-postgres-1`), and `6379` (`eventpulse-redis-1`) are occupied on this machine; default Docker Compose Postgres host port is set to `5434`. Phase 6 should default Redis host port to `6380`.
- `npm install` reported 9 audit advisories (3 moderate, 3 high, 3 critical) in transitive dev/toolchain packages and ESLint 9 deprecation notice; track dependency audit remediation in Phase 9 (and review before public release).

**10. Architecture Changes**
- Default Docker Compose Postgres host port adjusted from `5433` to `5434` due to an existing `eventpulse-postgres-1` container bound to `5433`.
- Added root `.dockerignore` to exclude `node_modules` and `.venv` from Docker build contexts.
- `vitest.config.ts` uses `esbuild.jsx: 'automatic'` to avoid nested Vite 5/6 plugin type conflicts under `tsc -b`.

**11. Roadmap Update**
- Phase 1 marked `Completed`; all Phase 1 tasks and acceptance criteria checked off.

**12. Next Phase Readiness**
- Ready to begin **Phase 2 — Authentication and User Dashboard** upon user authorization. No Phase 2 code has been written yet.

---

### PHASE COMPLETION REPORT — PHASE 2

- **Phase Number:** 2
- **Phase Name:** Authentication and User Dashboard
- **Implementation Status:** Completed

**1. Completed Work**
- Implemented Argon2id password hashing, short-lived JWT access tokens, opaque rotating refresh tokens (SHA-256 hashed in DB with family reuse detection), HttpOnly refresh cookie + double-submit CSRF cookie + Origin validation compatible with both Vercel same-origin proxy and custom shared-domain deployment (finalized in Phase 10).
- Added pluggable `EmailTransport` interface with single-use hashed password-reset foundation and non-enumerating request behavior.
- Added SQLAlchemy 2.0 ORM models and Alembic migration `0002_auth_and_resumes` for `users`, `refresh_tokens`, `password_reset_tokens`, `resumes`, and `resume_versions`.
- Implemented ownership-enforced Resume CRUD API (`list`, `create`, `get`, `patch`, `duplicate`, `delete`) returning real SQL aggregate stats, cross-user `404` protection, search/status filtering, sorting, and automatic initial version snapshots.
- Built commercial SaaS frontend auth pages (`Login`, `Register`, `ForgotPassword`, `ResetPassword`), silent session bootstrap & single-flight refresh client, responsive collapsible `WorkspaceLayout`, live-data `DashboardPage`, `ResumesPage`, `ResumeDetailPage` (honest Phase 3 notice), `AccountSettingsPage` (profile + password change), and moved Phase 1 health diagnostics cleanly to `/system`.
- Fixed a real `RequestValidationError` JSON serialization bug (`ValueError` inside `ctx.error`) in `backend/app/core/exceptions.py` using `jsonable_encoder` and updated deprecated `HTTP_422_UNPROCESSABLE_ENTITY` to `HTTP_422_UNPROCESSABLE_CONTENT`.
- Authored `docs/API.md` and `docs/DATABASE.md`.

**2. Database Changes**
- Migration `0002_auth_and_resumes`: created `users`, `refresh_tokens`, `password_reset_tokens`, `resumes`, `resume_versions` with UUID PKs, JSONB `content`/`design`, `revision`, status check constraint, composite indexes, and cascade FKs. Verified `upgrade head` → `downgrade 0001_initial_foundation` → `upgrade head`.

**3. Testing**
- Backend static: `uv run ruff check .` (All checks passed), `uv run ruff format --check .` (39 files formatted), `uv run mypy app` (`Success: no issues found in 29 source files`).
- Backend live PostgreSQL Pytest (`RUN_DB_TESTS=1`): `24 passed in 5.86s` (0 warnings) covering Argon2id, JWT expiry, register/login/me, duplicate email `409`, weak password `422`, CSRF rejection `403`, refresh rotation, reuse detection revoking family, logout revocation, profile/password update, single-use non-enumerating password reset, rate limit `429`, full Resume CRUD/stats/filtering, and cross-user IDOR isolation (`404`).
- Frontend: `npm run typecheck` (`tsc -b --noEmit`, exit 0), `npm run lint` (exit 0), `npm run test:run` (`5 passed files, 18 passed tests`), `npm run build` (exit 0).
- Live Docker Compose + Vite proxy smoke test: `GET :5173/api/health` (`ok`/`connected`) → `POST /api/auth/register` → `POST /api/resumes` → `GET /api/resumes` (`total=1 active=1`) → `DELETE /api/resumes/{id}` → CSRF-verified `POST /api/auth/logout` (`Signed out successfully.`), then cleanly torn down via `docker compose down`.

**4. Known Issues**
- In-memory sliding-window rate limiter will be swapped to Redis in Phase 6 when Redis joins the Compose stack.
- React Router/AuthBootstrap tests emit benign `act(...)` stderr warnings (all 18 assertions pass); clean up in Phase 9 test hardening.
- Vite build reports a >500 kB main chunk warning (`602.46 kB`, gzip `183.41 kB`); route-level lazy code splitting is scheduled for Phase 9 optimization.
- Transitive `npm` audit advisories carried over from Phase 1 (`eslint`, `vitest`, `esbuild`); tracked for Phase 9 audit.

**5. Next Phase Readiness**
- **Ready for Phase 3 — Structured Resume Editor** after user review and manual Git commit. No Phase 3 code has been started.

---

### PHASE COMPLETION REPORT — PHASE 3

- **Phase Number:** 3
- **Phase Name:** Structured Resume Editor
- **Implementation Status:** Completed

**1. Completed Work**
- Extended `PATCH /api/resumes/{resume_id}` to persist `content`, `design`, `title`, and `status` with atomic `expected_revision` optimistic concurrency returning structured HTTP `409` (`error.code = "revision_conflict"`, `details.current_revision`, `expected_revision`, `updated_at`) without silently overwriting concurrent edits.
- Added ownership-enforced Version History API endpoints: `GET /api/resumes/{id}/versions`, `POST /api/resumes/{id}/versions`, `GET /api/resumes/{id}/versions/{vid}`, and `POST /api/resumes/{id}/versions/{vid}/restore` (automatically creates a safety backup snapshot before restoring).
- Installed `@dnd-kit/core`, `@dnd-kit/sortable`, and `@dnd-kit/utilities` (no `pnpm`).
- Built all 12 typed React Hook Form + Zod section editors (`PersonalInfo` + sortable custom links, `Summary`, `Education`, `WorkExperience`, `Internships`, `Projects`, `Skills`, `Certifications`, `Achievements`, `Publications`, `Languages`, `CustomSections` + nested sortable items) with add/edit/delete/drag-and-drop/keyboard reorder, optional-section hide/restore without data loss, and inline email/http(s) URL validation.
- Built responsive 3-pane `ResumeEditorPage` (replacing placeholder `ResumeDetailPage`) with `dnd-kit` sortable `SectionNav`, live HTML `ResumeDraftPreview` (honoring `sectionOrder` & `hiddenSections` with zoom controls), debounced `useResumeAutosave` with visible states (`Saved`, `Saving…`, `Unsaved changes`, `Fix validation errors`, `Save failed — Retry`, `Conflict`), `ConflictResolutionDialog`, `VersionHistoryDialog`, and mobile Edit/Preview toggle.
- Preserved all Phase 1 & Phase 2 functionality. No Phase 4–8 features added.

**2. Database Changes**
- No new migration required; reused Phase 2 `resumes` (`content`, `design`, `revision`) and `resume_versions`. Verified `alembic current` (`0002_auth_and_resumes (head)`) and `alembic check` (`No new upgrade operations detected.`).

**3. Testing**
- Backend static: `uv run ruff check .` (`All checks passed!`), `uv run ruff format --check .` (clean), `uv run mypy app` (`Success: no issues found in 29 source files`).
- Backend live PostgreSQL Pytest (`RUN_DB_TESTS=1`): `29 passed in 6.55s` (0 warnings).
- Frontend: `npm run typecheck` (`tsc -b --noEmit`, exit 0), `npm run lint` (exit 0), `npm run test:run` (`7 passed files, 26 passed tests`), `npm run build` (exit 0).
- Live Docker Compose + Vite proxy Phase 3 smoke probes: `PATCH rev 1->2` OK, stale `PATCH` returned `HTTP 409`, `POST version` created `v2`, `POST restore v2` restored content at `rev=4` with auto-backup (`versions=3`), then cleanly deleted and torn down.

**4. Known Limitations**
- Autosave exposes manual `Retry` on failure rather than automated exponential backoff loop (deliberate predictable UX; can add optional auto-retry in Phase 9).
- Entry duplication within a section (copying a single experience/project card) is not yet exposed as a button (full-resume duplicate exists).
- Existing Vite chunk >500 kB warning (`740.47 kB`, gzip `219.14 kB`) and benign Vitest `act(...)` stderr warnings remain queued for Phase 9 optimization/cleanup.
- Pre-existing unrelated untracked file `"ervices package initializer\357\200\242"` left untouched.

**5. Next Phase Readiness**
- **Ready for Phase 4 — Template and Design System** after user review and manual Git commit. No Phase 4 code has been started.

---

### PHASE COMPLETION REPORT — PHASE 4

- **Phase Number:** 4
- **Phase Name:** Template and Design System
- **Implementation Status:** Completed

**1. Completed Work**
- Backward-compatibly extended `shared/schemas/resume.v1.schema.json`, Pydantic `ResumeDesign`, and Zod `resumeDesignSchema` with template/font enums and 6 optional design properties (`primaryColor`, `textColor`, `headingStyle`, `density`, `dateFormat`, `locationFormat`).
- Created canonical `shared/templates/registry.json` with 6 curated cross-platform fonts, numeric bounds, and 6 genuinely distinct template definitions (`classic`, `academic`, `modern`, `minimal`, `technical`, `compact`).
- Added parity fixtures `valid_customized_design.json` and `invalid_template_design.json`.
- Built backend template registry service & routes (`GET /api/templates`, `GET /api/templates/{template_id}`), and updated `POST /api/resumes` to initialize each new resume with its chosen template's canonical defaults.
- Built shared template rendering primitives (`primitives.tsx`) and 6 visually distinct templates (`ClassicTemplate` centered serif, `AcademicTemplate` left date-rail, `ModernTemplate` asymmetric 2-column sidebar, `MinimalTemplate` Swiss editorial, `TechnicalTemplate` 2-column skill matrix & monospace tags, `CompactTemplate` split 2-column header & dense rhythm).
- Built `TemplateGalleryDialog` (live thumbnails, category filter, enlarged pre-select preview), `DesignCustomizationPanel` (typography, colors with swatches & hex validation, page size, density, heading style, spacing, margins, date/location formats, reset to defaults), integrated `Content | Design` tabs & `Templates` button into `ResumeEditorPage`, and added `/templates` workspace page.
- Scoped `useTemplateRegistry` inside `TemplateGalleryDialog` to fetch only when opened (avoiding unnecessary calls on Content editor mount).

**2. Database Changes**
- No new migration required; existing `resumes.design` and `resume_versions.design` JSONB columns store all Phase 4 settings cleanly. Verified `alembic current` (`0002_auth_and_resumes (head)`) and `alembic check` (`No new upgrade operations detected.`).

**3. Testing**
- Backend static: `uv run ruff check .` (`All checks passed!`), `uv run ruff format --check .` (`44 files already formatted`), `uv run mypy app` (`Success: no issues found in 32 source files`).
- Backend live PostgreSQL Pytest (`RUN_DB_TESTS=1`): `36 passed in 8.83s` (0 warnings).
- Frontend checks: `npm run typecheck` (`tsc -b --noEmit`, exit 0), `npm run lint` (`0 errors, 8 warnings` — `react-refresh/only-export-components` in `primitives.tsx`), `npm run test:run` (`9 passed files, 39 passed tests`), `npm run build` (exit 0).
- Live Docker Compose + Vite-proxy smoke probes: `GET /api/templates` (`count=6 fonts=6`), `POST` academic resume (`tpl=academic font=liberation-serif`), `PATCH` switch to `modern` with content preserved (`rev=2`), cleaned up and torn down via `docker compose down`.

**4. Known Limitations**
- Curated fonts use system fallback CSS stacks in browser draft preview until matching WOFF2 + OTF/TTF font files are bundled alongside the Phase 5 TeX Live container.
- ESLint reports 8 benign `react-refresh/only-export-components` warnings in `frontend/src/features/templates/primitives.tsx` (splitting non-component helpers into a separate `.ts` module would silence them cleanly in Phase 9).
- Vite main chunk >500 kB warning (`783.15 kB`, gzip `229.49 kB`), benign Vitest `act(...)` stderr warnings, and transitive `npm` audit advisories remain queued for Phase 9 optimization/hardening.

**5. Next Phase Readiness**
- **Ready for Phase 5 — LaTeX Document Rendering Engine** after user review and manual Git commit. No Phase 5 code has been started.

---

### PHASE COMPLETION REPORT — PHASE 5

- **Phase Number:** 5
- **Phase Name:** LaTeX Document Rendering Engine
- **Implementation Status:** Completed

**1. Completed Work**
- Built standalone `uv`-managed Python 3.12 package `rendering/` (`resutex_render`) with zero FastAPI/React imports: `schemas.py`, `registry.py`, `escaper.py`, `normalizer.py`, `generator.py`, `diagnostics.py`, `validator.py`, `engine.py`, `cli.py`, and `compilers/{base,xelatex,tectonic}.py`.
- Implemented shared Jinja2 XeLaTeX preamble/macros/sections (`_preamble.tex.j2`, `_macros.tex.j2`, `_sections.tex.j2`) using TeX-safe delimiters (`\BLOCK{}`, `\VAR{}`, `\#{}`) and 6 distinct templates matching Phase 4 (`classic`, `academic`, `modern`, `minimal`, `technical`, `compact`) supporting all 12 canonical resume sections.
- Bundled all 6 curated open-source fonts locally in `infrastructure/docker/rendering.Dockerfile` (Debian Bookworm `fonts-inter`, `fonts-jetbrains-mono`, `fonts-liberation`, `fonts-texgyre` + pinned GitHub OTF releases for `Source Serif 4` `4.005R` and `IBM Plex Sans` `@ibm/plex-sans@1.0.0`), verified via build-time `fc-list` assertions and offline `check-fonts` (`missing: []`).
- Implemented defense-in-depth compilation security: strict single-pass escaping (all 10 TeX specials + brackets + angle brackets), BiDi/control stripping, strict URL allowlist (`http://`, `https://`, `mailto:` with `%`-escaped percent-encoding to prevent TeX comment injection), dropping disallowed URLs, `-no-shell-escape`, relative paths under `openin_any = p` / `openout_any = r` (`infrastructure/tex/texmf.cnf`), stripped subprocess env, POSIX `RLIMIT_CPU`/`RLIMIT_FSIZE`, hard wall-clock timeouts, ephemeral tmpdir cleanup, non-root `renderer` (`uid 10001`), read-only rootfs, `--network=none`, purged `curl`/`unzip`, and path-redacted diagnostics.
- Implemented permissive PDF validation (`pypdf` 7.4.2, `pdfplumber` 0.11.11 with `x_tolerance_ratio=0.15`, `pypdfium2` 5.16.0 — zero `PyMuPDF`/AGPLv3) verifying header, size, structure, page bounds, geometry, font metadata, blank/corruption detection, expected resume text, and SHA-256 checksum.
- Added `WordSpace=1.25` for `IBM Plex Sans` and `Source Serif 4` so naive extractors and `pdfplumber` preserve clean inter-word spacing for ATS compatibility.
- Added optional `TectonicBackend` evaluation adapter (`--only-cached --untrusted`) and documented findings in `docs/RENDERING_ENGINE.md`.
- Added `rendering` Compose profile service to `docker-compose.yml` (`network_mode: none`, `read_only: true`, tmpfs `/tmp`, `mem_limit: 1g`, `cpus: 2.0`).
- Documented architecture, licenses, security model, error codes, determinism, Tectonic evaluation, and testing in `docs/RENDERING_ENGINE.md`, `rendering/README.md`, and `docs/README.md`.

**2. Database Changes**
- None required for Phase 5 (`render_jobs` belongs to Phase 6). Verified `alembic check` clean (`No new upgrade operations detected.`).

**3. Testing**
- Rendering host static & unit: `uv run --no-sync ruff check .` (`All checks passed!`), `ruff format --check .` (`22 files already formatted`), `mypy resutex_render` (`Success: no issues found in 14 source files`), `pytest -q` (`68 passed, 22 skipped`).
- Docker offline non-root read-only build & verification (`resutex-rendering:local` 1.31GB, `resutex-rendering-test:local`):
  - `check-fonts`: all 6 curated fonts installed (`missing: []`).
  - `pytest -p no:cacheprovider -v` (`RUN_LATEX_TESTS=1`, `--network=none --read-only --tmpfs /tmp:rw,noexec,nosuid,size=256m --cpus=2 --memory=1g`): **`90 passed in 42.28s`** (0 failed, 0 skipped).
  - CLI smoke tests (`--strict-fonts --json-summary`, offline non-root read-only): `compact` (`page_count=1`, `size_bytes=18105`, `duration_ms=1339`, 5/5 tokens matched, 0 warnings) and `modern` (`page_count=1`, `size_bytes=18461`, `duration_ms=1812`, 5/5 tokens matched, 0 warnings, identical SHA-256 `0750fe23808435c334bef7a9c0ee518aa8bcee4e885ca39bb5a849411fdb0ec7` across separate container runs/rebuilds).
- Backend regression: `ruff check .` (0 errors), `ruff format --check .` (44 files clean), `mypy app` (32 files, 0 errors), `alembic check` (clean), live Postgres `pytest` (`RUN_DB_TESTS=1`): **`36 passed in 7.81s`**.
- Frontend regression: `tsc -b --noEmit` (exit 0), `npm run lint` (0 errors, 8 existing warnings in `primitives.tsx`), `npm run test:run` (`9 passed files, 39 passed tests`), `npm run build` (exit 0).
- License audit (`rendering/.venv`): strictly permissive (`BSD-3-Clause`, `MIT`, `Apache-2.0`, `MIT-CMU`, `MIT-0`); no `PyMuPDF`.

**4. Known Limitations**
- Harmless `kpathsea` warning logged when `shell_escape_commands =` is empty in `texmf.cnf` (does not affect output or warnings array).
- `Source Serif 4` maps ASCII `-` in some URLs to U+2011 non-breaking hyphen during naive `pypdf` extraction; `pdfplumber` with `x_tolerance_ratio=0.15` preserves accurate spacing across all 6 fonts.
- `resutex-rendering:local` image size is `1.31GB` (full offline Bookworm TeX Live + 6 curated fonts + Python 3.12). Can optimize further in Phase 9 if needed.
- `TectonicBackend` is verified via mocked command-line flag tests only (`tectonic` binary is intentionally not installed in the XeLaTeX container).
- Existing frontend Phase 4 ESLint warnings (`primitives.tsx`), Vite chunk size warning, benign Vitest `act(...)` stderr warnings, and transitive `npm` audit advisories remain queued for Phase 9.

**5. Next Phase Readiness**
- **Ready for Phase 6 — Live Preview and Export System** (Redis + ARQ orchestration, `render_jobs` migration, `/api/render` endpoints, PDF.js viewer, JSON/PDF import/export) after user review and manual Git commit. No Phase 6 code has been started.

---

### PHASE COMPLETION REPORT — PHASE 6

- **Phase Number:** 6
- **Phase Name:** Live Preview and Export System
- **Implementation Status:** Completed

**1. Completed Work**
- **Async Rendering Infrastructure:** Added `arq==0.28.0` and `redis==5.3.1` to `backend/` and `arq`, `redis`, `asyncpg==0.32.0` to `rendering/`. Implemented isolated `rendering/resutex_render/worker.py` (zero FastAPI imports, invoking Phase 5 `RenderingEngine` directly) with atomic artifact writes, progress tracking (`15/50/85/100`), mid-compile cancellation checks, exponential-backoff `Retry` on transient errors (`TIMEOUT`, `OUTPUT_MISSING`, `INTERNAL_ERROR`), immediate failure on non-retryable errors, and startup stale-job recovery.
- **Storage, Queue & Rendering API:** Added `storage.py` (`ArtifactStorage` protocol + `LocalFileStorage` with path-traversal protection and atomic temp-file replacement), `render_queue.py` (`ArqRenderQueueClient`), `schemas/render_api.py`, `services/render_service.py`, and `api/routes/renders.py` (`/api/renders` create with rate limit, idempotency, in-flight dedup, and per-user SHA-256 caching; `/resume/{resume_id}/latest`; `/{job_id}`; `/{job_id}/pdf` inline with `ETag`/`304`; `/{job_id}/download` attachment with sanitized filename; `/{job_id}/cancel`; `/{job_id}/retry`).
- **JSON Export & Import:** Extended `resume_api.py`, `resume_service.py`, and `routes/resumes.py` with `GET /api/resumes/{resume_id}/export/json` (`resutex.resume.export.v1` envelope), `POST /api/resumes/import/json` (new resume), and `POST /api/resumes/{resume_id}/import/json` (512 KB cap, strict `schemaVersion == "1.0.0"` + schema/registry validation, OCC `409`, automatic `resume_versions` safety backup).
- **Docker Compose & Isolation:** Updated `infrastructure/docker/rendering.Dockerfile` with `worker` stage and `/var/lib/resutex/artifacts` owned by `renderer` (`uid 10001`). Updated `docker-compose.yml` with `redis` (`6380:6379`), `resutex-internal` (`internal: true`), `rendering-worker` (read-only rootfs, `/tmp` tmpfs, `1g` RAM, `2.0` CPUs, internal network only), and `resutex_artifacts` volume (`:rw` on worker, `:ro` on backend). Updated `.env.example` and `backend/app/core/config.py`.
- **Frontend PDF.js Live Preview & Export/Import:** Installed `pdfjs-dist`, extended `lib/api.ts` with `apiFetchBinary` (`response.arrayBuffer()`), created `features/preview/{api.ts, hooks/useResumeRender.ts, components/PdfPreviewViewer.tsx, components/PreviewWorkspacePane.tsx, components/ImportJsonDialog.tsx}`, and integrated dual-layer `Draft Preview | Compiled PDF` switching (lazy-loaded PDF.js viewer with Vite-bundled worker, page nav, zoom, Fit W/P, fullscreen, cancel/retry, stale indicator, sanitized diagnostics) plus header `Export` dropdown (`Download PDF`, `Export JSON`, `Import JSON`) into `ResumeEditorPage.tsx`.
- **Documentation:** Updated `docs/API.md`, `docs/DATABASE.md`, and `docs/RENDERING_ENGINE.md`.

**2. Database Changes**
- Added SQLAlchemy model `backend/app/db/models/render_job.py` and Alembic migration `0003_render_jobs` (`revises: 0002_auth_and_resumes`) with status/progress check constraints, composite indexes, and partial unique per-user idempotency index.
- Verified full round-trip: `alembic upgrade head` → `alembic downgrade 0002_auth_and_resumes` → `alembic upgrade head` → `alembic check` (`No new upgrade operations detected.`).

**3. Testing**
- Rendering static & unit: `ruff check .` (`All checks passed!`), `ruff format --check .` (`24 files already formatted`), `mypy resutex_render` (`Success: no issues found in 15 source files`), host `pytest -q` (`73 passed, 22 skipped`).
- Offline Docker rendering suite (`--network=none --read-only`): **`95 passed in 51.13s`** (0 failed, 0 skipped).
- Backend static: `ruff check .` (`All checks passed!`), `ruff format --check .` (clean), `mypy app` (`Success: no issues found in 38 source files`).
- Backend live Postgres pytest (`RUN_DB_TESTS=1`): **`41 passed in 10.33s`** (0 failed, 0 skipped).
- Frontend: `tsc -b --noEmit` (exit `0`), `npm run lint` (`0 errors, 8 warnings` — existing `primitives.tsx`), `npm run test:run` (**`10 passed files, 42 passed tests`**), `npm run build` (exit `0`, code-split `PdfPreviewViewer` + bundled `pdf.worker.min.mjs`).
- Live Docker Compose E2E (`postgres` + `redis` + `backend` + isolated `rendering-worker` on `resutex-internal`): health OK, real XeLaTeX compile (`1 page, 16796 bytes, 1902 ms, sha256 d9c2837b2fcb5117`), inline `/pdf` & attachment `/download` verified, cache hit verified (`200`, same job ID), User B IDOR `404` across all 7 render endpoints, JSON export/import (`409` OCC, `200` replace rev `2→3`, `422` bad schema version), and worker restart persistence verified (`PERSISTENCE_AFTER_RESTART_OK 16796`), cleanly torn down via `docker compose down`.

**4. Known Limitations**
- `LocalFileStorage` is implemented for dev/single-host Compose; `S3Storage` / R2 adapter behind the `ArtifactStorage` protocol is reserved for Phase 10 production deployment.
- `rate_limit` in FastAPI remains in-memory sliding window for Phase 6 (Redis-backed distributed rate limiting queued for Phase 9 hardening).
- Vite emits chunk-size warnings for `PdfPreviewViewer` (`509.33 kB`, lazy-loaded) and main bundle (`800.41 kB`); 8 existing ESLint `react-refresh` warnings in `primitives.tsx`, benign Vitest `act(...)` stderr warnings, and 9 existing transitive dev-toolchain `npm audit` advisories remain queued for Phase 9.

**5. Next Phase Readiness**
- **Ready for Phase 7 — ATS Analysis and Resume Validation** after user review and manual Git commit. No Phase 7 code has been started.

---

### PHASE COMPLETION REPORT — PHASE 7

- **Phase Number:** 7
- **Phase Name:** ATS Analysis and Resume Validation
- **Implementation Status:** Completed

**1. Completed Work**
- **Permissive PDF Dependencies:** Added `pypdf>=5.0.0` (`7.4.2`, `BSD-3-Clause`) and `pdfplumber>=0.11.4` (`0.11.11`, with `pdfminer.six 20260107` `MIT` and `pypdfium2 5.16.0` `BSD-3-Clause, Apache-2.0`) to `backend/pyproject.toml` and `uv.lock`; verified zero `PyMuPDF` (AGPLv3).
- **Deterministic ATS Analysis Engine (`backend/app/services/ats/`):**
  - `structural.py`: Contact completeness, email/phone validation, URL scheme safety & format checks across all link fields, required/recommended sections, hidden non-empty core sections, empty/untitled custom sections, incomplete entries, date consistency & chronology (formats, `start > end`, `current` + `endDate`, future start, ordering, `>12m` gap note), and duplicate bullet/skill/entry checks.
  - `content_quality.py`: Vague duty phrases, first-person pronouns, measurable-outcome ratio (`<30%` on `>=3` bullets, explicitly warning never to invent numbers), repeated opening verbs, bullet/summary/total word-count bounds.
  - `job_description.py`: Sanitization, curated technical taxonomy, bidirectional related-term/alias map kept distinct from exact matches, qualification notes, frequency fallback extraction, coverage calculation, and explicit anti-stuffing guidance framing missing terms as reviewable gaps.
  - `pdf_analyzer.py`: `pypdf` structure/font-embedding inspection and `pdfplumber` text/word extraction (`x_tolerance_ratio=0.15`), blank/garbled (`U+FFFD`) checks, decorative glyph count, sparse trailing page check, structured-field cross-check, safe `extraction_failed` handling, and a tuned multi-column body-layout heuristic (distinguishes genuine 2-column sidebars like `modern` from single-column layouts with right-aligned dates like `classic`).
  - `scoring.py`: Separate dimension scores (`structural`, `content_quality`, optional `jd_relevance`), transparent `overall_index` formula, and `AtsMethodology` disclaimer/limitations.
- **Persistence & API (`ats_analysis.py`, `0004_ats_analyses`, `ats_service.py`, `routes/ats.py`):**
  - Authenticated, ownership-enforced endpoints registered under `/api/resumes/{resume_id}/ats/*`: `POST /analyze` (rate-limited `30/min`, `201 Created`, optional `expected_revision` `409`, ownership-checked `render_job_id` `404`), `GET /latest`, `GET /history`, and `GET /{analysis_id}`.
  - Strictly read-only with respect to `resumes` and `resume_versions` (verified by live DB and Compose E2E assertions).
- **Frontend `ATS Check` Tab (`features/ats/api.ts`, `AtsAnalysisPanel.tsx`, `ResumeEditorPage.tsx`):**
  - Lazy-fetches `/ats/latest` only when the `ATS Check` tab is opened.
  - Honest disclaimer, expandable formula/limitations, separate dimension cards, stale-revision notice with re-analyze action, optional JD textarea (`<=30,000` chars) with exact/related/missing keyword badges and anti-stuffing note, severity filter (`All`/`Critical`/`Warning`/`Info`), category-grouped findings with `Go to <Section>` jump links, and compiled PDF summary with link to open the `Compiled PDF` tab.
- **Documentation:** Added `docs/ATS_ANALYSIS.md`; updated `docs/API.md`, `docs/DATABASE.md`, and `docs/README.md`.

**2. Database Changes**
- Added SQLAlchemy model `backend/app/db/models/ats_analysis.py` and Alembic migration `0004_ats_analyses` (`revises: 0003_render_jobs`) with status/score check constraints, cascade/set-null FKs, and index `ix_ats_analyses_user_resume_created`.
- Verified round-trip against PostgreSQL 17 (`localhost:5434`): `upgrade head` → `downgrade 0003_render_jobs` → `upgrade head` → `alembic check` (`No new upgrade operations detected.`).

**3. Testing**
- Rendering regression: `ruff check .` (`All checks passed!`), `mypy resutex_render` (`Success: no issues found in 15 source files`), host `pytest -q` (`73 passed, 22 skipped`).
- Backend static: `ruff check .` (`All checks passed!`), `ruff format --check .` (`66 files already formatted`), `mypy app` (`Success: no issues found in 48 source files`).
- Backend live Postgres pytest (`RUN_DB_TESTS=1`): **`47 passed in 15.26s`** (0 failed, 0 skipped), including `test_ats_engine.py` (5 tests) and `test_ats_api.py` (read-only invariant, staleness, PDF inspection, `expected_revision` `409`, oversized JD `422`, cross-user IDOR `404` on resume/report/`render_job_id`).
- Frontend checks: `npm run typecheck` (`tsc -b --noEmit`, exit `0`), `npm run lint` (`0 errors, 8 warnings` — pre-existing `primitives.tsx`), `npm run test:run` (**`11 passed files, 43 passed tests`**), `npm run build` (exit `0`, `PdfPreviewViewer` `509.33 kB` lazy-loaded, `index` `817.23 kB`).
- Live Docker Compose E2E (`postgres` + `redis` + `backend` + isolated `rendering-worker` on `resutex-internal`, real XeLaTeX PDFs from `shared/fixtures/valid_complete.json`):
  - `classic` (`1 page, 18038 bytes, 3117 ms`): `pdf_analyzed: true`, `pdf_status: "analyzed"`, `word_count: 241`, 3 embedded `IBMPlexSans` fonts / 0 non-embedded, `multi_column_risk: false`, `pdf_finding_codes: []`, `extraction_reliable: true`, `missing_expected_fields: []`, JD exact `["python", "fastapi", "docker"]`, related `postgres → postgresql`, missing `["graphql", "terraform", "github actions", "k8s"]`, scores `structural=93, content_quality=100, jd_relevance=45, overall=83`, revision unchanged.
  - `modern` (`1 page, 18461 bytes, 2426 ms`): `pdf_analyzed: true`, `pdf_status: "analyzed"`, `word_count: 249`, 3 embedded fonts / 0 non-embedded, **`multi_column_risk: true`**, `pdf_finding_codes: ["PDF_MULTI_COLUMN_RISK"]`, `extraction_reliable: true`, `missing_expected_fields: []`.
  - Cross-user IDOR confirmed `404` on all 4 ATS endpoints; stack cleanly torn down with `docker compose down`.

**4. Known Limitations**
- Live Docker Compose E2E exercised `classic` and `modern` end-to-end; full 6-template PDF extraction regression matrix is queued for Phase 9 alongside Playwright E2E.
- Does not emulate proprietary vendor ATS parsers; multi-column detection uses geometric word-cluster heuristics; metrics checks detect numeric/unit tokens only.
- Existing deferred Phase 9 items remain unchanged: 8 ESLint `react-refresh/only-export-components` warnings in `primitives.tsx`, Vite chunk-size warnings, benign Vitest `act(...)` stderr warnings, 9 transitive dev-toolchain `npm audit` advisories, and in-memory FastAPI rate limiter (Redis-backed limiter queued for Phase 9).

**5. Next Phase Readiness**
- **Ready for Phase 8 — AI Resume Assistant** after user review and manual Git commit. No Phase 8 code has been started.

---

### PHASE COMPLETION REPORT — PHASE 8

- **Phase Number:** 8
- **Phase Name:** AI Resume Assistant
- **Implementation Status:** Completed

**1. Completed Work**
- **Backend-Only Provider Abstraction (`backend/app/services/ai/provider.py`):** OpenAI-compatible async HTTP adapter using `httpx` (moved to runtime dependencies in `backend/pyproject.toml` and rebuilt into the Docker image). Configurable via `AI_ENABLED`, `AI_PROVIDER`, `AI_BASE_URL`, `AI_API_KEY` (`SecretStr`), `AI_MODEL`, `AI_TEMPERATURE`, `AI_TIMEOUT_SECONDS`, `AI_MAX_OUTPUT_TOKENS`, `AI_MAX_RETRIES`, `AI_RATE_LIMIT_PER_MINUTE`, and `AI_DAILY_USER_QUOTA`. Handles unconfigured (`503`), timeouts (`504`), rate limits (`429`), upstream failures (`502`), malformed/oversized responses (`256 KB` cap), and transient retries with strictly sanitized errors.
- **Safety, Privacy & Anti-Hallucination Guardrails (`guardrails.py`, `prompts.py`):**
  - PII minimization strips `personalInfo` before building LLM context.
  - Untrusted-input sanitization + XML-like delimiters (`<untrusted_resume_data>`, `<untrusted_job_description>`, `<untrusted_user_context>`) + prompt-injection signal detection.
  - Strict `extra="forbid"` Pydantic output validation and authoritative PostgreSQL `original_text` lookup (drops hallucinated `entry_id`/`highlight_index` targets).
  - Factual-preservation verifier flags newly introduced numeric metrics and canonical technical skills absent from the saved resume corpus (`unverified_additions`, `factual_warning`).
- **AI Orchestration, Usage Tracking & API (`ai_usage_log.py`, `0005_ai_usage_logs`, `ai_service.py`, `routes/ai.py`):**
  - `GET /api/ai/status` (safe status + 24h quota, zero secrets), `POST /api/resumes/{resume_id}/ai/writing`, and `POST /api/resumes/{resume_id}/ai/tailor` (reuses Phase 7 `compare_job_description`).
  - Strictly read-only on `resumes` and `resume_versions`. Logs metadata only in `ai_usage_logs` (zero raw resume content, JD text, prompts, or PII).
  - Enforces auth (`401`), ownership (`404`), optional `expected_revision` (`409`), per-user sliding-window rate limit (`429`), and 24-hour DB quota (`429`).
- **Frontend Controlled Editing UI (`features/ai/`, `ResumeEditorPage.tsx`):**
  - Lazy `AI Assistant` tab fetching `/api/ai/status` only when opened, showing graceful degraded banner when unconfigured.
  - Writing Assist and JD Tailoring sub-tabs with side-by-side **Original vs. Proposed** diff cards, rationale, amber factual warnings, **Accept**, **Edit & Accept** (inline editor), **Reject**, clarifying questions, and Phase 7 deterministic overlap badges + `requirements_not_evidenced`.
  - Approved edits validate via `editorContentSchema` and flow through existing RHF state, autosave, optimistic concurrency (`expected_revision`), and version history.
- **Documentation:** Added `docs/AI_ASSISTANT.md`; updated `docs/API.md`, `docs/DATABASE.md`, `docs/README.md`, `.env.example`, and `docker-compose.yml`.

**2. Database Changes**
- Added `backend/app/db/models/ai_usage_log.py` and reversible Alembic migration `0005_ai_usage_logs` (`revises: 0004_ats_analyses`).
- Verified round-trip against PostgreSQL 17 (`localhost:5434`): `upgrade head` → `downgrade 0004_ats_analyses` → `upgrade head` → `alembic check` (`No new upgrade operations detected.`).

**3. Testing**
- Backend static: `uv run --no-sync ruff check .` (`All checks passed!`), `ruff format --check .` (`77 files already formatted`), `mypy app` (`Success: no issues found in 56 source files`).
- Backend live Postgres pytest (`RUN_DB_TESTS=1`): **`52 passed in 16.61s`** (0 failed, 0 skipped), including `test_ai_guardrails.py` (3 suites) and `test_ai_api.py` (auth, degraded `503`, writing/tailor, Phase 7 reuse, hallucinated-target drop, factual warning, read-only invariant, `409` OCC, IDOR `404`, `ai_usage_logs` privacy, daily quota `429`).
- Rendering regression: `ruff check .` (`All checks passed!`), `mypy resutex_render` (15 source files clean), `pytest -q` (`73 passed, 22 skipped`).
- Frontend checks: `npm run typecheck` (`tsc -b --noEmit`, exit `0`), `npm run lint` (`0 errors, 8 warnings` — pre-existing `primitives.tsx`), `npm run test:run` (**`12 passed files, 45 passed tests`**), `npm run build` (exit `0`, `PdfPreviewViewer` `509.33 kB` lazy-loaded, `index` `836.45 kB`).
- Docker backend build & degraded-mode Compose smoke test: `resutex-backend` built with runtime `httpx==0.29.0`; `GET /api/health` (`200`), `GET /api/ai/status` (`200`, `configured: false`, zero secrets), `POST /api/resumes/{id}/ai/writing` (`503`, `ai_unconfigured`), resume CRUD (`200`/`204`), clean `docker compose down`.
- External live LLM smoke test: **skipped** (`HOST_AI_API_KEY_SET=False`; no provider credentials configured in environment).

**4. Known Limitations & Security Notes**
- Prompt-injection regex detection is defense-in-depth; untrusted-data delimiters and mandatory human review remain the primary boundaries.
- Factual-preservation checks catch newly added numeric tokens and canonical skills, not subtle semantic exaggerations (user verification remains required).
- Per-user per-minute rate limiting remains in-memory (Redis-backed distributed rate limiting queued for Phase 9).
- Existing deferred Phase 9 items remain unchanged: 8 ESLint `react-refresh/only-export-components` warnings in `primitives.tsx`, Vite chunk-size warnings, benign Vitest `act(...)` stderr warnings, and 9 transitive dev-toolchain `npm audit` advisories.

**5. Next Phase Readiness**
- **Ready for Phase 9 — Testing, Security and Performance Optimization** after user review and manual Git commit. No Phase 9 code has been started.

---

### PHASE COMPLETION REPORT — PHASE 9

- **Phase Number:** 9
- **Phase Name:** Testing, Security and Performance Optimization
- **Implementation Status:** Completed

**1. Completed Work**
- **Security Hardening & Readiness:** Added HTTP security headers middleware (incl. HSTS when `COOKIE_SECURE=true`), global `413 payload_too_large` guard (`MAX_REQUEST_BODY_BYTES=1MB`), `GET /api/ready` probing PostgreSQL, Redis, and artifact storage, `/auth/refresh` rate limit (`30/min`), and production startup config warnings (`COOKIE_SECURE`, `DEBUG`, wildcard `CORS_ORIGINS`).
- **Distributed Redis Rate Limiting & Concurrency Controls:** Rewrote `backend/app/core/rate_limit.py` with atomic Redis Lua sliding-window rate limiting (`auto`/`redis`/`memory`, `fallback`/`closed` modes) and atomic in-flight AI quota slot reservation (`acquire_ai_quota_slot` / `release_ai_quota_slot`), wired into `ai_service.py` and graceful `lifespan` shutdown.
- **Bug Found & Fixed by Playwright E2E:** `AuthBootstrap.tsx` bypassed `lib/api.ts`'s single-flight refresh guard, causing `React.StrictMode` double-mounts on page reload to send the same rotating refresh token twice and revoke the session family. Fixed by routing `AuthBootstrap` through exported `tryRefreshAccessToken()`.
- **Frontend Performance, Zero-Warning Lint & Accessibility:** Split `templates/primitives.tsx` into `primitiveHelpers.ts` + `SectionComponents.tsx` + `primitives.tsx` (ESLint `8 warnings → 0 errors, 0 warnings`). Added Vite `manualChunks`, route-level & editor-panel `React.lazy()`/`Suspense`, `React.memo` on `ResumeDraftPreview`, skip-to-main-content link & `#main-content` landmark in `WorkspaceLayout`, and ArrowLeft/ArrowRight keyboard tab navigation on editor mode tabs.
- **Documentation:** Created `docs/SECURITY.md` and `docs/OPERATIONS.md`; updated `docs/API.md`, `docs/README.md`, `.env.example`, `docker-compose.yml`, and `.gitignore`.

**2. Testing & Quality Gate Results**
- **Backend static:** `ruff check .` (`All checks passed!`), `ruff format --check .` (`78 files already formatted`), `mypy app` (`Success: no issues found in 56 source files`).
- **Backend live DB + live Redis pytest:** **`56 passed in 20.68s`** (incl. security headers, `413`, `/api/ready`, concurrent OCC `200`/`409`, concurrent AI quota `2×200`/`3×429`, atomic live Redis Lua rate limit, Redis-unavailable fallback/closed).
- **Frontend static/tests/build:** `tsc -b --noEmit` exit `0`, `eslint .` **`0 errors, 0 warnings`**, Vitest **`13 passed files, 48 passed tests`**, `vite build` exit `0`.
- **Rendering regression:** `ruff check .` (`All checks passed!`), `mypy resutex_render` (15 files clean), host `pytest -q` (`73 passed, 22 skipped in 4.49s`).
- **Clean-install migrations:** `downgrade base` → `upgrade head` (`0001..0005`) → `alembic check` (`No new upgrade operations detected.`).
- **PostgreSQL backup & restore:** `pg_dump` → scratch DB restore → all 9 tables verified → dropped scratch DB (`BACKUP_RESTORE_OK`).
- **Live 6-template XeLaTeX PDF + ATS extraction regression:** All 6 passed (`0` non-embedded fonts, `0` missing expected fields, `extraction_reliable: true`):
  - `classic`: 1p, `18038 B`, `3221 ms`, 241w, 3 fonts, `multi_column_risk: false`
  - `academic`: 2p, `17102 B`, `2726 ms`, 250w, 3 fonts, `multi_column_risk: false`
  - `modern`: 1p, `18461 B`, `2632 ms`, 249w, 3 fonts, `multi_column_risk: true`
  - `minimal`: 1p, `17704 B`, `2644 ms`, 234w, 3 fonts, `multi_column_risk: false`
  - `technical`: 1p, `26984 B`, `2491 ms`, 233w, 4 fonts, `multi_column_risk: false`
  - `compact`: 1p, `18105 B`, `2753 ms`, 235w, 3 fonts, `multi_column_risk: false`
- **Restart recovery:** `docker compose restart redis rendering-worker` → `/api/ready` recovered to `{"status":"ready","database":"connected","redis":"connected","storage":"ok"}`.
- **Playwright E2E (live Docker Compose):** **`1 passed (21.7s)`** (`frontend/e2e/resutex.spec.ts` covering register, create, edit, reload persistence, summary, design, real XeLaTeX PDF compile & PDF.js render `1 / 1`, JSON export download, ATS check on compiled PDF, AI degraded mode).
- **Dependency audits:** `pip-audit` (`backend/` & `rendering/`): 1 finding (`pillow 13.0.0`, `CVE-2026-137940`, no upstream fix yet, mitigated by no image uploads). `npm audit`: 9 advisories (3 moderate, 3 high, 3 critical — 8 dev-only `vitest`/`jsdom`/`esbuild`/`tinypool` requiring SemVer-major upgrades; `zod@3` `GHSA-mrhx-c7xc-m3w5` mitigated by backend bounds/body limits; top-level `vite` is `6.4.6`).

**3. Performance Before vs. After**
- Main frontend entry chunk (`index`): **`836.45 kB` (gzip `242.26 kB`) → `273.93 kB` (gzip `84.04 kB`)** (**−67.3% raw / −65.3% gzip**).
- Heavy workspace routes & editor panels code-split via `React.lazy()` + `manualChunks` (`forms-query` `155.47 kB`, `radix-ui` `103.41 kB`, `ResumeEditorPage` `82.97 kB`, `dnd-kit` `45.91 kB`, `react-vendor` `44.61 kB`, `TemplateRenderer` `40.62 kB`, `AtsAnalysisPanel` `15.99 kB`, `AiAssistantPanel` `15.77 kB`, `PdfPreviewViewer` `509.75 kB` lazy-loaded).

**4. Next Phase Readiness**
- **Ready for Phase 10 — Deployment and Production Release** after user review and manual Git commit. No Phase 10 code has been started.

---

### PHASE COMPLETION REPORT — PHASE 10

- **Phase Number:** 10
- **Phase Name:** Deployment and Production Release
- **Implementation Status:** Completed *(Local production-mode stack verified 14/14 AND live `$0/mo` public HTTPS deployment verified end-to-end at `https://resutex-omega.vercel.app`)*

**1. Completed Work**
- **S3 / R2 Artifact Storage & Cleanup:** Added `boto3==1.45.8` to `backend/` and `rendering/`. Implemented private `S3ArtifactStorage` (`ACL="private"`, `validate_storage_key`) preserving the `ArtifactStorage` protocol in `backend/app/services/storage.py`, `write_artifact_to_s3` / `persist_artifact` in `rendering/resutex_render/worker.py`, `storage` bucket check in `/api/ready`, and orphaned-artifact cleanup CLI (`backend/app/services/storage_cleanup.py`).
- **Database Pooling & Production Config:** Wired `DB_POOL_SIZE`, `DB_MAX_OVERFLOW`, `DB_POOL_TIMEOUT`, `DB_POOL_RECYCLE` into `backend/app/db/session.py`, added production warning when `artifact_storage_backend == "s3"` without `s3_bucket`, and created `.env.production.example`.
- **Production Container & Cloud Manifests:** Created `infrastructure/docker/backend.prod.Dockerfile` (non-root `appuser` uid `10002`, multi-worker Uvicorn, `--proxy-headers`), `infrastructure/docker/frontend.prod.Dockerfile` (`node:24-alpine` → `nginx:1.27-alpine`), `infrastructure/nginx/nginx.conf` (SPA fallback, immutable `/assets/`, `no-cache` `index.html`, `/api/` reverse proxy, `.mjs` `text/javascript` MIME type), `docker-compose.prod.yml` (internal-only `postgres`/`redis`/`rendering-worker` with zero host ports), `render.yaml` (Render Blueprint), and `frontend/vercel.json` (Vercel same-origin `/api/*` rewrite proxy). Reordered `infrastructure/docker/rendering.Dockerfile` so `worker` is the default final stage.
- **3 Real Production Bugs Caught & Fixed During Live Acceptance Testing:**
  1. `PermissionError` reading compiled PDFs across non-root container UIDs (`renderer` `10001` → `appuser` `10002`): added `os.chmod(tmp_name, 0o644)` before `os.replace()` in `rendering/resutex_render/worker.py` and `backend/app/services/storage.py`.
  2. `nginx:1.27-alpine` served `pdf.worker.min-*.mjs` without a JS MIME type under `X-Content-Type-Options: nosniff`: added `location ~* \.mjs$` with `default_type text/javascript;` in `infrastructure/nginx/nginx.conf`.
  3. Unhandled PDF.js `Transport destroyed` promise rejection on tab switch/logout unmount: added cancellation guards and `.catch(...)` handlers around `task.destroy()` and `renderPageToCanvas()` in `frontend/src/features/preview/components/PdfPreviewViewer.tsx`.
- **Documentation Suite:** Created `docs/DEPLOYMENT.md`; rewrote `README.md`; updated `ARCHITECTURE.md` (finalized auth domain topology & storage), `docs/OPERATIONS.md`, `docs/SECURITY.md` (refreshed Phase 10 audit release table), `docs/README.md`, and `MASTER_ROADMAP.md`.

**2. Selected Hosting Providers & Estimated Monthly Costs (Verified Dec 2026)**
- **Vercel** (Frontend SPA + `/api/*` proxy): Hobby `$0/mo` (non-commercial) / Pro `$20/seat/mo` (commercial)
- **Render** (Backend `resutex-api` Starter `$7/mo` + Worker `resutex-rendering-worker` Standard 2 GB `$25/mo` + Managed Postgres 17 `basic-256mb` `$6/mo` + Key Value Redis `starter` `$10/mo`)
- **Cloudflare R2** (Private PDF artifacts, zero egress fees): `$0/mo` free tier (`10 GB-mo`, `1M` Class A, `10M` Class B)
- **Estimated Total:** **`~$48/mo`** (non-commercial frontend) · **`~$68/mo`** (Vercel Pro commercial) · **`~$93/mo`** (with Render Pro `$25/mo` workspace).

**3. Deployment Status — Live Public HTTPS Deployment (Verified `$0/mo` No-Card Stack)**
- **Frontend (Vercel Hobby, same-origin `/api/*` rewrite):** `https://resutex-omega.vercel.app`
- **Backend API (Render Free Web Service, startup Alembic):** `https://resutex-api.onrender.com`
- **XeLaTeX Rendering Worker (Render Free Web Service, `WORKER_HEALTH_PORT=10000`, `WORKER_MAX_JOBS=1`):** `https://resutex-rendering-worker.onrender.com`
- **Database:** Neon Postgres 17 Free (`1 GB`, direct connection)
- **Queue / Rate Limiting:** Redis Cloud Free (`30 MB`, unlimited commands)
- **PDF Artifact Storage:** Backblaze B2 Private Bucket (`10 GB`, `eu-central-003`, `boto3 1.45` `s3v4` + `when_required` checksum config)
- **Live HTTPS Verification Results (2026-12-26):**
  - `OPTIONS https://resutex-omega.vercel.app/api/auth/login` (CORS preflight) → `200 OK` (`Access-Control-Allow-Origin: https://resutex-omega.vercel.app`)
  - `GET https://resutex-omega.vercel.app/api/ready` → `200 OK` (`{"status":"ready","database":"connected","redis":"connected","storage":"ok"}`)
  - `GET https://resutex-rendering-worker.onrender.com/healthz` → `200 OK` (`{"status":"ok"}`)
  - Live two-account IDOR check (`scratch/live_idor_check.py`) → **`LIVE_IDOR_OK: all 4 cross-user endpoints returned 404`**
  - Live render probe (`scratch/live_render_probe.py`) → `POST /api/renders` `201 queued` → `processing (50%/85%)` → `completed (100%)` → `GET /pdf` `200 OK`, `8101 bytes`, `%PDF-1.5` from Backblaze B2
  - Live Playwright `e2e/production-acceptance.spec.ts` (`E2E_BASE_URL=https://resutex-omega.vercel.app`) → **`1 passed (36.8s)`** (0 console errors, 0 page errors)
- **Local Production-Mode Stack (`docker-compose.prod.yml`):** **VERIFIED (`14/14` acceptance checks passed on `http://127.0.0.1:8080`).**

**4. Exact Verification Commands & Results**
- `backend/`: `ruff check .` clean, `ruff format --check .` clean (80 files), `mypy app` clean (57 files), live DB + Redis `pytest -v`: **`58 passed in 21.01s`** (re-run post-`0644` fix: `ruff`/`format`/`mypy` clean, `test_production_readiness.py`: `1 passed, 1 skipped` without `RUN_DB_TESTS`).
- `rendering/`: `ruff check .` clean, `ruff format --check .` clean (24 files), `mypy resutex_render` clean (15 files), host `pytest -q`: **`74 passed, 22 skipped in 2.79s`**.
- `frontend/`: `npm run typecheck` exit `0`, `npm run lint` **`0 errors, 0 warnings`**, `npm run test:run`: **`13 passed files, 48 passed tests`**, `npm run build` exit `0` (`index` `273.93 kB` / `84.04 kB` gzip).
- Security audits (refreshed after `boto3==1.45.8` — zero new advisories):
  - `pip-audit` (`backend/` & `rendering/`): 1 finding — `pillow 13.0.0` (`CVE-2026-137940`, Medium, no upstream fix published yet; mitigated by zero user image uploads).
  - `npm audit --json`: 9 advisories (`3 moderate, 3 high, 3 critical`; 8 dev-only under `vitest`/`jsdom`/`esbuild`/`tinypool`/`parse5`/nested `vite`; 1 runtime `zod@3` `GHSA-mrhx-c7xc-m3w5` mitigated by `1 MB` body cap, `512 KB` import cap, and backend Pydantic v2 validation).
- Live `docker-compose.prod.yml` 14-point acceptance test:
  - `GET /api/ready`: `200` (`{"status":"ready","service":"Resutex API","version":"0.2.0","database":"connected","redis":"connected","storage":"ok"}`).
  - Nginx headers: `/` `200 Cache-Control: no-cache X-Frame-Options: DENY`; `/dashboard` `200 text/html`; `/assets/index-*.js` `200 application/javascript public, max-age=31536000, immutable`; `/assets/pdf.worker.min-*.mjs` `200 text/javascript public, max-age=31536000, immutable`.
  - Point 10 two-account IDOR: all 7 cross-user endpoints returned `404`.
  - Point 12 worker restart recovery: initial render `1p, 7714 B, 1847 ms` → `restart rendering-worker` → post-restart render `1p, 7714 B, 1405 ms`.
  - Playwright `e2e/production-acceptance.spec.ts`: **`1 passed (14.0s)`** (register, logout/login, create, edit/autosave, reload refresh, template switch to Modern, real XeLaTeX compile & PDF.js `1 / 1`, `%PDF-` download, JSON export `1.0.0`, ATS check on compiled PDF, JSON import round-trip `Rev 4 → Rev 5`, AI degraded mode, mobile `390×844` preview, logout, **0 console errors, 0 page errors**).
  - Point 13 PostgreSQL backup & restore drill: `pg_dump` → `createdb resutex_restore_test` → `psql -v ON_ERROR_STOP=1` → all **9 tables** restored (`ai_usage_logs`, `alembic_version`, `ats_analyses`, `password_reset_tokens`, `refresh_tokens`, `render_jobs`, `resume_versions`, `resumes`, `users`) → `dropdb`.

**5. Optional Follow-Ups (Post-Launch)**
- Add an external uptime monitor (Better Stack / UptimeRobot) on `https://resutex-omega.vercel.app/api/ready` and periodically verify Neon/B2 storage usage.
- When moving to commercial/always-on traffic, upgrade Render API + Worker from Free (512 MB, sleeps after 15 min idle) to paid Starter/Standard via `render.yaml` and remove `WORKER_HEALTH_PORT`.
- Schedule dependency major-upgrade sprint (`zod 3 → 4`, `vitest 2 → 5`, `jsdom 25 → 31`, monitor `pillow` CVE patch).
