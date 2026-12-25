# Resutex Security Architecture & Phase 9 Audit Report

## 1. Defense-in-Depth Architecture

- **Authentication & Sessions:** Argon2id password hashing, short-lived JWT access tokens (`15 min`), opaque rotating refresh tokens stored SHA-256 hashed in PostgreSQL (`refresh_tokens`), family-based reuse detection, HttpOnly refresh cookie + double-submit CSRF cookie + `Origin` validation.
- **Authorization & Workspace Isolation:** Every private resource (`resumes`, `resume_versions`, `render_jobs`, `ats_analyses`, `ai_usage_logs`) enforces `user_id` ownership server-side, returning `404` on missing or cross-user access to prevent existence leaks / IDOR.
- **HTTP Security Headers & Body Limits:** Middleware in `backend/app/main.py` enforces:
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
  - `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` (non-PDF API responses)
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains` (when `COOKIE_SECURE=true`)
  - Request body cap via `MAX_REQUEST_BODY_BYTES` (`1 MB` default) returning HTTP `413` (`payload_too_large`).
- **Distributed Rate Limiting & Concurrency Controls:**
  - `backend/app/core/rate_limit.py` uses atomic Redis Lua sliding-window scripts (`ZREMRANGEBYSCORE`, `ZCARD`, `ZADD`, `PEXPIRE`) with unique member IDs (`now_ms:uuid`) to prevent concurrent bypass across multiple backend instances.
  - Applied to `/auth/register` (`10/min`), `/auth/login` (`15/min`), `/auth/refresh` (`30/min`), `/auth/password-reset/request` (`5/min`), `/auth/password-reset/confirm` (`10/min`), `/renders` (`20/min`), `/ats/analyze` (`30/min`), and per-user AI requests (`AI_RATE_LIMIT_PER_MINUTE`, default `10/min`).
  - Concurrent AI quota reservation (`acquire_ai_quota_slot` / `release_ai_quota_slot`) atomically tracks in-flight AI requests alongside 24-hour DB `ai_usage_logs` counts so bursts cannot bypass `AI_DAILY_USER_QUOTA`.
- **LaTeX Compilation Sandbox:** Isolated ARQ worker on internal-only network (`resutex-internal`, `internal: true`), non-root `renderer` (`uid 10001`), read-only rootfs, `/tmp` tmpfs (`noexec,nosuid,256m`), `1g` RAM, `2.0` CPUs, `-no-shell-escape`, restricted `texmf.cnf` (`openin_any = p`, `openout_any = r`), strict single-pass escaping, URL scheme allowlist, path-traversal-proof `validate_storage_key`, and sanitized logs.
- **AI Safety & Privacy:** Backend-only `SecretStr` API keys, PII minimization (excludes `personalInfo`), XML-like untrusted-data delimiters, prompt-injection signal detection, strict `extra="forbid"` JSON output parsing, authoritative DB `original_text` lookup (drops hallucinated target IDs), factual-preservation checks, and metadata-only `ai_usage_logs`.
- **Production Config Guardrails:** `get_settings()` logs explicit warnings in `production` when `JWT_SECRET_KEY` is weak/default, `COOKIE_SECURE=false`, `DEBUG=true`, or `CORS_ORIGINS` includes `*`.

## 2. Phase 9 Security Audit Findings by Severity

| Severity | Finding | Status | Notes / Mitigation |
| --- | --- | --- | --- |
| **Critical** | `vitest@2` / `tinypool` / nested `vite<=6.4.5` dev-toolchain advisories (`GHSA-5xrq-8626-4rwp`, `GHSA-5gmw-xhrv-c9v3`, `GHSA-85c8-ppgw-ccpr`, `GHSA-p4f5-76q4-ffq7`) | Open (Dev-only, SemVer major) | Test runner only; never shipped in production bundle. Top-level production `vite` is already `6.4.6`. Upgrading requires breaking `vitest 2 -> 5` major migration. |
| **High** | `zod@3` (`GHSA-mrhx-c7xc-m3w5`) oversized-collection DoS | Mitigated / Open (SemVer major) | Mitigated by `MAX_REQUEST_BODY_BYTES=1MB`, `resume_import_max_bytes=512KB`, and backend Pydantic v2 validation. Full upgrade requires breaking `zod 3 -> 4` + `@hookform/resolvers` migration. |
| **High** | `jsdom@25` / `parse5` (`GHSA-wp8c-jm64-5g84`) | Open (Dev-only, SemVer major) | Test environment only; never shipped to browsers. Requires `jsdom 25 -> 31` major upgrade. |
| **Medium** | `pillow==13.0.0` (`CVE-2026-137940`) in `backend/` and `rendering/` | Mitigated / Upstream No Fix | Transitive dependency of `pdfplumber`; no patched release published yet. Resutex never accepts user-uploaded images and only parses locally compiled PDFs inside strict size/time limits. |
| **Medium** | In-memory rate limiting bypassed across multiple instances; no concurrent AI quota lock | **Fixed (Phase 9)** | Replaced with atomic Redis Lua sliding-window limiter + atomic in-flight AI quota slot reservation (`fallback`/`closed` modes). |
| **Medium** | Missing HTTP security headers & global request body size cap | **Fixed (Phase 9)** | Added security headers middleware (incl. HSTS when `COOKIE_SECURE=true`) and `413` `payload_too_large` guard. |
| **Low** | Missing rate limit on `POST /api/auth/refresh` | **Fixed (Phase 9)** | Added `auth_refresh` (`30/min`) limit. |
| **Low** | Missing production config warnings (`COOKIE_SECURE`, `DEBUG`, wildcard CORS) | **Fixed (Phase 9)** | Added startup warnings in `get_settings()`. |
| **Moderate** | `@vitest/mocker`, `esbuild<=0.24.2` (nested in `vitest@2`), `vite-node` advisories | Open (Dev-only, SemVer major) | Test toolchain only; resolved alongside future `vitest 5` upgrade. |

## 3. Residual Limitations

- Prompt-injection regex checks are defense-in-depth; untrusted delimiters and explicit human approval remain the primary safety boundary.
- Automated factual-preservation checks detect numeric tokens and curated canonical skills, not subtle semantic exaggerations.
- `LocalFileStorage` is used for single-host development; Phase 10 production deployment should attach private S3/R2 storage behind `ArtifactStorage`.
