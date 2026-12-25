"""Authenticated, ownership-enforced ATS analysis API routes."""

from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.api.routes.renders import get_storage_dep
from app.core.rate_limit import rate_limit
from app.db.models.user import User
from app.db.session import get_db
from app.schemas.ats_api import (
    AtsAnalysisResponse,
    AtsAnalyzeRequest,
    AtsHistoryResponse,
    LatestAtsAnalysisResponse,
)
from app.services.ats_service import (
    get_ats_analysis,
    get_latest_ats_analysis,
    list_ats_history,
    run_ats_analysis,
)
from app.services.storage import ArtifactStorage

router = APIRouter(prefix="/resumes", tags=["ats"])


@router.post(
    "/{resume_id}/ats/analyze",
    response_model=AtsAnalysisResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("ats_analyze", max_requests=30, window_seconds=60))],
)
async def analyze_resume(
    resume_id: uuid.UUID,
    payload: AtsAnalyzeRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    storage: Annotated[ArtifactStorage, Depends(get_storage_dep)],
) -> AtsAnalysisResponse:
    return await run_ats_analysis(
        db,
        user_id=current_user.id,
        resume_id=resume_id,
        payload=payload,
        storage=storage,
    )


@router.get("/{resume_id}/ats/latest", response_model=LatestAtsAnalysisResponse)
async def read_latest_analysis(
    resume_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> LatestAtsAnalysisResponse:
    return await get_latest_ats_analysis(db, user_id=current_user.id, resume_id=resume_id)


@router.get("/{resume_id}/ats/history", response_model=AtsHistoryResponse)
async def read_analysis_history(
    resume_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
) -> AtsHistoryResponse:
    return await list_ats_history(db, user_id=current_user.id, resume_id=resume_id, limit=limit)


@router.get("/{resume_id}/ats/{analysis_id}", response_model=AtsAnalysisResponse)
async def read_analysis_detail(
    resume_id: uuid.UUID,
    analysis_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> AtsAnalysisResponse:
    return await get_ats_analysis(
        db, user_id=current_user.id, resume_id=resume_id, analysis_id=analysis_id
    )
