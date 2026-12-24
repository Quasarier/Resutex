import copy
import uuid
from datetime import UTC, datetime
from typing import cast

from fastapi import HTTPException, status
from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.resume import Resume, ResumeVersion
from app.schemas.resume import ResumeContent, ResumeDesign, create_empty_resume_document
from app.schemas.resume_api import (
    DashboardOverviewStats,
    ResumeCreateRequest,
    ResumeDetailResponse,
    ResumeListResponse,
    ResumeSortOption,
    ResumeStatus,
    ResumeSummaryResponse,
    ResumeUpdateRequest,
)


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
    doc = create_empty_resume_document(template_id=payload.template_id)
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
    version_count_result = await db.execute(
        select(func.count(ResumeVersion.id)).where(ResumeVersion.resume_id == resume.id)
    )
    version_count = int(version_count_result.scalar_one())

    return ResumeDetailResponse(
        **_to_summary(resume).model_dump(),
        content=ResumeContent.model_validate(resume.content),
        design=ResumeDesign.model_validate(resume.design),
        version_count=version_count,
    )


async def update_resume_metadata(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    resume_id: uuid.UUID,
    payload: ResumeUpdateRequest,
) -> ResumeSummaryResponse:
    resume = await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)
    if payload.title is not None:
        resume.title = payload.title
    if payload.status is not None:
        resume.status = payload.status
    resume.revision += 1
    resume.updated_at = datetime.now(UTC)

    await db.commit()
    await db.refresh(resume)
    return _to_summary(resume)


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
