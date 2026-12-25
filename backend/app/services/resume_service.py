import copy
import json
import uuid
from datetime import UTC, datetime
from typing import Any, NoReturn, cast

from fastapi import HTTPException, status
from pydantic import ValidationError
from sqlalchemy import case, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.db.models.resume import Resume, ResumeVersion
from app.schemas.resume import ResumeContent, ResumeDesign, create_empty_resume_document
from app.schemas.resume_api import (
    DashboardOverviewStats,
    ResumeCreateRequest,
    ResumeDetailResponse,
    ResumeExportEnvelope,
    ResumeExportMetadata,
    ResumeImportRequest,
    ResumeListResponse,
    ResumeSortOption,
    ResumeStatus,
    ResumeSummaryResponse,
    ResumeUpdateRequest,
    ResumeVersionCreateRequest,
    ResumeVersionDetailResponse,
    ResumeVersionListResponse,
    ResumeVersionSummaryResponse,
)
from app.services.template_registry import get_template_default_design, get_template_registry


def _to_summary(resume: Resume) -> ResumeSummaryResponse:
    design_dict = resume.design or {}
    return ResumeSummaryResponse(
        id=resume.id,
        title=resume.title,
        status=cast(ResumeStatus, resume.status),
        schema_version=resume.schema_version,
        template_id=str(design_dict.get("templateId", "classic")),
        page_size=str(design_dict.get("pageSize", "A4")),
        revision=resume.revision,
        created_at=resume.created_at,
        updated_at=resume.updated_at,
    )


def _to_version_summary(version: ResumeVersion) -> ResumeVersionSummaryResponse:
    return ResumeVersionSummaryResponse(
        id=version.id,
        resume_id=version.resume_id,
        version_number=version.version_number,
        label=version.label,
        created_at=version.created_at,
    )


def _raise_revision_conflict(resume: Resume, expected_revision: int) -> NoReturn:
    raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail={
            "code": "revision_conflict",
            "message": (
                "This resume was modified in another session. "
                "Reload the latest version or choose to keep your edits."
            ),
            "details": {
                "current_revision": resume.revision,
                "expected_revision": expected_revision,
                "updated_at": resume.updated_at.isoformat(),
            },
        },
    )


async def _get_owned_resume(
    db: AsyncSession, *, user_id: uuid.UUID, resume_id: uuid.UUID
) -> Resume:
    result = await db.execute(
        select(Resume).where(Resume.id == resume_id, Resume.user_id == user_id)
    )
    resume = result.scalar_one_or_none()
    if resume is None:
        # Return 404 for both missing and cross-user records to prevent existence leaks.
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume not found.",
        )
    return resume


async def _count_versions(db: AsyncSession, resume_id: uuid.UUID) -> int:
    result = await db.execute(
        select(func.count(ResumeVersion.id)).where(ResumeVersion.resume_id == resume_id)
    )
    return int(result.scalar_one())


async def _next_version_number(db: AsyncSession, resume_id: uuid.UUID) -> int:
    result = await db.execute(
        select(func.coalesce(func.max(ResumeVersion.version_number), 0)).where(
            ResumeVersion.resume_id == resume_id
        )
    )
    return int(result.scalar_one()) + 1


async def _to_detail(db: AsyncSession, resume: Resume) -> ResumeDetailResponse:
    version_count = await _count_versions(db, resume.id)
    return ResumeDetailResponse(
        **_to_summary(resume).model_dump(),
        content=ResumeContent.model_validate(resume.content),
        design=ResumeDesign.model_validate(resume.design),
        version_count=version_count,
    )


