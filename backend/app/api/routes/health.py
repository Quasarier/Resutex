import json
from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, HTTPException, Response, status

from app.core.config import get_settings
from app.db.session import check_database_health
from app.schemas.health import HealthResponse

router = APIRouter(tags=["foundation"])


@router.get("/health", response_model=HealthResponse)
async def health_check(response: Response) -> HealthResponse:
    """Return service health and live PostgreSQL connectivity status."""
    settings = get_settings()
    db_ok, _error_type = await check_database_health()

    if not db_ok:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    return HealthResponse(
        status="ok" if db_ok else "degraded",
        service=settings.app_name,
        version=settings.app_version,
        environment=settings.app_env,
        database="connected" if db_ok else "disconnected",
        timestamp=datetime.now(UTC),
    )


@router.get("/schema/v1", response_model=dict[str, Any])
async def get_resume_schema_v1() -> dict[str, Any]:
    """Serve the canonical versioned JSON Resume Schema (Draft 2020-12)."""
    settings = get_settings()
    schema_path = settings.shared_dir / "schemas" / "resume.v1.schema.json"
    if not schema_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Canonical resume schema file is unavailable.",
        )

    raw = schema_path.read_text(encoding="utf-8")
    parsed: Any = json.loads(raw)
    if not isinstance(parsed, dict):
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Canonical resume schema is malformed.",
        )
    return parsed
