"""Durable render job orchestration, SHA-256 caching, and artifact access."""

from __future__ import annotations

import copy
import hashlib
import json
import logging
import re
import uuid
from datetime import UTC, datetime
from typing import Any, cast

from fastapi import HTTPException, status
from pydantic import ValidationError
from sqlalchemy import and_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.db.models.render_job import RenderJob
from app.db.models.resume import Resume, ResumeVersion
from app.schemas.render_api import (
    LatestRenderResponse,
    RenderJobCreateRequest,
    RenderJobResponse,
    RenderJobStatus,
)
from app.schemas.resume import ResumeContent, ResumeDesign
from app.services.render_queue import RenderQueueClient
from app.services.resume_service import _get_owned_resume, _raise_revision_conflict
from app.services.storage import ArtifactStorage
from app.services.template_registry import get_template_registry

logger = logging.getLogger(__name__)

_NON_RETRYABLE_ERROR_CODES = frozenset({"VALIDATION_ERROR", "TEMPLATE_NOT_FOUND"})
_UNSAFE_FILENAME_RE = re.compile(r"[^A-Za-z0-9._-]+")


def sanitize_download_filename(title: str, suffix: str = ".pdf") -> str:
    """Produce a safe ASCII download filename without path or header characters."""
    ext = suffix if suffix.startswith(".") else f".{suffix}"
    cleaned = _UNSAFE_FILENAME_RE.sub("_", title.strip()).strip("._-")
    if cleaned.lower().endswith(ext.lower()):
        cleaned = cleaned[: -len(ext)].strip("._-")
    if not cleaned:
        cleaned = "Resume"
    cleaned = cleaned[:80]
    return f"{cleaned}{ext}"


def compute_render_input_hash(
    *,
    schema_version: str,
    content: dict[str, Any],
    design: dict[str, Any],
    template_version: str,
    renderer_version: str,
    font_build_version: str,
    compiler: str = "xelatex",
    strict_fonts: bool = True,
    max_pages: int = 10,
) -> str:
    """Compute deterministic SHA-256 cache key across all inputs affecting PDF output."""
    canonical_payload = {
        "schemaVersion": schema_version,
        "content": content,
        "design": design,
        "templateVersion": template_version,
        "rendererVersion": renderer_version,
        "fontBuildVersion": font_build_version,
        "compiler": compiler,
        "strictFonts": strict_fonts,
        "maxPages": max_pages,
    }
    serialized = json.dumps(
        canonical_payload,
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=False,
    ).encode("utf-8")
    return hashlib.sha256(serialized).hexdigest()


def _to_response(job: RenderJob) -> RenderJobResponse:
    is_completed = job.status == "completed" and bool(job.storage_key)
    return RenderJobResponse(
        id=job.id,
        resume_id=job.resume_id,
        resume_version_id=job.resume_version_id,
        source_job_id=job.source_job_id,
        resume_revision=job.resume_revision,
        status=cast(RenderJobStatus, job.status),
        progress=job.progress,
        input_hash=job.input_hash,
        template_id=job.template_id,
        template_version=job.template_version,
        renderer_version=job.renderer_version,
        font_build_version=job.font_build_version,
        compiler=job.compiler,
        cache_hit=job.cache_hit,
        attempts=job.attempts,
        max_attempts=job.max_attempts,
        pdf_sha256=job.pdf_sha256,
        page_count=job.page_count,
        size_bytes=job.size_bytes,
        duration_ms=job.duration_ms,
        error_code=job.error_code,
        error_message=job.error_message,
        diagnostics=job.diagnostics,
        pdf_url=f"/api/renders/{job.id}/pdf" if is_completed else None,
        download_url=f"/api/renders/{job.id}/download" if is_completed else None,
        created_at=job.created_at,
        started_at=job.started_at,
        completed_at=job.completed_at,
        cancelled_at=job.cancelled_at,
        updated_at=job.updated_at,
    )


async def _get_owned_job(db: AsyncSession, *, user_id: uuid.UUID, job_id: uuid.UUID) -> RenderJob:
    result = await db.execute(
        select(RenderJob).where(RenderJob.id == job_id, RenderJob.user_id == user_id)
    )
    job = result.scalar_one_or_none()
    if job is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Render job not found.",
        )
    return job


