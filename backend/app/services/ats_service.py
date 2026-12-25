"""Read-only ATS analysis persistence and orchestration service."""

from __future__ import annotations

import asyncio
import hashlib
import uuid
from typing import Any, cast

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.ats_analysis import AtsAnalysis
from app.db.models.render_job import RenderJob
from app.schemas.ats_api import (
    AtsAnalysisResponse,
    AtsAnalysisSummary,
    AtsAnalyzeRequest,
    AtsDimensionScore,
    AtsFinding,
    AtsHistoryResponse,
    AtsMethodology,
    JobDescriptionComparison,
    LatestAtsAnalysisResponse,
    PdfAnalysisStatus,
    PdfInspectionSummary,
)
from app.schemas.resume import ResumeContent, ResumeDesign
from app.services.ats import (
    METHODOLOGY,
    analyze_compiled_pdf,
    compare_job_description,
    compute_scores,
    run_content_quality_checks,
    run_structural_checks,
    sanitize_job_description,
)
from app.services.resume_service import _get_owned_resume, _raise_revision_conflict
from app.services.storage import ArtifactStorage

_SEVERITY_ORDER = {"critical": 0, "warning": 1, "info": 2}


def _to_summary(row: AtsAnalysis) -> AtsAnalysisSummary:
    return AtsAnalysisSummary(
        id=row.id,
        resume_id=row.resume_id,
        resume_revision=row.resume_revision,
        template_id=row.template_id,
        render_job_id=row.render_job_id,
        pdf_analyzed=row.pdf_analyzed,
        pdf_status=cast(PdfAnalysisStatus, row.pdf_status),
        structural_score=row.structural_score,
        content_quality_score=row.content_quality_score,
        jd_relevance_score=row.jd_relevance_score,
        overall_index=row.overall_index,
        critical_count=row.critical_count,
        warning_count=row.warning_count,
        info_count=row.info_count,
        has_job_description=row.jd_hash is not None,
        created_at=row.created_at,
    )


def _to_response(row: AtsAnalysis, *, current_revision: int) -> AtsAnalysisResponse:
    report = row.report or {}
    raw_dimensions = report.get("dimensions", {})
    dimensions = {k: AtsDimensionScore.model_validate(v) for k, v in raw_dimensions.items()}
    findings = [AtsFinding.model_validate(item) for item in report.get("findings", [])]
    jd_raw = report.get("job_description_comparison")
    jd_comparison = JobDescriptionComparison.model_validate(jd_raw) if jd_raw is not None else None
    pdf_raw = report.get("pdf_inspection")
    pdf_inspection = (
        PdfInspectionSummary.model_validate(pdf_raw)
        if pdf_raw is not None
        else PdfInspectionSummary(status=cast(PdfAnalysisStatus, row.pdf_status))
    )
    meth_raw = report.get("methodology")
    methodology = AtsMethodology.model_validate(meth_raw) if meth_raw is not None else METHODOLOGY
    return AtsAnalysisResponse(
        **_to_summary(row).model_dump(),
        dimensions=dimensions,
        findings=findings,
        job_description_comparison=jd_comparison,
        pdf_inspection=pdf_inspection,
        methodology=methodology,
        is_stale=row.resume_revision != current_revision,
        current_revision=current_revision,
    )


