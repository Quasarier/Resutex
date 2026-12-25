"""Authenticated, ownership-enforced PDF rendering API routes."""

from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Header, Request, Response, status
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.config import Settings, get_settings
from app.core.rate_limit import rate_limit
from app.db.models.user import User
from app.db.session import get_db
from app.schemas.render_api import (
    LatestRenderResponse,
    RenderJobCreateRequest,
    RenderJobResponse,
)
from app.services.render_queue import RenderQueueClient, get_render_queue_client
from app.services.render_service import (
    cancel_render_job,
    create_or_reuse_render_job,
    get_latest_render_for_resume,
    get_render_job,
    get_render_pdf_artifact,
    retry_render_job,
)
from app.services.storage import ArtifactStorage, get_artifact_storage

router = APIRouter(prefix="/renders", tags=["renders"])


def get_storage_dep(settings: Annotated[Settings, Depends(get_settings)]) -> ArtifactStorage:
    return get_artifact_storage(settings)


def get_queue_dep(settings: Annotated[Settings, Depends(get_settings)]) -> RenderQueueClient:
    return get_render_queue_client(settings)


@router.post(
    "",
    response_model=RenderJobResponse,
    dependencies=[Depends(rate_limit("renders_create", max_requests=20, window_seconds=60))],
)
async def create_render_job(
    payload: RenderJobCreateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
    storage: Annotated[ArtifactStorage, Depends(get_storage_dep)],
    queue: Annotated[RenderQueueClient, Depends(get_queue_dep)],
    idempotency_key: Annotated[str | None, Header(alias="Idempotency-Key")] = None,
) -> JSONResponse:
    job, created = await create_or_reuse_render_job(
        db,
        user_id=current_user.id,
        payload=payload,
        header_idempotency_key=idempotency_key,
        settings=settings,
        storage=storage,
        queue=queue,
    )
    return JSONResponse(
        status_code=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        content=job.model_dump(mode="json"),
    )


@router.get("/resume/{resume_id}/latest", response_model=LatestRenderResponse)
async def get_latest_resume_render(
    resume_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> LatestRenderResponse:
    return await get_latest_render_for_resume(db, user_id=current_user.id, resume_id=resume_id)


@router.get("/{job_id}", response_model=RenderJobResponse)
async def read_render_job(
    job_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> RenderJobResponse:
    return await get_render_job(db, user_id=current_user.id, job_id=job_id)


@router.get("/{job_id}/pdf")
async def stream_render_pdf(
    job_id: uuid.UUID,
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    storage: Annotated[ArtifactStorage, Depends(get_storage_dep)],
) -> Response:
    pdf_bytes, filename, etag = await get_render_pdf_artifact(
        db, user_id=current_user.id, job_id=job_id, storage=storage
    )
    quoted_etag = f'"{etag}"'
    if request.headers.get("if-none-match") == quoted_etag:
        return Response(status_code=status.HTTP_304_NOT_MODIFIED, headers={"ETag": quoted_etag})

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'inline; filename="{filename}"',
            "ETag": quoted_etag,
            "Cache-Control": "private, max-age=3600",
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.get("/{job_id}/download")
async def download_render_pdf(
    job_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    storage: Annotated[ArtifactStorage, Depends(get_storage_dep)],
) -> Response:
    pdf_bytes, filename, etag = await get_render_pdf_artifact(
        db, user_id=current_user.id, job_id=job_id, storage=storage
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "ETag": f'"{etag}"',
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.post("/{job_id}/cancel", response_model=RenderJobResponse)
async def cancel_job(
    job_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    queue: Annotated[RenderQueueClient, Depends(get_queue_dep)],
) -> RenderJobResponse:
    return await cancel_render_job(db, user_id=current_user.id, job_id=job_id, queue=queue)


@router.post(
    "/{job_id}/retry",
    response_model=RenderJobResponse,
    status_code=status.HTTP_201_CREATED,
)
async def retry_job(
    job_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
    queue: Annotated[RenderQueueClient, Depends(get_queue_dep)],
) -> RenderJobResponse:
    return await retry_render_job(
        db, user_id=current_user.id, job_id=job_id, settings=settings, queue=queue
    )