async def list_resumes(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    search: str | None = None,
    status_filter: ResumeStatus | None = None,
    sort: ResumeSortOption = "updated_desc",
    limit: int = 50,
    offset: int = 0,
) -> ResumeListResponse:
    # Real aggregate stats computed across all resumes belonging to the authenticated user.
    stats_stmt = select(
        func.count(Resume.id).label("total"),
        func.coalesce(func.sum(case((Resume.status == "draft", 1), else_=0)), 0).label("draft"),
        func.coalesce(func.sum(case((Resume.status == "active", 1), else_=0)), 0).label("active"),
        func.coalesce(func.sum(case((Resume.status == "archived", 1), else_=0)), 0).label(
            "archived"
        ),
        func.max(Resume.updated_at).label("last_modified"),
    ).where(Resume.user_id == user_id)
    stats_row = (await db.execute(stats_stmt)).one()

    stats = DashboardOverviewStats(
        total_resumes=int(stats_row.total),
        draft_count=int(stats_row.draft),
        active_count=int(stats_row.active),
        archived_count=int(stats_row.archived),
        last_modified_at=stats_row.last_modified,
    )

    query = select(Resume).where(Resume.user_id == user_id)
    count_query = select(func.count(Resume.id)).where(Resume.user_id == user_id)

    if status_filter is not None:
        query = query.where(Resume.status == status_filter)
        count_query = count_query.where(Resume.status == status_filter)

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.where(Resume.title.ilike(pattern))
        count_query = count_query.where(Resume.title.ilike(pattern))

    if sort == "updated_asc":
        query = query.order_by(Resume.updated_at.asc())
    elif sort == "created_desc":
        query = query.order_by(Resume.created_at.desc())
    elif sort == "title_asc":
        query = query.order_by(Resume.title.asc(), Resume.updated_at.desc())
    else:
        query = query.order_by(Resume.updated_at.desc())

    total_filtered = int((await db.execute(count_query)).scalar_one())
    items_result = await db.execute(query.limit(limit).offset(offset))
    items = [_to_summary(row) for row in items_result.scalars().all()]

    return ResumeListResponse(items=items, total=total_filtered, stats=stats)


async def create_resume(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    payload: ResumeCreateRequest,
) -> ResumeDetailResponse:
    default_design = get_template_default_design(payload.template_id)
    doc = create_empty_resume_document(template_id=payload.template_id, design=default_design)
    content_dict = doc.content.model_dump(mode="json")
    design_dict = doc.design.model_dump(mode="json")

    resume = Resume(
        user_id=user_id,
        title=payload.title,
        status=payload.status,
        schema_version=doc.schemaVersion,
        content=content_dict,
        design=design_dict,
        revision=1,
    )
    db.add(resume)
    await db.flush()

    initial_version = ResumeVersion(
        resume_id=resume.id,
        version_number=1,
        label="Initial version",
        content=copy.deepcopy(content_dict),
        design=copy.deepcopy(design_dict),
    )
    db.add(initial_version)
    await db.commit()
    await db.refresh(resume)

    return ResumeDetailResponse(
        **_to_summary(resume).model_dump(),
        content=ResumeContent.model_validate(resume.content),
        design=ResumeDesign.model_validate(resume.design),
        version_count=1,
    )


async def get_resume_detail(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    resume_id: uuid.UUID,
) -> ResumeDetailResponse:
    resume = await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)
    return await _to_detail(db, resume)


async def update_resume(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    resume_id: uuid.UUID,
    payload: ResumeUpdateRequest,
) -> ResumeDetailResponse:
    resume = await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)

    if payload.expected_revision is not None and resume.revision != payload.expected_revision:
        _raise_revision_conflict(resume, payload.expected_revision)

    now = datetime.now(UTC)
    values: dict[str, Any] = {
        "revision": Resume.revision + 1,
        "updated_at": now,
    }
    if payload.title is not None:
        values["title"] = payload.title
    if payload.status is not None:
        values["status"] = payload.status
    if payload.content is not None:
        values["content"] = payload.content.model_dump(mode="json")
    if payload.design is not None:
        values["design"] = payload.design.model_dump(mode="json")

    stmt = update(Resume).where(Resume.id == resume_id, Resume.user_id == user_id)
    if payload.expected_revision is not None:
        stmt = stmt.where(Resume.revision == payload.expected_revision)

    result = await db.execute(stmt.values(**values).returning(Resume.id))
    updated_id = result.scalar_one_or_none()
    if updated_id is None:
        await db.rollback()
        latest = await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)
        _raise_revision_conflict(latest, payload.expected_revision or resume.revision)

    await db.commit()
    db.expire_all()
    refreshed = await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)
    return await _to_detail(db, refreshed)


async def duplicate_resume(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    resume_id: uuid.UUID,
) -> ResumeDetailResponse:
    original = await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)
    suffix = " (Copy)"
    base_title = original.title[: 160 - len(suffix)]
    copied_content = copy.deepcopy(original.content)
    copied_design = copy.deepcopy(original.design)

    duplicate = Resume(
        user_id=user_id,
        title=f"{base_title}{suffix}",
        status="draft",
        schema_version=original.schema_version,
        content=copied_content,
        design=copied_design,
        revision=1,
    )
    db.add(duplicate)
    await db.flush()

    snapshot = ResumeVersion(
        resume_id=duplicate.id,
        version_number=1,
        label="Duplicated snapshot",
        content=copy.deepcopy(copied_content),
        design=copy.deepcopy(copied_design),
    )
    db.add(snapshot)
    await db.commit()
    await db.refresh(duplicate)

    return ResumeDetailResponse(
        **_to_summary(duplicate).model_dump(),
        content=ResumeContent.model_validate(duplicate.content),
        design=ResumeDesign.model_validate(duplicate.design),
        version_count=1,
    )