async def _resolve_render_job(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    resume_id: uuid.UUID,
    current_revision: int,
    requested_job_id: uuid.UUID | None,
) -> RenderJob | None:
    if requested_job_id is not None:
        result = await db.execute(
            select(RenderJob).where(
                RenderJob.id == requested_job_id,
                RenderJob.user_id == user_id,
                RenderJob.resume_id == resume_id,
                RenderJob.status == "completed",
            )
        )
        job = result.scalar_one_or_none()
        if job is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Completed render job not found for this resume.",
            )
        return job

    # Prefer a completed render matching the exact current saved revision.
    exact_stmt = (
        select(RenderJob)
        .where(
            RenderJob.user_id == user_id,
            RenderJob.resume_id == resume_id,
            RenderJob.resume_revision == current_revision,
            RenderJob.status == "completed",
        )
        .order_by(RenderJob.completed_at.desc().nullslast(), RenderJob.created_at.desc())
        .limit(1)
    )
    exact_job = (await db.execute(exact_stmt)).scalar_one_or_none()
    if exact_job is not None:
        return exact_job

    # Otherwise fall back to the most recent completed PDF for stale inspection.
    fallback_stmt = (
        select(RenderJob)
        .where(
            RenderJob.user_id == user_id,
            RenderJob.resume_id == resume_id,
            RenderJob.status == "completed",
        )
        .order_by(RenderJob.completed_at.desc().nullslast(), RenderJob.created_at.desc())
        .limit(1)
    )
    return (await db.execute(fallback_stmt)).scalar_one_or_none()


def _read_artifact_if_present(storage: ArtifactStorage, key: str | None) -> bytes | None:
    if not key:
        return None
    if not storage.exists(key):
        return None
    return storage.get_bytes(key)


async def run_ats_analysis(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    resume_id: uuid.UUID,
    payload: AtsAnalyzeRequest,
    storage: ArtifactStorage,
) -> AtsAnalysisResponse:
    """Execute deterministic read-only ATS analysis and persist the report snapshot."""
    resume = await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)
    if payload.expected_revision is not None and resume.revision != payload.expected_revision:
        _raise_revision_conflict(resume, payload.expected_revision)

    content = ResumeContent.model_validate(resume.content)
    design = ResumeDesign.model_validate(resume.design)

    # 1. Structural & content quality checks on saved canonical resume JSON.
    findings: list[AtsFinding] = []
    findings.extend(run_structural_checks(content, design))
    findings.extend(run_content_quality_checks(content))

    # 2. Optional compiled PDF inspection (strictly read-only, non-blocking).
    pdf_text: str | None = None
    render_job: RenderJob | None = None
    pdf_inspection = PdfInspectionSummary(
        status="not_available",
        notes=[
            "No compiled PDF was inspected. Open the Compiled PDF tab to compile a PDF "
            "for reading-order and font checks."
        ],
    )
    pdf_analyzed = False

    if payload.include_pdf:
        render_job = await _resolve_render_job(
            db,
            user_id=user_id,
            resume_id=resume_id,
            current_revision=resume.revision,
            requested_job_id=payload.render_job_id,
        )
        if render_job is not None:
            pdf_bytes = await asyncio.to_thread(
                _read_artifact_if_present, storage, render_job.storage_key
            )
            if pdf_bytes is not None:
                pdf_inspection, pdf_findings, pdf_text = await asyncio.to_thread(
                    analyze_compiled_pdf,
                    pdf_bytes,
                    content,
                    design,
                    render_job_id=render_job.id,
                    rendered_revision=render_job.resume_revision,
                    current_revision=resume.revision,
                )
                findings.extend(pdf_findings)
                pdf_analyzed = pdf_inspection.status in {"analyzed", "stale_pdf_analyzed"}
            else:
                pdf_inspection = PdfInspectionSummary(
                    status="not_available",
                    render_job_id=render_job.id,
                    rendered_revision=render_job.resume_revision,
                    notes=[
                        "The latest render artifact file is not currently available on storage. "
                        "Recompile the PDF to include PDF layout checks."
                    ],
                )
    else:
        pdf_inspection = PdfInspectionSummary(
            status="not_available",
            notes=["PDF inspection was skipped for this run (structured JSON analysis only)."],
        )

    # 3. Optional job-description keyword comparison.
    jd_comparison: JobDescriptionComparison | None = None
    jd_hash: str | None = None
    jd_excerpt: str | None = None
    if payload.job_description:
        cleaned_jd = sanitize_job_description(payload.job_description)
        if cleaned_jd:
            jd_hash = hashlib.sha256(cleaned_jd.encode("utf-8")).hexdigest()
            jd_excerpt = cleaned_jd[:237] + ("…" if len(cleaned_jd) > 237 else "")
            jd_comparison, jd_findings = compare_job_description(
                content,
                payload.job_description,
                pdf_text=pdf_text,
            )
            findings.extend(jd_findings)

    # 4. Sort findings cleanly and compute transparent dimension scores.
    findings.sort(key=lambda f: (_SEVERITY_ORDER.get(f.severity, 9), f.category, f.id))
    critical_count = sum(1 for f in findings if f.severity == "critical")
    warning_count = sum(1 for f in findings if f.severity == "warning")
    info_count = sum(1 for f in findings if f.severity == "info")

    structural_score, content_score, jd_score, overall_index, dimensions = compute_scores(
        findings, jd_comparison
    )

    report_payload: dict[str, Any] = {
        "dimensions": {k: v.model_dump(mode="json") for k, v in dimensions.items()},
        "findings": [f.model_dump(mode="json") for f in findings],
        "job_description_comparison": (
            jd_comparison.model_dump(mode="json") if jd_comparison is not None else None
        ),
        "pdf_inspection": pdf_inspection.model_dump(mode="json"),
        "methodology": METHODOLOGY.model_dump(mode="json"),
    }

    analysis = AtsAnalysis(
        user_id=user_id,
        resume_id=resume.id,
        render_job_id=render_job.id if render_job is not None else None,
        resume_revision=resume.revision,
        template_id=design.templateId,
        jd_hash=jd_hash,
        jd_excerpt=jd_excerpt,
        pdf_analyzed=pdf_analyzed,
        pdf_status=pdf_inspection.status,
        structural_score=structural_score,
        content_quality_score=content_score,
        jd_relevance_score=jd_score,
        overall_index=overall_index,
        critical_count=critical_count,
        warning_count=warning_count,
        info_count=info_count,
        report=report_payload,
    )
    db.add(analysis)
    await db.commit()
    await db.refresh(analysis)

    return _to_response(analysis, current_revision=resume.revision)


