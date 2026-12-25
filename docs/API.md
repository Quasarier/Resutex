# Resutex REST API Reference

**Base Path:** `/api`  
**Error Envelope:** All HTTP/validation/internal errors return:

```json
{
  "error": {
    "code": "http_404",
    "message": "Resume not found.",
    "details": "..."
  }
}
```

## Foundation (Phase 1)

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Live PostgreSQL `SELECT 1` health probe (`200` ok / `503` degraded). |
| `GET` | `/api/schema/v1` | Public | Serves canonical `shared/schemas/resume.v1.schema.json`. |

## Authentication & Sessions (Phase 2)

Session model:
- Short-lived JWT access token (`Authorization: Bearer <token>`, default 15 min TTL).
- Rotating opaque refresh token in `HttpOnly` cookie (`resutex_refresh_token`, stored SHA-256 hashed in `refresh_tokens`, with family reuse detection).
- Double-submit CSRF cookie (`resutex_csrf_token`) echoed in `X-CSRF-Token` header on `/auth/refresh` and `/auth/logout` (plus strict `Origin` allowlist check).
- Cookie attributes (`COOKIE_SECURE`, `COOKIE_SAMESITE`, `COOKIE_DOMAIN`) stay compatible with both Vercel same-origin `/api/*` rewrite proxy and custom shared parent-domain deployment (final topology deferred to Phase 10).

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public (rate-limited) | Creates user with Argon2id password hash, issues session & cookies (`201`). |
| `POST` | `/api/auth/login` | Public (rate-limited) | Authenticates user, issues session & cookies (`200`). |
| `POST` | `/api/auth/refresh` | Refresh cookie + CSRF | Rotates refresh token family and returns fresh access token (`200`). |
| `POST` | `/api/auth/logout` | Optional cookie + CSRF | Revokes refresh token and clears auth cookies (`200`). |
| `GET` | `/api/auth/me` | Bearer | Returns authenticated user profile (`200`). |
| `PATCH` | `/api/auth/me` | Bearer | Updates authenticated user's `full_name` (`200`). |
| `POST` | `/api/auth/change-password` | Bearer | Verifies current password, updates Argon2id hash, revokes other sessions, issues new session (`200`). |
| `POST` | `/api/auth/password-reset/request` | Public (rate-limited) | Creates single-use reset token (SHA-256 hashed, 30 min TTL) without revealing account existence (`200`). |
| `POST` | `/api/auth/password-reset/confirm` | Public (rate-limited) | Consumes reset token, updates password, revokes all active refresh tokens (`200`). |

## Resume Management (Phase 2)

Every endpoint requires Bearer authentication and enforces strict row-level ownership (`user_id == current_user.id`). Cross-user lookups return `404`.

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/resumes` | Lists user resumes with `search`, `status`, `sort`, `limit`, `offset`, plus real SQL aggregate `stats`. |
| `POST` | `/api/resumes` | Creates canonical v1 resume record and initial `resume_versions` snapshot (`201`). |
| `GET` | `/api/resumes/{resume_id}` | Retrieves full resume record (`content`, `design`, `version_count`). |
| `PATCH` | `/api/resumes/{resume_id}` | Updates `title`, `status`, `content`, and/or `design` with optional `expected_revision` optimistic concurrency. Returns `409` (`error.code = "revision_conflict"`, `details.current_revision`) on stale writes; returns updated `ResumeDetailResponse`. |
| `POST` | `/api/resumes/{resume_id}/duplicate` | Deep-copies resume into a new `draft` with its own initial version snapshot (`201`). |
| `DELETE` | `/api/resumes/{resume_id}` | Permanently deletes resume and cascades its versions (`204`). |

## Resume Version History (Phase 3)

All endpoints require Bearer authentication and enforce ownership (`404` for missing or cross-user resources).

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/resumes/{resume_id}/versions` | Lists saved resume snapshots ordered newest-first (`version_number DESC`). |
| `POST` | `/api/resumes/{resume_id}/versions` | Creates a snapshot of the current resume `content` and `design` with optional `label` (`201`). |
| `GET` | `/api/resumes/{resume_id}/versions/{version_id}` | Retrieves full snapshot content and design. |
| `POST` | `/api/resumes/{resume_id}/versions/{version_id}/restore` | Checks optional `expected_revision` (`409` on conflict), creates an automatic safety backup snapshot of current state, restores target snapshot, and increments `revision`. |

## Templates & Design Registry (Phase 4)

Backed by the canonical shared registry (`shared/templates/registry.json`) and validated against `ResumeDesign` in `shared/schemas/resume.v1.schema.json`.

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/templates` | Public | Returns registry version, 6 curated fonts, design bounds/constraints, and 6 distinct templates (optional `?category=` filter). |
| `GET` | `/api/templates/{template_id}` | Public | Returns metadata and `defaultDesign` for a single registered template (`404` if unknown). |

Extended optional `ResumeDesign` properties (backward-compatible with Phase 1–3 records):
- `primaryColor`, `accentColor`, `textColor` (`#RRGGBB`)
- `headingStyle` (`underline` | `uppercase_rule` | `left_bar` | `clean` | `pill`)
- `density` (`comfortable` | `balanced` | `compact`)
- `dateFormat` (`month_year` | `iso` | `year_only`)
- `locationFormat` (`inline` | `right_aligned` | `below`)

