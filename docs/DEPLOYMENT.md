# Resutex — Production Deployment Guide

This guide covers the evaluated hosting topology, estimated monthly costs, production Docker Compose runbook, cloud deployment steps (Vercel + Render + Cloudflare R2), S3/R2 bucket hygiene, and troubleshooting.

> **Deployment Status Note:** No external cloud credentials or CLIs (`vercel`, `render`, `railway`, `flyctl`, `aws`, `wrangler`) are connected to the automated engineering environment. Resutex ships complete, verified production artifacts (`docker-compose.prod.yml`, `render.yaml`, `frontend/vercel.json`, `infrastructure/docker/*.prod.Dockerfile`, `.env.production.example`), and the full stack has been verified locally in production mode. **Live public cloud provisioning must be performed by an operator with platform accounts and explicit billing authorization.**

---

## 1. Hosting Evaluation & Selected Architecture

### Provider Comparison (Verified Dec 2026)

| Component | Selected Choice | Pricing Snapshot | Key Free-Tier Restrictions / Notes |
| --- | --- | --- | --- |
| **Frontend (React + Vite SPA)** | **Vercel** | Hobby `$0/mo` (non-commercial, 100 GB bandwidth) · Pro **`$20/seat/mo`** (1 TB bandwidth, `$20` credit) | Hobby prohibits commercial SaaS use. Pro required for commercial production. Same-origin `/api/*` rewrite keeps auth cookies first-party. |
| **Backend API (FastAPI)** | **Render** (`resutex-api` Docker Web Service) | Workspace: Hobby `$0/mo` (5 GB BW) or Pro `$25/mo` (25 GB BW). Service: Starter **`$7/mo`** (512 MB, `<1` CPU) · Standard `$25/mo` (2 GB, 1 CPU) | Free web services sleep after 15 min idle and share 750 hrs/mo — unsuitable for reliable production. Starter is sufficient for FastAPI since TeX Live runs out-of-process. |
| **Rendering Worker (XeLaTeX + ARQ)** | **Render** (`resutex-rendering-worker` Background Worker) | Standard **`$25/mo`** (2 GB RAM, 1 CPU) recommended for TeX Live + 6 fonts | **No free background workers on Render.** Must NOT expose any public HTTP port. Uses OS/process-level sandboxing (`-no-shell-escape`, `texmf.cnf`, `rlimit`, stripped env, non-root `renderer` uid `10001`). |
| **PostgreSQL 17** | **Render Managed Postgres** | `basic-256mb` **`$6/mo`** + `$0.30/GB` storage | Free Postgres **expires after 30 days** — never use for production. Daily backups available on paid tiers. |
| **Redis (ARQ + Rate Limit)** | **Render Key Value** | Starter **`$10/mo`** (256 MB, TLS `rediss://`) | Free Key Value is ephemeral and unsuited for durable queue/rate-limit guarantees. |
| **PDF Artifact Storage** | **Cloudflare R2** (S3-compatible) | Free tier: `10 GB-mo`, `1M` Class A, `10M` Class B · Beyond free: `$0.015/GB/mo` (**zero egress fees**) | Private bucket required (no public `r2.dev` URL). All PDF reads flow through ownership-enforced FastAPI endpoints. |

### Estimated Monthly Cost

| Profile | Breakdown | Estimated Monthly Cost |
| --- | --- | --- |
| **Lean Non-Commercial / Beta** | Vercel Hobby (`$0`) + Render Hobby (`$0`) + Starter API (`$7`) + Standard Worker (`$25`) + Postgres `basic-256mb` (`$6`) + Redis Starter (`$10`) + R2 (`$0`) | **`~$48 / mo`** |
| **Commercial Launch (Recommended)** | Vercel Pro (`$20/seat`) + Render Hobby (`$0`) + Starter API (`$7`) + Standard Worker (`$25`) + Postgres `basic-256mb` (`$6`) + Redis Starter (`$10`) + R2 (`$0`) | **`~$68 / mo`** |
| **Commercial + Render Pro Workspace** | Same as above with Render Pro workspace (`$25/mo` flat for 25 GB BW, teams, audit features) | **`~$93 / mo`** |