async def delete_resume(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    resume_id: uuid.UUID,
) -> None:
    resume = await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)
    await db.delete(resume)
    await db.commit()


async def list_resume_versions(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    resume_id: uuid.UUID,
) -> ResumeVersionListResponse:
    await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)
    result = await db.execute(
        select(ResumeVersion)
        .where(ResumeVersion.resume_id == resume_id)
        .order_by(ResumeVersion.version_number.desc())
    )
    versions = list(result.scalars().all())
    return ResumeVersionListResponse(
        items=[_to_version_summary(v) for v in versions],
        total=len(versions),
    )


async def create_resume_version(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    resume_id: uuid.UUID,
    payload: ResumeVersionCreateRequest,
) -> ResumeVersionSummaryResponse:
    resume = await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)
    version_number = await _next_version_number(db, resume.id)
    version = ResumeVersion(
        resume_id=resume.id,
        version_number=version_number,
        label=payload.label or f"Version {version_number}",
        content=copy.deepcopy(resume.content),
        design=copy.deepcopy(resume.design),
    )
    db.add(version)
    await db.commit()
    await db.refresh(version)
    return _to_version_summary(version)


async def get_resume_version(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    resume_id: uuid.UUID,
    version_id: uuid.UUID,
) -> ResumeVersionDetailResponse:
    await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)
    result = await db.execute(
        select(ResumeVersion).where(
            ResumeVersion.id == version_id,
            ResumeVersion.resume_id == resume_id,
        )
    )
    version = result.scalar_one_or_none()
    if version is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume version not found.",
        )
    return ResumeVersionDetailResponse(
        **_to_version_summary(version).model_dump(),
        content=ResumeContent.model_validate(version.content),
        design=ResumeDesign.model_validate(version.design),
    )


async def restore_resume_version(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    resume_id: uuid.UUID,
    version_id: uuid.UUID,
    expected_revision: int | None = None,
) -> ResumeDetailResponse:
    resume = await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)
    if expected_revision is not None and resume.revision != expected_revision:
        _raise_revision_conflict(resume, expected_revision)

    result = await db.execute(
        select(ResumeVersion).where(
            ResumeVersion.id == version_id,
            ResumeVersion.resume_id == resume_id,
        )
    )
    target = result.scalar_one_or_none()
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume version not found.",
        )

    backup_number = await _next_version_number(db, resume.id)
    safety_backup = ResumeVersion(
        resume_id=resume.id,
        version_number=backup_number,
        label=f"Auto-backup before restoring v{target.version_number}",
        content=copy.deepcopy(resume.content),
        design=copy.deepcopy(resume.design),
    )
    db.add(safety_backup)

    now = datetime.now(UTC)
    restored_content = copy.deepcopy(target.content)
    restored_design = copy.deepcopy(target.design)

    stmt = update(Resume).where(Resume.id == resume_id, Resume.user_id == user_id)
    if expected_revision is not None:
        stmt = stmt.where(Resume.revision == expected_revision)

    update_result = await db.execute(
        stmt.values(
            content=restored_content,
            design=restored_design,
            revision=Resume.revision + 1,
            updated_at=now,
        ).returning(Resume.id)
    )
    if update_result.scalar_one_or_none() is None:
        await db.rollback()
        latest = await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)
        _raise_revision_conflict(latest, expected_revision or resume.revision)

    await db.commit()
    db.expire_all()
    refreshed = await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)
    return await _to_detail(db, refreshed)


