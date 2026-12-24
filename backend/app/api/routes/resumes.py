import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.models.user import User
from app.db.session import get_db
from app.schemas.resume_api import (
    ResumeCreateRequest,
    ResumeDetailResponse,
    ResumeListResponse,
    ResumeSortOption,
    ResumeStatus,
    ResumeSummaryResponse,
    ResumeUpdateRequest,
)
from app.services.resume_service import (
    create_resume,
    delete_resume,
    duplicate_resume,
    get_resume_detail,
    list_resumes,
    update_resume_metadata,
)

router = APIRouter(prefix="/resumes", tags=["resumes"])


@router.get("", response_model=ResumeListResponse)
async def list_user_resumes(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    search: Annotated[str | None, Query(max_length=120)] = None,
    status_filter: Annotated[ResumeStatus | None, Query(alias="status")] = None,
    sort: ResumeSortOption = "updated_desc",
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> ResumeListResponse:
    return await list_resumes(
        db,
        user_id=current_user.id,
        search=search,
        status_filter=status_filter,
        sort=sort,
        limit=limit,
        offset=offset,
    )


@router.post("", response_model=ResumeDetailResponse, status_code=status.HTTP_201_CREATED)
async def create_user_resume(
    payload: ResumeCreateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ResumeDetailResponse:
    return await create_resume(db, user_id=current_user.id, payload=payload)


@router.get("/{resume_id}", response_model=ResumeDetailResponse)
async def get_user_resume(
    resume_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ResumeDetailResponse:
    return await get_resume_detail(db, user_id=current_user.id, resume_id=resume_id)


@router.patch("/{resume_id}", response_model=ResumeSummaryResponse)
async def update_user_resume(
    resume_id: uuid.UUID,
    payload: ResumeUpdateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ResumeSummaryResponse:
    return await update_resume_metadata(
        db,
        user_id=current_user.id,
        resume_id=resume_id,
        payload=payload,
    )


@router.post(
    "/{resume_id}/duplicate",
    response_model=ResumeDetailResponse,
    status_code=status.HTTP_201_CREATED,
)
async def duplicate_user_resume(
    resume_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ResumeDetailResponse:
    return await duplicate_resume(db, user_id=current_user.id, resume_id=resume_id)


@router.delete("/{resume_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user_resume(
    resume_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> Response:
    await delete_resume(db, user_id=current_user.id, resume_id=resume_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
