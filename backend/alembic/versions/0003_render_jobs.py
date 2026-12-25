"""Create render_jobs table for async LaTeX PDF rendering and caching.

Revision ID: 0003_render_jobs
Revises: 0002_auth_and_resumes
Create Date: 2026-12-24 22:05:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0003_render_jobs"
down_revision: str | None = "0002_auth_and_resumes"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "render_jobs",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("resume_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("resume_version_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("source_job_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("resume_revision", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False, server_default="queued"),
        sa.Column("progress", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("input_hash", sa.String(length=64), nullable=False),
        sa.Column("template_id", sa.String(length=32), nullable=False),
        sa.Column("template_version", sa.String(length=32), nullable=False),
        sa.Column("renderer_version", sa.String(length=32), nullable=False),
        sa.Column("font_build_version", sa.String(length=64), nullable=False),
        sa.Column("compiler", sa.String(length=32), nullable=False, server_default="xelatex"),
        sa.Column("idempotency_key", sa.String(length=128), nullable=True),
        sa.Column("cache_hit", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("attempts", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("max_attempts", sa.Integer(), nullable=False, server_default="3"),
        sa.Column("arq_job_id", sa.String(length=128), nullable=True),
        sa.Column("storage_key", sa.String(length=512), nullable=True),
        sa.Column("pdf_sha256", sa.String(length=64), nullable=True),
        sa.Column("page_count", sa.Integer(), nullable=True),
        sa.Column("size_bytes", sa.Integer(), nullable=True),
        sa.Column("duration_ms", sa.Integer(), nullable=True),
        sa.Column("error_code", sa.String(length=64), nullable=True),
        sa.Column("error_message", sa.String(length=500), nullable=True),
        sa.Column("diagnostics", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("snapshot_content", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("snapshot_design", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("cancelled_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "status IN ('queued', 'processing', 'completed', 'failed', 'cancelled')",
            name=op.f("ck_render_jobs_valid_render_job_status"),
        ),
        sa.CheckConstraint(
            "progress >= 0 AND progress <= 100",
            name=op.f("ck_render_jobs_valid_render_job_progress"),
        ),
        sa.ForeignKeyConstraint(
            ["resume_id"],
            ["resumes.id"],
            name=op.f("fk_render_jobs_resume_id_resumes"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["resume_version_id"],
            ["resume_versions.id"],
            name=op.f("fk_render_jobs_resume_version_id_resume_versions"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["source_job_id"],
            ["render_jobs.id"],
            name=op.f("fk_render_jobs_source_job_id_render_jobs"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_render_jobs_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_render_jobs")),
    )
    op.create_index(op.f("ix_render_jobs_user_id"), "render_jobs", ["user_id"], unique=False)
    op.create_index(op.f("ix_render_jobs_resume_id"), "render_jobs", ["resume_id"], unique=False)
    op.create_index(
        "ix_render_jobs_user_resume_created",
        "render_jobs",
        ["user_id", "resume_id", "created_at"],
        unique=False,
    )
    op.create_index(
        "ix_render_jobs_user_hash_status",
        "render_jobs",
        ["user_id", "input_hash", "status"],
        unique=False,
    )
    op.create_index(
        "uq_render_jobs_user_idempotency",
        "render_jobs",
        ["user_id", "idempotency_key"],
        unique=True,
        postgresql_where=sa.text("idempotency_key IS NOT NULL"),
    )


def downgrade() -> None:
    op.drop_index(
        "uq_render_jobs_user_idempotency",
        table_name="render_jobs",
        postgresql_where=sa.text("idempotency_key IS NOT NULL"),
    )
    op.drop_index("ix_render_jobs_user_hash_status", table_name="render_jobs")
    op.drop_index("ix_render_jobs_user_resume_created", table_name="render_jobs")
    op.drop_index(op.f("ix_render_jobs_resume_id"), table_name="render_jobs")
    op.drop_index(op.f("ix_render_jobs_user_id"), table_name="render_jobs")
    op.drop_table("render_jobs")
