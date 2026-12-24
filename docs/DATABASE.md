# Resutex Database Documentation

**Engine:** PostgreSQL 17  
**ORM / Migrations:** SQLAlchemy 2.0 Async (`asyncpg`) + Alembic

## Migration Revisions

1. `0001_initial_foundation` — Enables `pgcrypto` extension.
2. `0002_auth_and_resumes` — Creates `users`, `refresh_tokens`, `password_reset_tokens`, `resumes`, and `resume_versions`.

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

## Common Migration Commands

```powershell
cd backend
uv run alembic current
uv run alembic upgrade head
uv run alembic downgrade -1
```
