# Resutex

**Resutex** is a full-stack resume-building platform combining a modern React + TypeScript editor with a structured JSON data model and a security-isolated LaTeX (XeLaTeX) PDF rendering engine.

> **Current Status:** Phase 1 — Foundation and Architecture. See [MASTER_ROADMAP.md](./MASTER_ROADMAP.md) for implementation progress and [ARCHITECTURE.md](./ARCHITECTURE.md) for system design.

## Architecture Overview

- **`frontend/`** — React 19, TypeScript (strict), Vite, Tailwind CSS, `shadcn/ui`, React Router, Zustand, TanStack Query, React Hook Form, Zod.
- **`backend/`** — Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0 Async, Alembic, PostgreSQL (`asyncpg`).
- **`shared/`** — Framework-agnostic canonical JSON Resume Schema (`resume.v1.schema.json`) and cross-language parity fixtures.
- **`rendering/`** — Independent XeLaTeX PDF rendering engine (Phase 5).
- **`infrastructure/`** — Dockerfiles and runtime configs.
- **`docs/`** — Technical documentation index.

## Prerequisites

- **Node.js** 22+ and **npm** (do not use `pnpm`)
- **Python** 3.12+ and **uv**
- **Docker Desktop** with Docker Compose

## Quick Start (Docker Compose)

```powershell
Copy-Item .env.example .env
docker compose up -d --build
```

Services:
- Frontend: `http://localhost:5173`
- Backend API Health: `http://localhost:8000/api/health`
- Backend Schema Contract: `http://localhost:8000/api/schema/v1`
- PostgreSQL (host): `localhost:5434` (mapped to container port `5432` to avoid conflicts with local PostgreSQL on `5432` and other Docker Postgres containers on `5433`)

## Local Development (Without Running App Containers)

Start PostgreSQL only:

```powershell
docker compose up -d postgres
```

Backend:

```powershell
cd backend
uv sync
uv run alembic upgrade head
uv run uvicorn app.main:app --reload --port 8000
```

Frontend:

```powershell
cd frontend
npm install
npm run dev
```

## Verification Commands

Backend:

```powershell
cd backend
uv run ruff check .
uv run ruff format --check .
uv run mypy app
uv run pytest -v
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

- [ARCHITECTURE.md](./ARCHITECTURE.md) — System architecture, boundaries, and approved decisions
- [MASTER_ROADMAP.md](./MASTER_ROADMAP.md) — Ten-phase implementation plan and progress log
- [docs/README.md](./docs/README.md) — Technical documentation index
