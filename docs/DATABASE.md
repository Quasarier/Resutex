# Resutex Database Documentation

**Engine:** PostgreSQL 17  
**ORM / Migrations:** SQLAlchemy 2.0 Async (`asyncpg`) + Alembic

## Migration Revisions

1. `0001_initial_foundation` — Enables `pgcrypto` extension.
2. `0002_auth_and_resumes` — Creates `users`, `refresh_tokens`, `password_reset_tokens`, `resumes`, and `resume_versions`.
3. `0003_render_jobs` — Creates `render_jobs` for durable async Redis/ARQ rendering, caching, and artifact metadata.
4. `0004_ats_analyses` — Creates `ats_analyses` for read-only ATS analysis report snapshots linked to specific resume revisions.
5. `0005_ai_usage_logs` — Creates `ai_usage_logs` for privacy-preserving AI usage metadata and 24-hour quota tracking.

## Schema Overview (Phase 2)

### `users`
- `id` (`UUID`, PK)
- `email` (`VARCHAR(320)`, unique, indexed, normalized lowercase)
- `password_hash` (`VARCHAR(255)`, Argon2id)
- `full_name` (`VARCHAR(120)`)
- `is_active` (`BOOLEAN`, default `true`)
- `created_at`, `updated_at` (`TIMESTAMPTZ`)

### `refresh_tokens`
- `id` (`UUID`, PK)
- `user_id` (`UUID`, FK → `users.id` `ON DELETE CASCADE`, indexed)
- `family_id` (`UUID`, indexed; enables reuse-detection family revocation)
- `token_hash` (`VARCHAR(64)`, SHA-256 hex, unique, indexed)
- `expires_at` (`TIMESTAMPTZ`, indexed)
- `revoked_at` (`TIMESTAMPTZ`, nullable)
- `replaced_by_id` (`UUID`, FK → `refresh_tokens.id` `ON DELETE SET NULL`, nullable)
- `created_at` (`TIMESTAMPTZ`)
- Composite index: `ix_refresh_tokens_user_family (user_id, family_id)`

### `password_reset_tokens`
- `id` (`UUID`, PK)
- `user_id` (`UUID`, FK → `users.id` `ON DELETE CASCADE`, indexed)
- `token_hash` (`VARCHAR(64)`, SHA-256 hex, unique, indexed)
- `expires_at` (`TIMESTAMPTZ`)
- `used_at` (`TIMESTAMPTZ`, nullable)
- `created_at` (`TIMESTAMPTZ`)

### `resumes`
- `id` (`UUID`, PK)
- `user_id` (`UUID`, FK → `users.id` `ON DELETE CASCADE`, indexed)
- `title` (`VARCHAR(160)`)
- `status` (`VARCHAR(32)`, check `status IN ('draft', 'active', 'archived')`)
- `schema_version` (`VARCHAR(16)`, default `'1.0.0'`)
- `content` (`JSONB`, canonical resume content)
- `design` (`JSONB`, visual template/design config)
- `revision` (`INTEGER`, default `1`, foundation for Phase 3 optimistic concurrency)
- `created_at`, `updated_at` (`TIMESTAMPTZ`)
- Composite index: `ix_resumes_user_updated (user_id, updated_at)`

### `resume_versions`
- `id` (`UUID`, PK)
- `resume_id` (`UUID`, FK → `resumes.id` `ON DELETE CASCADE`, indexed)
- `version_number` (`INTEGER`)
- `label` (`VARCHAR(120)`, nullable)
- `content` (`JSONB`)
- `design` (`JSONB`)
- `created_at` (`TIMESTAMPTZ`)
- Unique constraint: `uq_resume_versions_resume_num (resume_id, version_number)`

