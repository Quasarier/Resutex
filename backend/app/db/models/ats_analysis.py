import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


def _utcnow() -> datetime:
    return datetime.now(UTC)


class AtsAnalysis(Base):
    """Persisted read-only ATS analysis report linked to a specific resume revision."""

    __tablename__ = "ats_analyses"
    __table_args__ = (
        CheckConstraint(
            "pdf_status IN ('analyzed', 'stale_pdf_analyzed', 'not_available', "
            "'extraction_failed')",
            name="valid_ats_pdf_status",
        ),
        CheckConstraint(
            "structural_score >= 0 AND structural_score <= 100",
            name="valid_ats_structural_score",
        ),
        CheckConstraint(
            "content_quality_score >= 0 AND content_quality_score <= 100",
            name="valid_ats_content_quality_score",
        ),
        CheckConstraint(
            "jd_relevance_score IS NULL OR (jd_relevance_score >= 0 AND jd_relevance_score <= 100)",
            name="valid_ats_jd_relevance_score",
        ),
        CheckConstraint(
            "overall_index >= 0 AND overall_index <= 100",
            name="valid_ats_overall_index",
        ),
        Index("ix_ats_analyses_user_resume_created", "user_id", "resume_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    resume_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("resumes.id", ondelete="CASCADE"), index=True, nullable=False
    )
    render_job_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("render_jobs.id", ondelete="SET NULL"),
        nullable=True,
    )
    resume_revision: Mapped[int] = mapped_column(Integer, nullable=False)
    template_id: Mapped[str] = mapped_column(String(32), nullable=False)

    jd_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
    jd_excerpt: Mapped[str | None] = mapped_column(String(240), nullable=True)

    pdf_analyzed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    pdf_status: Mapped[str] = mapped_column(String(32), nullable=False)

    structural_score: Mapped[int] = mapped_column(Integer, nullable=False)
    content_quality_score: Mapped[int] = mapped_column(Integer, nullable=False)
    jd_relevance_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    overall_index: Mapped[int] = mapped_column(Integer, nullable=False)

    critical_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    warning_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    info_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    report: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, nullable=False
    )
