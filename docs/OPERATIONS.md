# Resutex Operations & Reliability Runbook

## 1. Health & Readiness Endpoints

| Endpoint | Purpose | Probes | HTTP Codes |
| --- | --- | --- | --- |
| `GET /api/health` | Liveness / basic DB check | PostgreSQL `SELECT 1` | `200` (`ok`), `503` (`degraded`) |
| `GET /api/ready` | Deep readiness probe | PostgreSQL `SELECT 1`, Redis `PING`, artifact storage path check | `200` (`ready`), `503` (`degraded`) |

Both endpoints return sanitized JSON status fields only (zero credentials, DSNs, or host paths).

## 2. Deployment-Critical Environment Variables

- **Required in production:** `APP_ENV=production`, `DEBUG=false`, `JWT_SECRET_KEY` (random >= 32 chars), `COOKIE_SECURE=true`, `CORS_ORIGINS` (explicit HTTPS origins, no `*`), TLS `DATABASE_URL`, TLS `REDIS_URL`.
- **Rate limiting & request safety:** `RATE_LIMIT_ENABLED=true`, `RATE_LIMIT_BACKEND=redis` (or `auto`), `RATE_LIMIT_FAIL_MODE=closed` (or `fallback` for single-node resilience), `MAX_REQUEST_BODY_BYTES=1048576`.
- **Rendering:** `RENDER_JOB_TIMEOUT_SECONDS=20`, `RENDER_JOB_MAX_ATTEMPTS=3`, `RENDERER_VERSION`, `FONT_BUILD_VERSION`.
- **AI assistant (optional):** Leave `AI_API_KEY` blank to run safely in degraded mode (`503 ai_unconfigured` with zero editor disruption). Set `AI_RATE_LIMIT_PER_MINUTE` and `AI_DAILY_USER_QUOTA` as needed.

## 3. Database Migrations (Clean Install & Upgrades)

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

## 5. Restart Recovery & Graceful Shutdown

- **FastAPI graceful shutdown (`lifespan`):** Cleanly closes the shared Redis rate-limiter client, ARQ enqueue pool, and SQLAlchemy async engine pool.
- **Redis restart:** Backend `/api/ready` temporarily reports `redis: degraded` (`503`) and automatically reconnects once Redis is back. During brief outages, `RATE_LIMIT_FAIL_MODE=fallback` degrades safely to per-process memory limits; `closed` fails safe against bursts.
- **Rendering worker restart:** Durable render state lives in PostgreSQL `render_jobs`. On startup, the ARQ worker performs stale-job recovery and resumes processing queued jobs automatically; completed PDF artifacts remain intact on the persistent `resutex_artifacts` volume.
- **Observability:** Structured JSON access logs include `X-Request-ID`, HTTP method, path, status code, and latency (`ms`) — never raw resume bodies, JD text, tokens, or API keys.
