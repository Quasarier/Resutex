# Resutex

[![Live Demo](https://img.shields.io/badge/Live%20Demo-resutex--omega.vercel.app-2563eb?style=flat-square&logo=vercel)](https://resutex-omega.vercel.app)
[![CI](https://github.com/Quasarier/Resutex/actions/workflows/ci.yml/badge.svg)](https://github.com/Quasarier/Resutex/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg?style=flat-square)](./LICENSE)

**Resutex** is a full-stack, production-grade career-document platform pairing a modern React + TypeScript editor with a canonical JSON data model (`resume.v1`), a security-isolated XeLaTeX PDF rendering engine, deterministic ATS analysis, and an optional anti-hallucination AI resume assistant.

> **Status:** All 10 planned phases are **completed and verified live in production** at **https://resutex-omega.vercel.app** (Vercel Hobby + Render Free API & XeLaTeX Worker + Neon Postgres 17 + Redis Cloud + Backblaze B2). Self-hosted (`docker-compose.prod.yml`) and paid Render Blueprint (`render.yaml`) options are documented in [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md).

## Screenshots

### Structured Resume Editor & Live Draft Preview (Dark Mode)
![Resutex structured resume editor in dark mode](./docs/screenshots/editor-dark.png)

### Template Gallery (6 Distinct Layouts)
![Resutex template gallery in dark mode](./docs/screenshots/template-gallery-dark.png)

### Real XeLaTeX Compiled PDF & Deterministic ATS Analysis
![Resutex ATS check and compiled XeLaTeX PDF preview](./docs/screenshots/compiled-pdf-dark.png)

### Workspace Dashboard
![Resutex workspace dashboard in dark mode](./docs/screenshots/dashboard-dark.png)

## Key Capabilities

- **Authentication & Dashboard:** Argon2id hashing, short-lived JWT access tokens, rotating HttpOnly refresh tokens with reuse detection, CSRF protection, password reset foundation, and live-data resume dashboard.
- **Dark-First UI with Theme Slider:** Defaults to a FOUC-free Dark Mode with an accessible sliding Dark/Light toggle persisted in `localStorage`, while keeping resume paper previews and compiled PDFs crisp white.
- **Structured Resume Editor:** All 12 canonical `resume.v1` sections, React Hook Form + Zod validation, drag-and-drop entry and section reordering (`@dnd-kit`), debounced autosave, optimistic concurrency (`HTTP 409` conflict recovery), and version history/restore.
- **Template & Design System:** Six genuinely distinct layouts (`Classic`, `Academic`, `Modern`, `Minimal`, `Technical`, `Compact`), curated typography, margins, spacing, colors, date/location formats, section visibility/order, and instant template switching without content loss.
- **Isolated XeLaTeX Rendering & Live Preview:** Standalone Python 3.12 + XeLaTeX + Jinja2 worker with six offline fonts, strict escaping, `-no-shell-escape`, restricted `texmf.cnf`, Redis + ARQ async queue, SHA-256 caching, PDF.js dual-layer viewer (`Draft Preview` vs. `Compiled PDF`), PDF export, and schema-validated JSON import/export.
- **Deterministic ATS Analysis:** Read-only structural, content-quality, job-description keyword comparison, and compiled PDF inspection (`pypdf`, `pdfplumber`, `pypdfium2` — zero AGPLv3 `PyMuPDF`).
- **Optional AI Resume Assistant:** Backend-only OpenAI-compatible adapter with PII minimization, untrusted-input delimiters, strict JSON validation, factual-preservation warnings, human-controlled accept/edit/reject UI, and graceful degraded mode when unconfigured.
- **Production Readiness:** Redis Lua distributed rate limiting, HTTP security headers, body size limits, `/api/health` & `/api/ready`, private S3-compatible artifact storage (`Backblaze B2`, `Cloudflare R2`, `Supabase`, `AWS S3`), orphaned-artifact cleanup CLI, and GitHub Actions CI.

## Architecture Overview

- **`frontend/`** — React 19, TypeScript (strict), Vite 6, Tailwind CSS, `shadcn/ui`, React Router, Zustand, TanStack Query, React Hook Form, Zod, `@dnd-kit`, `pdfjs-dist`, Playwright.
- **`backend/`** — Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0 Async, Alembic, PostgreSQL 17 (`asyncpg`), Redis + ARQ, `boto3`.
- **`rendering/`** — Independent XeLaTeX PDF rendering package & isolated ARQ worker (`resutex_render`).
- **`shared/`** — Canonical JSON Resume Schema (`resume.v1.schema.json`), template registry (`registry.json`), and cross-language parity fixtures.
- **`infrastructure/`** — Dev & prod Dockerfiles, Nginx SPA/proxy config, and restricted `texmf.cnf`.
- **`docs/`** — Complete technical documentation suite and screenshots.

## Prerequisites

- **Node.js** 22+ and **npm** (do not use `pnpm`)
- **Python** 3.12+ and **uv**
- **Docker Desktop** with Docker Compose

## Quick Start — Local Development (`docker-compose.yml`)

```powershell
Copy-Item .env.example .env
docker compose up -d --build
```

Services:
- Frontend (Vite): `http://localhost:5173`
- Backend API Health: `http://localhost:8000/api/health`
- Backend Readiness: `http://localhost:8000/api/ready`
- Backend Schema Contract: `http://localhost:8000/api/schema/v1`
- PostgreSQL (host): `localhost:5434` · Redis (host): `localhost:6380`

## Quick Start — Local Production-Mode Stack (`docker-compose.prod.yml`)

```powershell
docker compose -f docker-compose.prod.yml up -d --build
curl.exe -s http://127.0.0.1:8080/api/ready
```

Serves the built Nginx SPA + `/api/*` reverse proxy on `http://127.0.0.1:8080` with `rendering-worker` strictly isolated on `resutex-internal` (zero host ports).

## Verification Commands

Backend:
```powershell
cd backend
uv run ruff check .
uv run ruff format --check .
uv run mypy app
uv run pytest -v
```

Rendering:
```powershell
cd rendering
uv run ruff check .
uv run ruff format --check .
uv run mypy resutex_render
uv run pytest -q
```

Frontend:
```powershell
cd frontend
npm run typecheck
npm run lint
npm run test:run
npm run build
```

## Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) — System architecture, component boundaries, and finalized design decisions
- [MASTER_ROADMAP.md](./MASTER_ROADMAP.md) — Ten-phase roadmap and verified completion reports
- [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md) — Hosting comparison, costs, Render/Vercel/R2 runbook, and local prod stack
- [docs/OPERATIONS.md](./docs/OPERATIONS.md) — Health/readiness probes, migrations, backup/restore, cleanup, and recovery
- [docs/SECURITY.md](./docs/SECURITY.md) — Security model, Phase 9/10 audits, and release risk decisions
- [docs/API.md](./docs/API.md) — REST API contract & authentication flows
- [docs/DATABASE.md](./docs/DATABASE.md) — PostgreSQL schema, indexes, and Alembic migrations
- [docs/RENDERING_ENGINE.md](./docs/RENDERING_ENGINE.md) — XeLaTeX pipeline, sandboxing, font licenses, and Tectonic evaluation
- [docs/ATS_ANALYSIS.md](./docs/ATS_ANALYSIS.md) — Deterministic ATS engine and limitations
- [docs/AI_ASSISTANT.md](./docs/AI_ASSISTANT.md) — AI assistant architecture, guardrails, and privacy model

## License

Licensed under the [MIT License](./LICENSE).