def _validate_snapshot_for_render(
    content_raw: dict[str, Any], design_raw: dict[str, Any]
) -> tuple[dict[str, Any], dict[str, Any], str]:
    try:
        validated_content = ResumeContent.model_validate(content_raw)
        validated_design = ResumeDesign.model_validate(design_raw)
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "code": "render_validation_error",
                "message": "Resume content or design failed validation prior to rendering.",
                "details": {"errors": exc.errors(include_url=False, include_input=False)},
            },
        ) from exc

    registry = get_template_registry()
    valid_ids = {t.id for t in registry.templates}
    if validated_design.templateId not in valid_ids:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "code": "unknown_template",
                "message": f"Unsupported template: {validated_design.templateId}",
            },
        )

    return (
        validated_content.model_dump(mode="json"),
        validated_design.model_dump(mode="json"),
        registry.registryVersion,
    )


async def _enqueue_or_fail(
    db: AsyncSession,
    job: RenderJob,
    queue: RenderQueueClient,
) -> RenderJob:
    try:
        arq_job_id = await queue.enqueue_render_job(job.id)
    except Exception as exc:
        logger.error("Failed to enqueue render job %s: %s", job.id, type(exc).__name__)
        now = datetime.now(UTC)
        job.status = "failed"
        job.error_code = "QUEUE_UNAVAILABLE"
        job.error_message = "Rendering queue is temporarily unavailable. Please retry."
        job.completed_at = now
        job.updated_at = now
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "code": "queue_unavailable",
                "message": "Rendering queue is temporarily unavailable. Please retry.",
                "details": {"job_id": str(job.id)},
            },
        ) from exc

    job.arq_job_id = arq_job_id
    job.updated_at = datetime.now(UTC)
    await db.commit()
    await db.refresh(job)
    return job


