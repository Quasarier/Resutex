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
