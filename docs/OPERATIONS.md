# Resutex Operations & Reliability Runbook

## 1. Health & Readiness Endpoints

| Endpoint | Purpose | Probes | HTTP Codes |
| --- | --- | --- | --- |
| `GET /api/health` | Liveness / basic DB check | PostgreSQL `SELECT 1` | `200` (`ok`), `503` (`degraded`) |
| `GET /api/ready` | Deep readiness probe | PostgreSQL `SELECT 1`, Redis `PING`, artifact storage check (`local` path or `s3` bucket configured) | `200` (`ready`), `503` (`degraded`) |

Both endpoints return sanitized JSON status fields only (zero credentials, DSNs, or host paths).

## 2. Deployment-Critical Environment Variables

See [`.env.production.example`](../.env.production.example) for the complete template. Key groups:
- **Core:** `APP_ENV=production`, `DEBUG=false`, `JWT_SECRET_KEY` (random >= 32 chars), `COOKIE_SECURE=true`, `COOKIE_SAMESITE=lax`, `COOKIE_DOMAIN` (blank for same-origin `/api` proxy), `CORS_ORIGINS` (explicit HTTPS origins, no `*`).
- **PostgreSQL & Pooling:** TLS `DATABASE_URL`, `DB_POOL_SIZE=5`, `DB_MAX_OVERFLOW=10`, `DB_POOL_TIMEOUT=30`, `DB_POOL_RECYCLE=1800`.
- **Redis & Rate Limiting:** TLS `REDIS_URL` (`rediss://...`), `RATE_LIMIT_ENABLED=true`, `RATE_LIMIT_BACKEND=redis`, `RATE_LIMIT_FAIL_MODE=closed` (or `fallback` for single-node resilience), `MAX_REQUEST_BODY_BYTES=1048576`.
- **Artifact Storage:** `ARTIFACT_STORAGE_BACKEND=s3`, `S3_BUCKET`, `S3_ENDPOINT_URL` (Cloudflare R2 endpoint), `S3_REGION=auto`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_KEY_PREFIX`.
- **Rendering:** `RENDER_JOB_TIMEOUT_SECONDS=20`, `RENDER_JOB_MAX_ATTEMPTS=3`, `RENDERER_VERSION`, `FONT_BUILD_VERSION`.
- **AI Assistant (optional):** Leave `AI_API_KEY` blank to run safely in degraded mode (`503 ai_unconfigured` with zero editor disruption). Set `AI_RATE_LIMIT_PER_MINUTE` and `AI_DAILY_USER_QUOTA` as needed.

## 3. Database Migrations (Clean Install & Upgrades)

Production uses `preDeployCommand: alembic upgrade head` (`render.yaml`) or startup migration (`docker-compose.prod.yml`):

```powershell
cd backend
uv run alembic upgrade head
uv run alembic current
uv run alembic check
```

Reversible migration chain:
1. `0001_initial_foundation`
2. `0002_auth_and_resumes`
3. `0003_render_jobs`
4. `0004_ats_analyses`
5. `0005_ai_usage_logs`

## 4. PostgreSQL Backup & Restore

```sh
# Backup
pg_dump -U resutex -d resutex > resutex_backup.sql

# Verify restore into isolated scratch DB
createdb -U resutex resutex_restore_test
psql -U resutex -d resutex_restore_test -v ON_ERROR_STOP=1 -f resutex_backup.sql
psql -U resutex -d resutex_restore_test -tAc "\dt"
dropdb -U resutex resutex_restore_test
```

For managed PostgreSQL on Render (`basic-256mb` and above), enable daily automated snapshots in addition to periodic manual restore drills.

## 5. Orphaned Artifact Storage Cleanup

Inspect and prune S3/R2 or local PDF objects no longer referenced by any `render_jobs` row:

```sh
cd backend
uv run python -m app.services.storage_cleanup          # dry-run report only
uv run python -m app.services.storage_cleanup --apply  # delete orphaned objects
```

## 6. Restart Recovery & Graceful Shutdown

- **FastAPI graceful shutdown (`lifespan`):** Cleanly closes the shared Redis rate-limiter client, ARQ enqueue pool, and SQLAlchemy async engine pool.
- **Redis restart:** Backend `/api/ready` temporarily reports `redis: degraded` (`503`) and automatically reconnects once Redis is back. During brief outages, `RATE_LIMIT_FAIL_MODE=fallback` degrades safely to per-process memory limits; `closed` fails safe against bursts.
- **Rendering worker restart:** Durable render state lives in PostgreSQL `render_jobs`. On startup, the ARQ worker executes `recover_interrupted_jobs` to re-queue stale `processing` jobs (or fail exhausted jobs cleanly). Completed PDF artifacts persist on private S3/R2 storage (or the `resutex_artifacts` volume in Compose).
- **Observability:** Structured JSON access logs include `X-Request-ID`, HTTP method, path, status code, and latency (`ms`) — never raw resume bodies, JD text, tokens, or API keys.