*Note: Optional OpenAI-compatible AI API usage (`AI_API_KEY`) is billed separately by your chosen provider. Prices exclude applicable taxes and overage storage/bandwidth.*

### Production Topology Diagram

```mermaid
flowchart TD
    User["User Browser (HTTPS)"]
    Vercel["Vercel Edge (React SPA + /api/* Rewrite Proxy)"]
    API["Render Web Service: resutex-api (FastAPI, non-root uid 10002)"]
    PG["Managed PostgreSQL 17 (TLS, Pool + Alembic)"]
    Redis["Managed Redis / Key Value (rediss://, ARQ + Lua Rate Limit)"]
    Worker["Render Private Worker: resutex-rendering-worker (XeLaTeX Sandbox, No Public Port)"]
    R2["Cloudflare R2 / AWS S3 (Private Bucket, ACL=private)"]
    AI["Optional OpenAI-Compatible API (Server-Side Only)"]

    User -->|"HTTPS First-Party Cookies"| Vercel
    Vercel -->|"Rewrite /api/* -> API"| API
    API -->|"asyncpg + SSL"| PG
    API -->|"rediss://"| Redis
    API -->|"boto3 private get/delete"| R2
    API -->|"Optional HTTPS"| AI
    Redis -->|"Dequeue ARQ jobs"| Worker
    Worker -->|"Update render_jobs"| PG
    Worker -->|"boto3 private put_object"| R2
```

### Finalized Authentication Domain Topology Decision

Resutex adopts **Vercel same-origin `/api/*` rewrite proxy** as the recommended default production topology:
- Frontend and API appear under a single origin (`https://app.example.com` and `https://app.example.com/api/*`).
- `HttpOnly; Secure; SameSite=Lax` refresh cookies and double-submit CSRF cookies stay strictly first-party (zero third-party cookie blocking in Safari/Chrome).
- `COOKIE_DOMAIN` stays **blank**.
- If you later move the API to a dedicated subdomain (`https://api.example.com`), set `COOKIE_DOMAIN=.example.com`, `CORS_ORIGINS=https://app.example.com`, and `VITE_API_BASE_URL=https://api.example.com/api` without changing any application code.

---

## 2. Cloud Deployment Steps (Vercel + Render + Cloudflare R2)

### Step A — Provision Cloudflare R2 Bucket
1. Create a private R2 bucket (e.g., `resutex-artifacts-prod`). Do **not** enable public access.
2. Create an R2 API token scoped to `Object Read & Write` on `resutex-artifacts-prod` only.
3. Record:
   - `S3_BUCKET`: `resutex-artifacts-prod`
   - `S3_ENDPOINT_URL`: `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`
   - `S3_REGION`: `auto`
   - `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY`
4. Optional lifecycle rule: expire objects older than 90 days only if you do not need archived historical render PDFs; otherwise use the orphaned-artifact cleanup CLI (`python -m app.services.storage_cleanup`).

### Step B — Deploy Backend, Worker, PostgreSQL, and Redis via Render Blueprint
1. Push your reviewed commit to GitHub/GitLab.
2. In Render Dashboard → **New → Blueprint**, select the repository. Render reads [`render.yaml`](../render.yaml) and provisions:
   - `resutex-postgres` (PostgreSQL 17, `basic-256mb`)
   - `resutex-redis` (Key Value `starter`)
   - `resutex-api` (Docker web service using `infrastructure/docker/backend.prod.Dockerfile`, `preDeployCommand: alembic upgrade head`, `healthCheckPath: /api/ready`)
   - `resutex-rendering-worker` (Docker background worker using `infrastructure/docker/rendering.Dockerfile` default `worker` stage)
