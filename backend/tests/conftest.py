import os
from collections.abc import AsyncGenerator

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

from app.core.config import get_settings
from app.core.rate_limit import rate_limiter, reset_rate_limiter_redis_sync
from app.db.session import dispose_engine, get_engine
from app.main import app
from app.services.email import default_email_transport


@pytest.fixture
async def client() -> AsyncGenerator[AsyncClient, None]:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as async_client:
        yield async_client
    await dispose_engine()


@pytest.fixture
async def db_clean(monkeypatch: pytest.MonkeyPatch) -> AsyncGenerator[None, None]:
    if os.getenv("RUN_DB_TESTS") != "1":
        pytest.skip("Set RUN_DB_TESTS=1 with running PostgreSQL to execute live DB tests")

    monkeypatch.setenv("APP_ENV", "testing")
    monkeypatch.setenv("RATE_LIMIT_ENABLED", "false")
    get_settings.cache_clear()
    rate_limiter.reset()
    reset_rate_limiter_redis_sync()
    default_email_transport.outbox.clear()

    async with get_engine().begin() as conn:
        await conn.execute(text("TRUNCATE TABLE users RESTART IDENTITY CASCADE"))

    yield

    async with get_engine().begin() as conn:
        await conn.execute(text("TRUNCATE TABLE users RESTART IDENTITY CASCADE"))
    await dispose_engine()
    get_settings.cache_clear()
    rate_limiter.reset()
    reset_rate_limiter_redis_sync()
    default_email_transport.outbox.clear()