## Asynchronous PDF Rendering & Caching (Phase 6)

All endpoints require Bearer authentication and enforce strict user ownership (`404` for missing or cross-user resources). LaTeX compilation never executes inside FastAPI; jobs are persisted in PostgreSQL (`render_jobs`) and executed by the isolated Redis + ARQ `rendering-worker`.

| Method | Path | Description |
| :--- | :--- | :--- |
| `POST` | `/api/renders` | Rate-limited (20/min). Creates a queued render job (`201`) or returns an idempotent / in-flight / per-user SHA-256 cached job (`200`). Supports optional `Idempotency-Key` header, `expected_revision` (`409` on mismatch), `resume_version_id`, and `force_refresh`. |
| `GET` | `/api/renders/resume/{resume_id}/latest` | Returns `latest_job`, `last_completed_job`, `current_revision`, and `is_stale`. |
| `GET` | `/api/renders/{job_id}` | Returns render job status (`queued`, `processing`, `completed`, `failed`, `cancelled`), progress, output metadata, `pdf_url`, `download_url`, and sanitized diagnostics. |
| `GET` | `/api/renders/{job_id}/pdf` | Streams completed PDF inline (`Content-Disposition: inline`, `ETag`, `If-None-Match` → `304`, `Cache-Control: private, max-age=3600`, `X-Content-Type-Options: nosniff`). Returns `409` if not completed. |
| `GET` | `/api/renders/{job_id}/download` | Downloads completed PDF as attachment with sanitized filename (`Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`). |
| `POST` | `/api/renders/{job_id}/cancel` | Atomically cancels eligible `queued` jobs and sends ARQ abort signal (`409` for non-queued states). |
| `POST` | `/api/renders/{job_id}/retry` | Creates a new queued retry job linked via `source_job_id` for `failed` jobs (`422` for non-retryable `VALIDATION_ERROR` / `TEMPLATE_NOT_FOUND`). |

Cache key (`input_hash`): deterministic SHA-256 over canonical sorted JSON of `schemaVersion`, `content`, `design`, `templateVersion`, `rendererVersion`, `fontBuildVersion`, `compiler`, `strictFonts`, and `maxPages`. Cache lookups are strictly scoped to `user_id` so one user can never hit another user's cached artifact.

## Resume JSON Export & Import (Phase 6)

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/resumes/{resume_id}/export/json` | Exports `resutex.resume.export.v1` envelope (`schemaVersion`, `exportedAt`, `metadata`, `content`, `design`). Supports `?download=true` for attachment filename header. |
| `POST` | `/api/resumes/import/json` | Validates payload size (≤ 512 KB → `413`), `exportFormat`, `schemaVersion == "1.0.0"`, `content`, `design`, and template registry; creates a new owned resume (`201`). |
| `POST` | `/api/resumes/{resume_id}/import/json` | Validates imported JSON identically, enforces `expected_revision` OCC (`409`), creates an automatic `resume_versions` safety backup, and replaces resume content/design. |

## ATS Analysis Endpoints (Phase 7)

All ATS endpoints require authentication, enforce strict resume ownership (returning `404` for missing or cross-user records), and are strictly **read-only** with respect to `resumes` and `resume_versions`.

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/resumes/{resume_id}/ats/analyze` | Rate-limited (`30/min`). Runs deterministic structural, content-quality, optional job-description (`<= 30,000` chars), and optional compiled-PDF (`pypdf`/`pdfplumber`) checks. Supports `expected_revision` (`409`), `render_job_id` (ownership-checked `404`), and `include_pdf`. Returns `201 Created` with full report, separate dimension scores, findings, and methodology. |
| `GET` | `/api/resumes/{resume_id}/ats/latest` | Returns the most recent persisted ATS report for the resume along with `current_revision` and `is_stale`. |
| `GET` | `/api/resumes/{resume_id}/ats/history` | Returns paginated summary metadata for past ATS analyses (`limit` 1..50, default 20). |
| `GET` | `/api/resumes/{resume_id}/ats/{analysis_id}` | Returns full details for a single persisted ATS analysis report owned by the caller. |

## AI Resume Assistant Endpoints (Phase 8)

All AI endpoints require authentication, enforce strict resume ownership (`404` on missing/cross-user records), never expose `AI_API_KEY` or provider internals, and are **read-only** with respect to `resumes` and `resume_versions`.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/ai/status` | Returns safe configuration state (`enabled`, `configured`, `provider`, `model`), user 24-hour quota snapshot, and disclaimer. Zero secrets exposed. |
| `POST` | `/api/resumes/{resume_id}/ai/writing` | Generates structured, PII-minimized writing suggestions (`summary`, `workExperience`, `internships`, `projects`, `skills`) with factual-preservation warnings and clarifying questions. Enforces `expected_revision` (`409`), rate limits & daily quota (`429`), and graceful degraded mode (`503`). |
| `POST` | `/api/resumes/{resume_id}/ai/tailor` | Reuses Phase 7 deterministic ATS JD comparison and returns grounded tailoring suggestions, clarifying questions, and `requirements_not_evidenced`. |

## Operational Probes (Phase 9)

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Basic liveness and PostgreSQL connectivity probe (`200` / `503`). |
| `GET` | `/api/ready` | Deep readiness check covering PostgreSQL, Redis, and artifact storage (`200` / `503`). |