async def create_or_reuse_render_job(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    payload: RenderJobCreateRequest,
    header_idempotency_key: str | None,
    settings: Settings,
    storage: ArtifactStorage,
    queue: RenderQueueClient,
) -> tuple[RenderJobResponse, bool]:
    """Create a render job or reuse an idempotent, in-flight, or cached job.

    Returns (RenderJobResponse, was_created).
    """
    resume = await _get_owned_resume(db, user_id=user_id, resume_id=payload.resume_id)

    if payload.expected_revision is not None and resume.revision != payload.expected_revision:
        _raise_revision_conflict(resume, payload.expected_revision)

    idempotency_key = payload.idempotency_key or (
        header_idempotency_key.strip()[:128] if header_idempotency_key else None
    )
    if idempotency_key:
        existing_idem = await db.execute(
            select(RenderJob).where(
                RenderJob.user_id == user_id,
                RenderJob.idempotency_key == idempotency_key,
            )
        )
        found_idem = existing_idem.scalar_one_or_none()
        if found_idem is not None:
            return (_to_response(found_idem), False)

    snapshot_content_raw: dict[str, Any] = resume.content
    snapshot_design_raw: dict[str, Any] = resume.design
    target_version_id: uuid.UUID | None = None

    if payload.resume_version_id is not None:
        version_result = await db.execute(
            select(ResumeVersion).where(
                ResumeVersion.id == payload.resume_version_id,
                ResumeVersion.resume_id == resume.id,
            )
        )
        version = version_result.scalar_one_or_none()
        if version is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Resume version not found.",
            )
        snapshot_content_raw = version.content
        snapshot_design_raw = version.design
        target_version_id = version.id

    content_dict, design_dict, template_version = _validate_snapshot_for_render(
        snapshot_content_raw, snapshot_design_raw
    )

    input_hash = compute_render_input_hash(
        schema_version=resume.schema_version,
        content=content_dict,
        design=design_dict,
        template_version=template_version,
        renderer_version=settings.renderer_version,
        font_build_version=settings.font_build_version,
        compiler="xelatex",
        strict_fonts=True,
        max_pages=settings.render_max_pages,
    )

    if not payload.force_refresh:
        # 1. Deduplicate identical in-flight jobs for this user + resume.
        active_result = await db.execute(
            select(RenderJob)
            .where(
                RenderJob.user_id == user_id,
                RenderJob.resume_id == resume.id,
                RenderJob.input_hash == input_hash,
                RenderJob.status.in_(("queued", "processing")),
            )
            .order_by(RenderJob.created_at.desc())
            .limit(1)
        )
        active_job = active_result.scalar_one_or_none()
        if active_job is not None:
            return (_to_response(active_job), False)

        # 2. Per-user SHA-256 cache lookup (never crosses user boundaries).
        cached_result = await db.execute(
            select(RenderJob)
            .where(
                RenderJob.user_id == user_id,
                RenderJob.input_hash == input_hash,
                RenderJob.status == "completed",
                RenderJob.storage_key.is_not(None),
            )
            .order_by(RenderJob.completed_at.desc())
            .limit(1)
        )
        cached_job = cached_result.scalar_one_or_none()
        if (
            cached_job is not None
            and cached_job.storage_key
            and storage.exists(cached_job.storage_key)
        ):
            if (
                cached_job.resume_id == resume.id
                and cached_job.resume_revision == resume.revision
                and cached_job.resume_version_id == target_version_id
            ):
                return (_to_response(cached_job), False)

            now = datetime.now(UTC)
            cache_record = RenderJob(
                user_id=user_id,
                resume_id=resume.id,
                resume_version_id=target_version_id,
                source_job_id=cached_job.id,
                resume_revision=resume.revision,
                status="completed",
                progress=100,
                input_hash=input_hash,
                template_id=str(design_dict["templateId"]),
                template_version=template_version,
                renderer_version=settings.renderer_version,
                font_build_version=settings.font_build_version,
                compiler="xelatex",
                idempotency_key=idempotency_key,
                cache_hit=True,
                attempts=0,
                max_attempts=settings.render_job_max_attempts,
                storage_key=cached_job.storage_key,
                pdf_sha256=cached_job.pdf_sha256,
                page_count=cached_job.page_count,
                size_bytes=cached_job.size_bytes,
                duration_ms=0,
                diagnostics=copy.deepcopy(cached_job.diagnostics),
                snapshot_content=content_dict,
                snapshot_design=design_dict,
                created_at=now,
                completed_at=now,
                updated_at=now,
            )
            db.add(cache_record)
            await db.commit()
            await db.refresh(cache_record)
            return (_to_response(cache_record), False)

    now = datetime.now(UTC)
    new_job = RenderJob(
        user_id=user_id,
        resume_id=resume.id,
        resume_version_id=target_version_id,
        resume_revision=resume.revision,
        status="queued",
        progress=0,
        input_hash=input_hash,
        template_id=str(design_dict["templateId"]),
        template_version=template_version,
        renderer_version=settings.renderer_version,
        font_build_version=settings.font_build_version,
        compiler="xelatex",
        idempotency_key=idempotency_key,
        cache_hit=False,
        attempts=0,
        max_attempts=settings.render_job_max_attempts,
        snapshot_content=content_dict,
        snapshot_design=design_dict,
        created_at=now,
        updated_at=now,
    )
    db.add(new_job)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        if idempotency_key:
            existing = await db.execute(
                select(RenderJob).where(
                    RenderJob.user_id == user_id,
                    RenderJob.idempotency_key == idempotency_key,
                )
            )
            found = existing.scalar_one_or_none()
            if found is not None:
                return (_to_response(found), False)
        raise

    await db.refresh(new_job)
    new_job = await _enqueue_or_fail(db, new_job, queue)
    return (_to_response(new_job), True)


async def get_render_job(
    db: AsyncSession, *, user_id: uuid.UUID, job_id: uuid.UUID
) -> RenderJobResponse:
    job = await _get_owned_job(db, user_id=user_id, job_id=job_id)
    return _to_response(job)


async def get_latest_render_for_resume(
    db: AsyncSession, *, user_id: uuid.UUID, resume_id: uuid.UUID
) -> LatestRenderResponse:
    resume = await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)

    latest_result = await db.execute(
        select(RenderJob)
        .where(RenderJob.user_id == user_id, RenderJob.resume_id == resume.id)
        .order_by(RenderJob.created_at.desc())
        .limit(1)
    )
    latest_job = latest_result.scalar_one_or_none()

    completed_result = await db.execute(
        select(RenderJob)
        .where(
            RenderJob.user_id == user_id,
            RenderJob.resume_id == resume.id,
            RenderJob.status == "completed",
            RenderJob.storage_key.is_not(None),
        )
        .order_by(RenderJob.completed_at.desc())
        .limit(1)
    )
    last_completed = completed_result.scalar_one_or_none()

    is_stale = last_completed is None or last_completed.resume_revision != resume.revision
    return LatestRenderResponse(
        latest_job=_to_response(latest_job) if latest_job else None,
        last_completed_job=_to_response(last_completed) if last_completed else None,
        current_revision=resume.revision,
        is_stale=is_stale,
    )


