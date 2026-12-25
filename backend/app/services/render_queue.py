"""Redis + ARQ render queue client abstraction."""

from __future__ import annotations

import logging
import uuid
from typing import Any, Protocol

from arq import create_pool
from arq.connections import ArqRedis, RedisSettings
from arq.jobs import Job

from app.core.config import Settings, get_settings

logger = logging.getLogger(__name__)

RENDER_JOB_FUNCTION = "render_resume_job"


class RenderQueueClient(Protocol):
    """Queue client interface decoupled from routes for clean testing."""

    async def enqueue_render_job(self, job_id: uuid.UUID) -> str: ...

    async def abort_render_job(self, arq_job_id: str) -> bool: ...

    async def ping(self) -> bool: ...

    async def close(self) -> None: ...


class ArqRenderQueueClient:
    """Lazy-initialized Redis/ARQ enqueue & abort client."""

    def __init__(self, redis_url: str) -> None:
        self._redis_url = redis_url
        self._pool: ArqRedis | None = None

    async def _get_pool(self) -> ArqRedis:
        if self._pool is None:
            redis_settings = RedisSettings.from_dsn(self._redis_url)
            self._pool = await create_pool(redis_settings)
        return self._pool

    async def enqueue_render_job(self, job_id: uuid.UUID) -> str:
        pool = await self._get_pool()
        arq_job = await pool.enqueue_job(
            RENDER_JOB_FUNCTION,
            str(job_id),
            _job_id=f"render:{job_id}",
        )
        if arq_job is None:
            return f"render:{job_id}"
        return str(arq_job.job_id)

    async def abort_render_job(self, arq_job_id: str) -> bool:
        try:
            pool = await self._get_pool()
            job = Job(arq_job_id, pool)
            result: Any = await job.abort(timeout=1.0)
            return bool(result)
        except Exception as exc:
            logger.warning("Failed to abort ARQ job %s: %s", arq_job_id, type(exc).__name__)
            return False

    async def ping(self) -> bool:
        try:
            pool = await self._get_pool()
            return bool(await pool.ping())
        except Exception:
            return False

    async def close(self) -> None:
        if self._pool is not None:
            await self._pool.aclose()
            self._pool = None


_queue_client: ArqRenderQueueClient | None = None


def get_render_queue_client(settings: Settings | None = None) -> RenderQueueClient:
    global _queue_client
    if _queue_client is None:
        cfg = settings or get_settings()
        _queue_client = ArqRenderQueueClient(cfg.redis_url)
    return _queue_client


async def close_render_queue_client() -> None:
    global _queue_client
    if _queue_client is not None:
        await _queue_client.close()
        _queue_client = None
