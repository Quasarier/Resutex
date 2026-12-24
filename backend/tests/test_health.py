import os
from unittest.mock import AsyncMock, patch

import pytest
from httpx import AsyncClient


async def test_health_ok_when_db_connected(client: AsyncClient) -> None:
    with patch(
        "app.api.routes.health.check_database_health",
        new=AsyncMock(return_value=(True, None)),
    ):
        response = await client.get("/api/health")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["database"] == "connected"
    assert body["service"] == "Resutex API"
    assert "timestamp" in body
    assert response.headers.get("X-Request-ID")


async def test_health_degraded_when_db_disconnected(client: AsyncClient) -> None:
    with patch(
        "app.api.routes.health.check_database_health",
        new=AsyncMock(return_value=(False, "ConnectionRefusedError")),
    ):
        response = await client.get("/api/health")

    assert response.status_code == 503
    body = response.json()
    assert body["status"] == "degraded"
    assert body["database"] == "disconnected"


async def test_schema_v1_endpoint_returns_canonical_schema(client: AsyncClient) -> None:
    response = await client.get("/api/schema/v1")

    assert response.status_code == 200
    body = response.json()
    assert body["$schema"] == "https://json-schema.org/draft/2020-12/schema"
    assert body["properties"]["schemaVersion"]["const"] == "1.0.0"


@pytest.mark.skipif(
    os.getenv("RUN_DB_TESTS") != "1",
    reason="Set RUN_DB_TESTS=1 with running PostgreSQL to execute live DB health test",
)
async def test_health_live_database(client: AsyncClient) -> None:
    response = await client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["database"] == "connected"