3. Populate the `sync: false` secrets in Render Environment settings:
   - `CORS_ORIGINS` (exact HTTPS origin, e.g., `https://resutex.example.com`)
   - `S3_BUCKET`, `S3_ENDPOINT_URL`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`
   - Optional: `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`
   - (`JWT_SECRET_KEY` is auto-generated by `render.yaml` with `generateValue: true`.)
4. Wait until `resutex-api` passes `GET /api/ready` (`{"status":"ready","database":"connected","redis":"connected","storage":"ok"}`).

### Step C — Deploy Frontend on Vercel
1. Edit [`frontend/vercel.json`](../frontend/vercel.json) and replace `https://resutex-api.onrender.com` with your actual Render web service URL.
2. Import the repository in Vercel with **Root Directory** set to `frontend`.
3. Confirm environment variable: `VITE_API_BASE_URL=/api`.
4. Build Command: `npm run build` · Output Directory: `dist`.
5. Deploy and verify deep-link SPA routing (`/dashboard`, `/templates`, `/resumes/<id>`), immutable cache headers on `/assets/*`, and `no-cache` on `index.html`.

---

## 3. Local Production-Mode Stack (`docker-compose.prod.yml`)

Use the production Compose stack to validate Dockerfiles, Nginx reverse-proxy/caching, Alembic startup migration, internal-only worker isolation, and full E2E acceptance before pushing to cloud:

```powershell
# 1. Start the production-like stack on http://127.0.0.1:8080
docker compose -f docker-compose.prod.yml up -d --build

# 2. Verify deep readiness
curl.exe -s http://127.0.0.1:8080/api/ready

# 3. Run Playwright production acceptance test
cd frontend
$env:E2E_BASE_URL = "http://127.0.0.1:8080"
npx playwright test e2e/production-acceptance.spec.ts

# 4. Tear down cleanly
cd ..
docker compose -f docker-compose.prod.yml down
```

> **Security Note:** `docker-compose.prod.yml` defaults `COOKIE_SECURE=false` strictly for local HTTP loopback (`http://127.0.0.1:8080`) acceptance testing. Always set `COOKIE_SECURE=true` behind TLS in production.

---

## 4. Storage Hygiene & Orphaned Artifact Cleanup

Run a dry-run audit first to inspect any S3/R2 (or local) PDF objects no longer referenced by `render_jobs`:

```sh
# Dry run (default — lists orphan keys without deleting)
uv run python -m app.services.storage_cleanup

# Execute deletion
uv run python -m app.services.storage_cleanup --apply
```

---

## 5. Production Environment Variables

See [`.env.production.example`](../.env.production.example) for the complete annotated template covering application, CORS/auth cookies, rate limiting, PostgreSQL pooling, Redis TLS, S3/R2 storage, rendering worker tuning, optional AI provider, and frontend build settings. Never commit `.env` or `.env.production` to Git.

---

## 6. Monitoring & Troubleshooting

- **Uptime checks:** Point Better Stack / UptimeRobot / Render Health Checks at `GET /api/health` (liveness, DB `SELECT 1`) and `GET /api/ready` (readiness, DB + Redis + storage).
- **Render worker stuck or failing:** Check worker logs in Render for JSON events tagged `resutex.worker`. Verify `DATABASE_URL`, `REDIS_URL`, and `S3_*` match `resutex-api` verbatim. On restart, `recover_interrupted_jobs` automatically re-queues interrupted jobs.
- **403 CSRF mismatch after login:** Verify `CORS_ORIGINS` matches the exact browser origin (scheme + host + port, no trailing slash) and that Vercel `/api/*` rewrite preserves the `Origin` and `Cookie` headers.
- **503 `storage: degraded` on `/api/ready`:** Confirm `S3_BUCKET` is set when `ARTIFACT_STORAGE_BACKEND=s3`, or that the local volume is mounted and writable when using `local`.
- **503 `ai_unconfigured` on AI tab:** Expected degraded mode when `AI_API_KEY` is blank. Editor, PDF compilation, and ATS analysis continue functioning normally.
