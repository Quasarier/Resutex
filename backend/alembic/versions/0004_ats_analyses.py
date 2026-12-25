"""Create ats_analyses table for read-only ATS analysis and validation reports.

Revision ID: 0004_ats_analyses
Revises: 0003_render_jobs
Create Date: 2026-12-25 09:30:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0004_ats_analyses"
down_revision: str | None = "0003_render_jobs"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "ats_analyses",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("resume_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("render_job_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("resume_revision", sa.Integer(), nullable=False),
        sa.Column("template_id", sa.String(length=32), nullable=False),
        sa.Column("jd_hash", sa.String(length=64), nullable=True),
        sa.Column("jd_excerpt", sa.String(length=240), nullable=True),
        sa.Column("pdf_analyzed", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("pdf_status", sa.String(length=32), nullable=False),
        sa.Column("structural_score", sa.Integer(), nullable=False),
        sa.Column("content_quality_score", sa.Integer(), nullable=False),
        sa.Column("jd_relevance_score", sa.Integer(), nullable=True),
        sa.Column("overall_index", sa.Integer(), nullable=False),
        sa.Column("critical_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("warning_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("info_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("report", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "pdf_status IN ('analyzed', 'stale_pdf_analyzed', 'not_available', "
            "'extraction_failed')",
            name=op.f("ck_ats_analyses_valid_ats_pdf_status"),
        ),
        sa.CheckConstraint(
            "structural_score >= 0 AND structural_score <= 100",
            name=op.f("ck_ats_analyses_valid_ats_structural_score"),
        ),
        sa.CheckConstraint(
            "content_quality_score >= 0 AND content_quality_score <= 100",
            name=op.f("ck_ats_analyses_valid_ats_content_quality_score"),
        ),
        sa.CheckConstraint(
            "jd_relevance_score IS NULL OR (jd_relevance_score >= 0 AND jd_relevance_score <= 100)",
            name=op.f("ck_ats_analyses_valid_ats_jd_relevance_score"),
        ),
        sa.CheckConstraint(
            "overall_index >= 0 AND overall_index <= 100",
            name=op.f("ck_ats_analyses_valid_ats_overall_index"),
        ),
        sa.ForeignKeyConstraint(
            ["render_job_id"],
            ["render_jobs.id"],
            name=op.f("fk_ats_analyses_render_job_id_render_jobs"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["resume_id"],
            ["resumes.id"],
            name=op.f("fk_ats_analyses_resume_id_resumes"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_ats_analyses_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_ats_analyses")),
    )
    op.create_index(op.f("ix_ats_analyses_user_id"), "ats_analyses", ["user_id"], unique=False)
    op.create_index(op.f("ix_ats_analyses_resume_id"), "ats_analyses", ["resume_id"], unique=False)
    op.create_index(
        "ix_ats_analyses_user_resume_created",
        "ats_analyses",
        ["user_id", "resume_id", "created_at"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_ats_analyses_user_resume_created", table_name="ats_analyses")
    op.drop_index(op.f("ix_ats_analyses_resume_id"), table_name="ats_analyses")
    op.drop_index(op.f("ix_ats_analyses_user_id"), table_name="ats_analyses")
    op.drop_table("ats_analyses")