async def get_render_pdf_artifact(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    job_id: uuid.UUID,
    storage: ArtifactStorage,
) -> tuple[bytes, str, str]:
    """Return (pdf_bytes, safe_filename, sha256_etag) enforcing strict ownership."""
    job = await _get_owned_job(db, user_id=user_id, job_id=job_id)
    if job.status != "completed" or not job.storage_key:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "render_not_ready",
                "message": "PDF artifact is not ready for this render job.",
                "details": {"status": job.status},
            },
        )

    if not storage.exists(job.storage_key):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Rendered PDF artifact is missing. Please refresh the render.",
        )

    resume_res = await db.execute(
        select(Resume.title).where(Resume.id == job.resume_id, Resume.user_id == user_id)
    )
    title = resume_res.scalar_one_or_none() or "Resume"
    filename = sanitize_download_filename(title, ".pdf")
    pdf_bytes = storage.get_bytes(job.storage_key)
    etag = job.pdf_sha256 or hashlib.sha256(pdf_bytes).hexdigest()
    return (pdf_bytes, filename, etag)


async def cancel_render_job(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    job_id: uuid.UUID,
    queue: RenderQueueClient,
) -> RenderJobResponse:
    job = await _get_owned_job(db, user_id=user_id, job_id=job_id)
    if job.status != "queued":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "cannot_cancel",
                "message": f"Only queued render jobs can be cancelled (current: {job.status}).",
                "details": {"status": job.status},
            },
        )

    now = datetime.now(UTC)
    result = await db.execute(
        update(RenderJob)
        .where(
            and_(
                RenderJob.id == job_id,
                RenderJob.user_id == user_id,
                RenderJob.status == "queued",
            )
        )
        .values(status="cancelled", cancelled_at=now, updated_at=now)
        .returning(RenderJob.id)
    )
    updated_id = result.scalar_one_or_none()
    if updated_id is None:
        await db.rollback()
        latest = await _get_owned_job(db, user_id=user_id, job_id=job_id)
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "cannot_cancel",
                "message": (f"Job can no longer be cancelled (current: {latest.status})."),
                "details": {"status": latest.status},
            },
        )

    arq_job_id = job.arq_job_id
    await db.commit()
    if arq_job_id:
        await queue.abort_render_job(arq_job_id)

    refreshed = await _get_owned_job(db, user_id=user_id, job_id=job_id)
    return _to_response(refreshed)


async def retry_render_job(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    job_id: uuid.UUID,
    settings: Settings,
    queue: RenderQueueClient,
) -> RenderJobResponse:
    original = await _get_owned_job(db, user_id=user_id, job_id=job_id)
    if original.status != "failed":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "cannot_retry",
                "message": f"Only failed render jobs can be retried (current: {original.status}).",
                "details": {"status": original.status},
            },
        )

    if original.error_code in _NON_RETRYABLE_ERROR_CODES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "code": "non_retryable_error",
                "message": "This failure requires fixing the resume data before retrying.",
                "details": {"error_code": original.error_code},
            },
        )

    content_dict, design_dict, template_version = _validate_snapshot_for_render(
        original.snapshot_content, original.snapshot_design
    )
    now = datetime.now(UTC)
    retry_job = RenderJob(
        user_id=user_id,
        resume_id=original.resume_id,
        resume_version_id=original.resume_version_id,
        source_job_id=original.id,
        resume_revision=original.resume_revision,
        status="queued",
        progress=0,
        input_hash=original.input_hash,
        template_id=str(design_dict["templateId"]),
        template_version=template_version,
        renderer_version=settings.renderer_version,
        font_build_version=settings.font_build_version,
        compiler="xelatex",
        cache_hit=False,
        attempts=0,
        max_attempts=settings.render_job_max_attempts,
        snapshot_content=content_dict,
        snapshot_design=design_dict,
        created_at=now,
        updated_at=now,
    )
    db.add(retry_job)
    await db.commit()
    await db.refresh(retry_job)
    retry_job = await _enqueue_or_fail(db, retry_job, queue)
    return _to_response(retry_job)
