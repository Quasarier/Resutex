"""Authenticated, ownership-enforced AI Resume Assistant API routes."""

from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.config import Settings, get_settings
from app.db.models.user import User
from app.db.session import get_db
from app.schemas.ai_api import (
    AiStatusResponse,
    AiTailorRequest,
    AiTailorResponse,
    AiWritingRequest,
    AiWritingResponse,
)
from app.services.ai import AiProvider, get_ai_provider
from app.services.ai_service import get_ai_status, run_jd_tailor, run_writing_assist

router = APIRouter(tags=["ai"])


def get_ai_provider_dep(settings: Annotated[Settings, Depends(get_settings)]) -> AiProvider | None:
    """FastAPI dependency returning the configured server-side LLM provider (or None)."""
    return get_ai_provider(settings)


@router.get("/ai/status", response_model=AiStatusResponse)
async def read_ai_status(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
    provider: Annotated[AiProvider | None, Depends(get_ai_provider_dep)],
) -> AiStatusResponse:
    return await get_ai_status(db, user_id=current_user.id, settings=settings, provider=provider)


@router.post("/resumes/{resume_id}/ai/writing", response_model=AiWritingResponse)
async def generate_writing_suggestions(
    resume_id: uuid.UUID,
    payload: AiWritingRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
    provider: Annotated[AiProvider | None, Depends(get_ai_provider_dep)],
) -> AiWritingResponse:
    return await run_writing_assist(
        db,
        user_id=current_user.id,
        resume_id=resume_id,
        payload=payload,
        settings=settings,
        provider=provider,
    )


@router.post("/resumes/{resume_id}/ai/tailor", response_model=AiTailorResponse)
async def generate_tailoring_suggestions(
    resume_id: uuid.UUID,
    payload: AiTailorRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
    provider: Annotated[AiProvider | None, Depends(get_ai_provider_dep)],
) -> AiTailorResponse:
    return await run_jd_tailor(
        db,
        user_id=current_user.id,
        resume_id=resume_id,
        payload=payload,
        settings=settings,
        provider=provider,
    )