### `render_jobs` (Phase 6)
- `id` (`UUID`, PK)
- `user_id` (`UUID`, FK → `users.id` `ON DELETE CASCADE`, indexed)
- `resume_id` (`UUID`, FK → `resumes.id` `ON DELETE CASCADE`, indexed)
- `resume_version_id` (`UUID`, FK → `resume_versions.id` `ON DELETE SET NULL`, nullable)
- `source_job_id` (`UUID`, FK → `render_jobs.id` `ON DELETE SET NULL`, nullable; tracks cache hits & retries)
- `resume_revision` (`INTEGER`)
- `status` (`VARCHAR(24)`, check `status IN ('queued', 'processing', 'completed', 'failed', 'cancelled')`)
- `progress` (`INTEGER`, check `0 <= progress <= 100`)
- `input_hash` (`VARCHAR(64)`, SHA-256 cache key)
- `template_id`, `template_version`, `renderer_version`, `font_build_version`, `compiler`
- `idempotency_key` (`VARCHAR(128)`, nullable; partial unique index per user)
- `cache_hit` (`BOOLEAN`)
- `attempts`, `max_attempts`, `arq_job_id`
- `storage_key`, `pdf_sha256`, `page_count`, `size_bytes`, `duration_ms`
- `error_code`, `error_message`, `diagnostics` (`JSONB`, nullable)
- `snapshot_content`, `snapshot_design` (`JSONB`, immutable snapshot rendered by worker)
- `created_at`, `started_at`, `completed_at`, `cancelled_at`, `updated_at` (`TIMESTAMPTZ`)
- Indexes:
  - `ix_render_jobs_user_resume_created (user_id, resume_id, created_at)`
  - `ix_render_jobs_user_hash_status (user_id, input_hash, status)`
  - `uq_render_jobs_user_idempotency (user_id, idempotency_key) WHERE idempotency_key IS NOT NULL`

### `ats_analyses` (Phase 7)
- `id` (`UUID`, PK)
- `user_id` (`UUID`, FK → `users.id` `ON DELETE CASCADE`, indexed)
- `resume_id` (`UUID`, FK → `resumes.id` `ON DELETE CASCADE`, indexed)
- `render_job_id` (`UUID`, FK → `render_jobs.id` `ON DELETE SET NULL`, nullable)
- `resume_revision` (`INTEGER`)
- `template_id` (`VARCHAR(32)`)
- `jd_hash` (`VARCHAR(64)`, nullable SHA-256 of sanitized JD text)
- `jd_excerpt` (`VARCHAR(240)`, nullable)
- `pdf_analyzed` (`BOOLEAN`, default `false`)
- `pdf_status` (`VARCHAR(32)`, check `IN ('analyzed', 'stale_pdf_analyzed', 'not_available', 'extraction_failed')`)
- `structural_score`, `content_quality_score`, `overall_index` (`INTEGER`, check `0..100`)
- `jd_relevance_score` (`INTEGER`, nullable, check `NULL OR 0..100`)
- `critical_count`, `warning_count`, `info_count` (`INTEGER`, default `0`)
- `report` (`JSONB`, full dimensions, findings, JD comparison, PDF summary, methodology)
- `created_at` (`TIMESTAMPTZ`)
- Index: `ix_ats_analyses_user_resume_created (user_id, resume_id, created_at)`

### `ai_usage_logs` (Phase 8)
- `id` (`UUID`, PK)
- `user_id` (`UUID`, FK → `users.id` `ON DELETE CASCADE`, indexed)
- `resume_id` (`UUID`, FK → `resumes.id` `ON DELETE SET NULL`, nullable, indexed)
- `endpoint` (`VARCHAR(64)` — e.g. `writing`, `tailor`)
- `target_section` (`VARCHAR(32)`, nullable)
- `provider` (`VARCHAR(64)`), `model` (`VARCHAR(120)`)
- `status` (`VARCHAR(32)`, check `IN ('succeeded', 'provider_error', 'timeout', 'rate_limited', 'invalid_output', 'quota_exceeded', 'unconfigured')`)
- `prompt_tokens`, `completion_tokens`, `total_tokens`, `latency_ms` (`INTEGER`, nullable)
- `error_code` (`VARCHAR(64)`, nullable)
- `created_at` (`TIMESTAMPTZ`)
- Indexes: `ix_ai_usage_logs_user_created (user_id, created_at)`, `ix_ai_usage_logs_resume_created (resume_id, created_at)`
- Privacy invariant: **no raw resume content, job-description text, prompts, or PII stored.**

## Common Migration Commands

```powershell
cd backend
uv run alembic current
uv run alembic upgrade head
uv run alembic downgrade -1
```