def _parse_and_validate_import_document(
    payload: ResumeImportRequest,
) -> tuple[dict[str, Any], dict[str, Any], str | None]:
    """Validate imported JSON envelope or canonical resume.v1 document."""
    settings = get_settings()
    raw_bytes = json.dumps(payload.document, ensure_ascii=False).encode("utf-8")
    if len(raw_bytes) > settings.resume_import_max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail={
                "code": "import_too_large",
                "message": (
                    f"Imported JSON exceeds maximum allowed size "
                    f"({settings.resume_import_max_bytes} bytes)."
                ),
            },
        )

    doc = payload.document
    export_format = doc.get("exportFormat")
    if export_format is not None and export_format != "resutex.resume.export.v1":
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "code": "incompatible_export_format",
                "message": f"Unsupported export format: {export_format!r}.",
            },
        )

    schema_version = doc.get("schemaVersion")
    if schema_version != "1.0.0":
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "code": "incompatible_schema_version",
                "message": (f"Incompatible schema version {schema_version!r}. Expected '1.0.0'."),
            },
        )

    if "content" not in doc or "design" not in doc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "code": "invalid_import_structure",
                "message": "Imported document must contain 'content' and 'design' objects.",
            },
        )

    try:
        validated_content = ResumeContent.model_validate(doc["content"])
        validated_design = ResumeDesign.model_validate(doc["design"])
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "code": "invalid_resume_schema",
                "message": "Imported resume failed canonical schema validation.",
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

    inferred_title: str | None = payload.title
    if not inferred_title:
        meta = doc.get("metadata")
        if isinstance(meta, dict) and isinstance(meta.get("title"), str):
            candidate = meta["title"].strip()
            if candidate:
                inferred_title = candidate[:160]
    if not inferred_title and validated_content.personalInfo.fullName.strip():
        inferred_title = f"{validated_content.personalInfo.fullName.strip()} Resume"[:160]

    return (
        validated_content.model_dump(mode="json"),
        validated_design.model_dump(mode="json"),
        inferred_title,
    )


async def export_resume_json(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    resume_id: uuid.UUID,
) -> tuple[ResumeExportEnvelope, str]:
    resume = await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)
    envelope = ResumeExportEnvelope(
        exportedAt=datetime.now(UTC),
        schemaVersion="1.0.0",
        metadata=ResumeExportMetadata(
            resume_id=resume.id,
            title=resume.title,
            status=cast(ResumeStatus, resume.status),
            revision=resume.revision,
        ),
        content=ResumeContent.model_validate(resume.content),
        design=ResumeDesign.model_validate(resume.design),
    )
    return (envelope, resume.title)


async def import_resume_as_new(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    payload: ResumeImportRequest,
) -> ResumeDetailResponse:
    content_dict, design_dict, inferred_title = _parse_and_validate_import_document(payload)
    title = inferred_title or "Imported Resume"

    resume = Resume(
        user_id=user_id,
        title=title,
        status="draft",
        schema_version="1.0.0",
        content=content_dict,
        design=design_dict,
        revision=1,
    )
    db.add(resume)
    await db.flush()

    snapshot = ResumeVersion(
        resume_id=resume.id,
        version_number=1,
        label="Imported from JSON",
        content=copy.deepcopy(content_dict),
        design=copy.deepcopy(design_dict),
    )
    db.add(snapshot)
    await db.commit()
    await db.refresh(resume)

    return ResumeDetailResponse(
        **_to_summary(resume).model_dump(),
        content=ResumeContent.model_validate(resume.content),
        design=ResumeDesign.model_validate(resume.design),
        version_count=1,
    )


async def import_resume_replace(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    resume_id: uuid.UUID,
    payload: ResumeImportRequest,
) -> ResumeDetailResponse:
    resume = await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)
    if payload.expected_revision is not None and resume.revision != payload.expected_revision:
        _raise_revision_conflict(resume, payload.expected_revision)

    content_dict, design_dict, inferred_title = _parse_and_validate_import_document(payload)

    backup_number = await _next_version_number(db, resume.id)
    safety_backup = ResumeVersion(
        resume_id=resume.id,
        version_number=backup_number,
        label=f"Auto-backup before JSON import (rev {resume.revision})",
        content=copy.deepcopy(resume.content),
        design=copy.deepcopy(resume.design),
    )
    db.add(safety_backup)

    now = datetime.now(UTC)
    values: dict[str, Any] = {
        "content": content_dict,
        "design": design_dict,
        "revision": Resume.revision + 1,
        "updated_at": now,
    }
    if inferred_title and payload.title:
        values["title"] = payload.title

    stmt = update(Resume).where(Resume.id == resume_id, Resume.user_id == user_id)
    if payload.expected_revision is not None:
        stmt = stmt.where(Resume.revision == payload.expected_revision)

    update_result = await db.execute(stmt.values(**values).returning(Resume.id))
    if update_result.scalar_one_or_none() is None:
        await db.rollback()
        latest = await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)
        _raise_revision_conflict(latest, payload.expected_revision or resume.revision)

    await db.commit()
    db.expire_all()
    refreshed = await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)
    return await _to_detail(db, refreshed)