async def get_latest_ats_analysis(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    resume_id: uuid.UUID,
) -> LatestAtsAnalysisResponse:
    resume = await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)
    result = await db.execute(
        select(AtsAnalysis)
        .where(AtsAnalysis.user_id == user_id, AtsAnalysis.resume_id == resume_id)
        .order_by(AtsAnalysis.created_at.desc())
        .limit(1)
    )
    row = result.scalar_one_or_none()
    if row is None:
        return LatestAtsAnalysisResponse(
            analysis=None,
            current_revision=resume.revision,
            is_stale=False,
        )
    response = _to_response(row, current_revision=resume.revision)
    return LatestAtsAnalysisResponse(
        analysis=response,
        current_revision=resume.revision,
        is_stale=response.is_stale,
    )


async def list_ats_history(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    resume_id: uuid.UUID,
    limit: int = 20,
) -> AtsHistoryResponse:
    await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)
    count_result = await db.execute(
        select(func.count(AtsAnalysis.id)).where(
            AtsAnalysis.user_id == user_id,
            AtsAnalysis.resume_id == resume_id,
        )
    )
    total = int(count_result.scalar_one())
    items_result = await db.execute(
        select(AtsAnalysis)
        .where(AtsAnalysis.user_id == user_id, AtsAnalysis.resume_id == resume_id)
        .order_by(AtsAnalysis.created_at.desc())
        .limit(max(1, min(50, limit)))
    )
    items = [_to_summary(row) for row in items_result.scalars().all()]
    return AtsHistoryResponse(items=items, total=total)


async def get_ats_analysis(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    resume_id: uuid.UUID,
    analysis_id: uuid.UUID,
) -> AtsAnalysisResponse:
    resume = await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)
    result = await db.execute(
        select(AtsAnalysis).where(
            AtsAnalysis.id == analysis_id,
            AtsAnalysis.user_id == user_id,
            AtsAnalysis.resume_id == resume_id,
        )
    )
    row = result.scalar_one_or_none()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="ATS analysis report not found.",
        )
    return _to_response(row, current_revision=resume.revision)
