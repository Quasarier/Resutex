from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Health check response model reflecting live database connectivity."""

    status: Literal["ok", "degraded"]
    service: str
    version: str
    environment: str
    database: Literal["connected", "disconnected"]
    timestamp: datetime


class ReadinessResponse(BaseModel):
    """Deep readiness check covering DB, Redis, and artifact storage."""

    status: Literal["ready", "degraded"]
    service: str
    version: str
    database: Literal["connected", "disconnected"]
    redis: Literal["connected", "disconnected"]
    storage: Literal["ok", "unavailable"]
    timestamp: datetime
