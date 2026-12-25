# Resutex Security Architecture & Release Audit Report (Phases 9–10)

## 1. Defense-in-Depth Architecture

- **Authentication & Sessions:** Argon2id password hashing, short-lived JWT access tokens (`15 min`), opaque rotating refresh tokens stored SHA-256 hashed in PostgreSQL (`refresh_tokens`), family-based reuse detection, HttpOnly refresh cookie + double-submit CSRF cookie + `Origin` validation. Production topology finalized on **same-origin `/api/*` rewrite proxy** (first-party cookies, blank `COOKIE_DOMAIN`).
- **Authorization & Workspace Isolation:** Every private resource (`resumes`, `resume_versions`, `render_jobs`, `ats_analyses`, `ai_usage_logs`) enforces `user_id` ownership server-side, returning `404` on missing or cross-user access to prevent existence leaks / IDOR.
- **HTTP Security Headers & Body Limits:** Middleware in `backend/app/main.py` and Nginx (`infrastructure/nginx/nginx.conf`) / Vercel (`frontend/vercel.json`) enforce:
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
  - `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` (non-PDF API responses)
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains` (when `COOKIE_SECURE=true`)
  - Request body cap via `MAX_REQUEST_BODY_BYTES` (`1 MB` backend default; `2m` Nginx proxy limit) returning HTTP `413` (`payload_too_large`).
- **Distributed Rate Limiting & Concurrency Controls:**
  - `backend/app/core/rate_limit.py` uses atomic Redis Lua sliding-window scripts (`ZREMRANGEBYSCORE`, `ZCARD`, `ZADD`, `PEXPIRE`) with unique member IDs (`now_ms:uuid`) to prevent concurrent bypass across multiple backend instances.
  - Applied to `/auth/register` (`10/min`), `/auth/login` (`15/min`), `/auth/refresh` (`30/min`), `/auth/password-reset/request` (`5/min`), `/auth/password-reset/confirm` (`10/min`), `/renders` (`20/min`), `/ats/analyze` (`30/min`), and per-user AI requests (`AI_RATE_LIMIT_PER_MINUTE`, default `10/min`).
  - Concurrent AI quota reservation (`acquire_ai_quota_slot` / `release_ai_quota_slot`) atomically tracks in-flight AI requests alongside 24-hour DB `ai_usage_logs` counts so bursts cannot bypass `AI_DAILY_USER_QUOTA`.
- **Artifact Storage Safety:** Both `LocalFileStorage` and `S3ArtifactStorage` enforce `validate_storage_key()` (blocks absolute paths, backslashes, `..` segments, and root escapes). S3/R2 uploads explicitly set `ACL="private"` and `ContentType="application/pdf"`. Public bucket URLs are never exposed; all reads stream through ownership-enforced FastAPI routes.
- **LaTeX Compilation Sandbox:** Isolated ARQ worker (`resutex-rendering-worker`) with zero public port, internal-only network in Compose (`resutex-internal`, `internal: true`), non-root `renderer` (`uid 10001`), read-only rootfs, `/tmp` tmpfs (`noexec,nosuid,256m`), `1g` RAM, `2.0` CPUs, `-no-shell-escape`, restricted `texmf.cnf` (`openin_any = p`, `openout_any = r`), strict single-pass escaping, URL scheme allowlist, and sanitized logs.
- **AI Safety & Privacy:** Backend-only `SecretStr` API keys, PII minimization (excludes `personalInfo`), XML-like untrusted-data delimiters, prompt-injection signal detection, strict `extra="forbid"` JSON output parsing, authoritative DB `original_text` lookup (drops hallucinated target IDs), factual-preservation checks, and metadata-only `ai_usage_logs`.
- **Production Config Guardrails:** `get_settings()` logs explicit warnings in `production` when `JWT_SECRET_KEY` is weak/default, `COOKIE_SECURE=false`, `DEBUG=true`, `CORS_ORIGINS` includes `*`, or `ARTIFACT_STORAGE_BACKEND=s3` without `S3_BUCKET`.

## 2. Phase 10 Security Release Check (Refreshed After `boto3==1.45.8`)

**Resutex is NOT described as vulnerability-free.** The following advisories were observed during the refreshed Phase 10 `pip-audit` and `npm audit` runs (`boto3==1.45.8` introduced zero new advisories):

| Ecosystem | Package & Advisory | Severity | Status / Exposure | Mitigation & Release Decision |
| --- | --- | --- | --- | --- |
| **Python (`backend/` & `rendering/`)** | `pillow 13.0.0` (`CVE-2026-137940`) | **Medium** | Open — **no upstream fix version published yet** | Transitive dependency of `pdfplumber`. Resutex does **not** accept user-uploaded images and only parses locally compiled PDFs under strict size/time limits. **Accepted with monitoring** until a patched `pillow` release ships. |
| **npm (`frontend/` runtime)** | `zod 3.x` (`GHSA-mrhx-c7xc-m3w5`) | **High** | Open — requires breaking SemVer major (`zod 3 → 4.6.7` + `@hookform/resolvers`) | Oversized constrained-collection DoS. Mitigated by `MAX_REQUEST_BODY_BYTES=1MB`, `512KB` JSON import cap, and authoritative backend Pydantic v2 validation. **Deferred to dedicated post-launch migration.** |
| **npm (`frontend/` dev-only)** | `vitest@2`, `tinypool`, nested `vite<=6.4.5` (`GHSA-5xrq-8626-4rwp`, `GHSA-5gmw-xhrv-c9v3`, `GHSA-85c8-ppgw-ccpr`, `GHSA-p4f5-76q4-ffq7`) | **Critical** (3 packages) | Open — **dev/test toolchain only**; requires `vitest 2 → 5.1.2` | Never included in production bundle. Top-level production `vite` is already `6.4.6`. **Accepted for launch; schedule `vitest 5` upgrade post-release.** |
| **npm (`frontend/` dev-only)** | `jsdom@25`, `parse5` (`GHSA-wp8c-jm64-5g84`) | **High** | Open — **dev/test toolchain only**; requires `jsdom 25 → 31.3.0` | Test environment only; never shipped to browsers. **Schedule alongside `vitest 5`.** |
| **npm (`frontend/` dev-only)** | `@vitest/mocker`, `esbuild<=0.24.2`, `vite-node` (`GHSA-82fw-gwwq-j7x9`, `GHSA-qxg6-89mg-rqv8`, `GHSA-67mh-4wv8-2f99`) | **Moderate** (3 packages) | Open — **dev/test toolchain only**; resolved by `vitest 5` | Test runner only; never exposed in production. **Schedule alongside `vitest 5`.** |

*(Total `npm audit`: 9 advisories — 3 moderate, 3 high, 3 critical; 8 dev-only, 1 runtime mitigated.)*

### Previously Fixed Security Findings (Phase 9)
- Replaced in-memory rate limiter with atomic Redis Lua sliding-window limiter + atomic in-flight AI quota slot reservation (**Fixed**).
- Added HTTP security headers middleware (incl. HSTS when `COOKIE_SECURE=true`) and global `413 payload_too_large` guard (**Fixed**).
- Added `auth_refresh` (`30/min`) rate limit and production startup config warnings (**Fixed**).
- Added `AuthBootstrap` single-flight refresh routing to prevent `React.StrictMode` double-refresh revocation (**Fixed**).

## 3. Residual Limitations

- Prompt-injection regex checks are defense-in-depth; untrusted delimiters and explicit human approval remain the primary safety boundary.
- Automated factual-preservation checks detect numeric tokens and curated canonical skills, not subtle semantic exaggerations.
- On PaaS hosts like Render, worker isolation relies on OS/process-level sandboxing (`-no-shell-escape`, `texmf.cnf`, `rlimit`, stripped env, non-root uid `10001`, no public port) because Render workers do not permit nested Docker-in-Docker or arbitrary seccomp/cgroup nesting. Self-hosted Compose (`docker-compose.prod.yml`) additionally enforces `read_only: true` and `internal: true` networking.
