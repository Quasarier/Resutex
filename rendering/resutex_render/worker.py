"""Isolated Redis + ARQ rendering worker consuming durable PostgreSQL render_jobs.

Zero FastAPI or backend imports: invokes Phase 5 RenderingEngine directly.
"""

from __future__ import annotations

import asyncio
import contextlib
import json
import logging
import os
import tempfile
import uuid
from pathlib import Path
from typing import Any, ClassVar
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

import asyncpg
from arq import Retry
from arq.connections import RedisSettings

from resutex_render.engine import RenderingEngine
from resutex_render.schemas import (
    CompilerName,
    RenderError,
    RenderErrorCode,
    RenderMetadata,
    RenderRequest,
)

logger = logging.getLogger("resutex.worker")

_RETRYABLE_ERROR_CODES = frozenset(
    {
        RenderErrorCode.TIMEOUT,
        RenderErrorCode.OUTPUT_MISSING,
        RenderErrorCode.INTERNAL_ERROR,
    }
)


def normalize_asyncpg_dsn(dsn: str) -> str:
    """Convert SQLAlchemy/Render postgres URLs and ssl query param for raw asyncpg."""
    text = dsn.strip()
    if text.startswith("postgresql+asyncpg://"):
        text = "postgresql://" + text[len("postgresql+asyncpg://") :]
    elif text.startswith("postgres://"):
        text = "postgresql://" + text[len("postgres://") :]

    parts = urlsplit(text)
    if not parts.query:
        return text
    params = parse_qsl(parts.query, keep_blank_values=True)
    keys = {k for k, _ in params}
    if "ssl" in keys and "sslmode" not in keys:
        renamed = [("sslmode" if k == "ssl" else k, v) for k, v in params]
        return urlunsplit(parts._replace(query=urlencode(renamed)))
    return text


def _parse_json_object(value: Any) -> dict[str, Any]:
    if isinstance(value, dict):
        return value
    if isinstance(value, str):
        parsed = json.loads(value)
        if isinstance(parsed, dict):
            return parsed
    raise ValueError("Expected JSON object column from render_jobs.")


def write_artifact_atomically(storage_dir: Path, storage_key: str, data: bytes) -> None:
    """Write validated PDF bytes atomically into the shared artifact directory."""
    if (
        not storage_key
        or storage_key.startswith("/")
        or "\\" in storage_key
        or ".." in storage_key.split("/")
    ):
        raise ValueError(f"Unsafe artifact storage key: {storage_key!r}")

    base = storage_dir.resolve()
    target = (base / storage_key).resolve()
    if not target.is_relative_to(base):
        raise ValueError("Artifact target escaped storage root.")

    target.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix=".tmp_", dir=str(target.parent))
    try:
        with os.fdopen(fd, "wb") as handle:
            handle.write(data)
        os.chmod(tmp_name, 0o644)
        os.replace(tmp_name, target)
    except Exception:
        if os.path.exists(tmp_name):
            os.unlink(tmp_name)
        raise


def write_artifact_to_s3(
    storage_key: str,
    data: bytes,
    *,
    bucket: str,
    endpoint_url: str | None = None,
    region: str = "auto",
    access_key_id: str | None = None,
    secret_access_key: str | None = None,
    key_prefix: str = "",
    client: Any | None = None,
) -> None:
    """Upload validated PDF bytes privately to S3-compatible object storage (S3 / R2)."""
    if (
        not storage_key
        or storage_key.startswith("/")
        or "\\" in storage_key
        or ".." in storage_key.split("/")
    ):
        raise ValueError(f"Unsafe artifact storage key: {storage_key!r}")
    clean_prefix = key_prefix.strip().strip("/")
    obj_key = f"{clean_prefix}/{storage_key}" if clean_prefix else storage_key

    s3 = client
    if s3 is None:
        import boto3
        from botocore.config import Config

        config_kwargs: dict[str, Any] = {
            "signature_version": "s3v4",
            "request_checksum_calculation": "when_required",
            "response_checksum_validation": "when_required",
        }
        if endpoint_url:
            config_kwargs["s3"] = {"addressing_style": "path"}
        kwargs: dict[str, Any] = {
            "region_name": region or "auto",
            "config": Config(**config_kwargs),
        }
        if endpoint_url:
            kwargs["endpoint_url"] = endpoint_url
        if access_key_id and secret_access_key:
            kwargs["aws_access_key_id"] = access_key_id
            kwargs["aws_secret_access_key"] = secret_access_key
        s3 = boto3.client("s3", **kwargs)

    s3.put_object(
        Bucket=bucket,
        Key=obj_key,
        Body=data,
        ContentType="application/pdf",
    )


def persist_artifact(
    storage_dir: Path,
    storage_key: str,
    data: bytes,
    *,
    s3_client: Any | None = None,
) -> None:
    """Persist validated PDF artifact via configured backend ('local' or 's3')."""
    backend = os.environ.get("ARTIFACT_STORAGE_BACKEND", "local").strip().lower()
    if backend == "s3":
        bucket = os.environ.get("S3_BUCKET", "").strip()
        if not bucket:
            raise ValueError("ARTIFACT_STORAGE_BACKEND=s3 requires S3_BUCKET to be set.")
        write_artifact_to_s3(
            storage_key,
            data,
            bucket=bucket,
            endpoint_url=os.environ.get("S3_ENDPOINT_URL", "").strip() or None,
            region=os.environ.get("S3_REGION", "auto").strip() or "auto",
            access_key_id=os.environ.get("S3_ACCESS_KEY_ID", "").strip() or None,
            secret_access_key=os.environ.get("S3_SECRET_ACCESS_KEY", "").strip() or None,
            key_prefix=os.environ.get("S3_KEY_PREFIX", "").strip(),
            client=s3_client,
        )
        return
    write_artifact_atomically(storage_dir, storage_key, data)


def _get_timeout_seconds() -> float:
    raw = os.environ.get("RENDER_JOB_TIMEOUT_SECONDS", "20")
    try:
        return max(5.0, min(120.0, float(raw)))
    except ValueError:
        return 20.0


def _get_max_jobs() -> int:
    raw = os.environ.get("WORKER_MAX_JOBS", "2")
    try:
        return max(1, min(4, int(raw)))
    except ValueError:
        return 2


def _get_health_port() -> int | None:
    raw = os.environ.get("WORKER_HEALTH_PORT", "").strip()
    if not raw or raw == "0":
        return None
    try:
        port = int(raw)
    except ValueError:
        return None
    if 1 <= port <= 65535:
        return port
    return None


async def _handle_health_connection(
    reader: asyncio.StreamReader, writer: asyncio.StreamWriter
) -> None:
    """Minimal read-only HTTP /healthz probe for free-tier PaaS web-service workers."""
    try:
        raw_req = await asyncio.wait_for(reader.read(4096), timeout=2.0)
        first_line = raw_req.split(b"\r\n", 1)[0].decode("ascii", errors="ignore")
        parts = first_line.split(" ")
        method = parts[0] if len(parts) >= 1 else ""
        path = parts[1].split("?", 1)[0] if len(parts) >= 2 else ""

        if method in {"GET", "HEAD"} and path in {"/healthz", "/"}:
            status_line = "HTTP/1.1 200 OK"
            body = b'{"status":"ok"}'
        else:
            status_line = "HTTP/1.1 404 Not Found"
            body = b'{"status":"not_found"}'

        response_body = b"" if method == "HEAD" else body
        headers = (
            f"{status_line}\r\n"
            "Content-Type: application/json\r\n"
            f"Content-Length: {len(body)}\r\n"
            "Connection: close\r\n"
            "\r\n"
        ).encode("ascii")
        writer.write(headers + response_body)
        await writer.drain()
    except (TimeoutError, OSError):
        pass
    finally:
        writer.close()
        with contextlib.suppress(OSError):
            await writer.wait_closed()


async def start_health_server(port: int, host: str = "0.0.0.0") -> asyncio.Server:
    """Start optional lightweight HTTP health probe listener."""
    return await asyncio.start_server(_handle_health_connection, host=host, port=port)


def _get_storage_dir() -> Path:
    return Path(os.environ.get("ARTIFACT_STORAGE_DIR", "/var/lib/resutex/artifacts"))


def _get_redis_settings() -> RedisSettings:
    dsn = os.environ.get("REDIS_URL", "redis://redis:6379/0")
    return RedisSettings.from_dsn(dsn)


async def _mark_failed(
    pool: Any,
    job_id: uuid.UUID,
    *,
    error_code: str,
    error_message: str,
    diagnostics: dict[str, Any] | None = None,
    duration_ms: int | None = None,
) -> None:
    diag_json = json.dumps(diagnostics) if diagnostics is not None else None
    async with pool.acquire() as conn:
        await conn.execute(
            """
            UPDATE render_jobs
            SET status = 'failed',
                progress = 100,
                error_code = $2,
                error_message = $3,
                diagnostics = $4::jsonb,
                duration_ms = COALESCE($5, duration_ms),
                completed_at = NOW(),
                updated_at = NOW()
            WHERE id = $1 AND status IN ('queued', 'processing')
            """,
            job_id,
            error_code[:64],
            error_message[:500],
            diag_json,
            duration_ms,
        )


async def render_resume_job(ctx: dict[str, Any], job_id_str: str) -> dict[str, Any]:
    """Execute one durable render job inside the isolated worker process."""
    pool = ctx["db_pool"]
    engine: RenderingEngine = ctx["engine"]
    storage_dir: Path = ctx.get("storage_dir", _get_storage_dir())
    timeout_seconds: float = float(ctx.get("timeout_seconds", _get_timeout_seconds()))
    job_id = uuid.UUID(job_id_str)

    # 1. Atomically claim queued/processing job and increment attempt counter.
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            """
            UPDATE render_jobs
            SET status = 'processing',
                progress = 15,
                attempts = attempts + 1,
                started_at = COALESCE(started_at, NOW()),
                error_code = NULL,
                error_message = NULL,
                updated_at = NOW()
            WHERE id = $1 AND status IN ('queued', 'processing')
            RETURNING id, user_id, resume_id, resume_version_id, input_hash,
                      compiler, attempts, max_attempts, snapshot_content, snapshot_design
            """,
            job_id,
        )

    if row is None:
        logger.info("Skipping render job %s (already terminal or missing).", job_id)
        return {"job_id": str(job_id), "skipped": True}

    attempts = int(row["attempts"])
    max_attempts = int(row["max_attempts"])
    user_id = str(row["user_id"])
    input_hash = str(row["input_hash"])
    compiler_name = str(row["compiler"])

    # 2. Build validated RenderRequest from durable DB snapshot.
    try:
        content_dict = _parse_json_object(row["snapshot_content"])
        design_dict = _parse_json_object(row["snapshot_design"])
        request = RenderRequest.from_document_dict(
            {
                "schemaVersion": "1.0.0",
                "content": content_dict,
                "design": design_dict,
            },
            compiler="tectonic" if compiler_name == "tectonic" else "xelatex",
            timeout_seconds=timeout_seconds,
            strict_fonts=True,
            metadata=RenderMetadata(
                resume_id=str(row["resume_id"]),
                resume_version_id=(
                    str(row["resume_version_id"]) if row["resume_version_id"] else None
                ),
                job_id=str(job_id),
            ),
        )
    except RenderError as exc:
        await _mark_failed(
            pool,
            job_id,
            error_code=exc.code.value,
            error_message=exc.message,
            diagnostics=exc.diagnostics.model_dump() if exc.diagnostics else None,
        )
        return {"job_id": str(job_id), "status": "failed", "error_code": exc.code.value}

    # 3. Advance progress and execute isolated XeLaTeX compilation off the event loop.
    async with pool.acquire() as conn:
        await conn.execute(
            "UPDATE render_jobs SET progress = 50, updated_at = NOW() "
            "WHERE id = $1 AND status = 'processing'",
            job_id,
        )

    try:
        result = await asyncio.to_thread(engine.render, request)
    except RenderError as exc:
        if exc.code in _RETRYABLE_ERROR_CODES and attempts < max_attempts:
            defer_s = min(30, 2**attempts)
            async with pool.acquire() as conn:
                await conn.execute(
                    """
                    UPDATE render_jobs
                    SET status = 'queued',
                        progress = 0,
                        error_code = $2,
                        error_message = $3,
                        updated_at = NOW()
                    WHERE id = $1 AND status = 'processing'
                    """,
                    job_id,
                    exc.code.value,
                    f"{exc.message} (retrying)",
                )
            logger.warning(
                "Render job %s hit retryable %s (attempt %d/%d); deferring %ds.",
                job_id,
                exc.code.value,
                attempts,
                max_attempts,
                defer_s,
            )
            raise Retry(defer=defer_s) from exc

        await _mark_failed(
            pool,
            job_id,
            error_code=exc.code.value,
            error_message=exc.message,
            diagnostics=exc.diagnostics.model_dump() if exc.diagnostics else None,
            duration_ms=exc.duration_ms,
        )
        return {"job_id": str(job_id), "status": "failed", "error_code": exc.code.value}
    except Exception as exc:
        if attempts < max_attempts:
            defer_s = min(30, 2**attempts)
            async with pool.acquire() as conn:
                await conn.execute(
                    """
                    UPDATE render_jobs
                    SET status = 'queued',
                        progress = 0,
                        error_code = 'INTERNAL_ERROR',
                        error_message = 'Temporary worker error. Retrying.',
                        updated_at = NOW()
                    WHERE id = $1 AND status = 'processing'
                    """,
                    job_id,
                )
            raise Retry(defer=defer_s) from exc

        logger.exception("Unexpected failure rendering job %s: %s", job_id, type(exc).__name__)
        await _mark_failed(
            pool,
            job_id,
            error_code=RenderErrorCode.INTERNAL_ERROR.value,
            error_message="An unexpected rendering error occurred.",
        )
        return {"job_id": str(job_id), "status": "failed", "error_code": "INTERNAL_ERROR"}

    # 4. Respect cancellation requested during compilation before persisting result.
    async with pool.acquire() as conn:
        current_status = await conn.fetchval("SELECT status FROM render_jobs WHERE id = $1", job_id)
    if current_status == "cancelled":
        logger.info("Render job %s was cancelled during compilation; discarding output.", job_id)
        return {"job_id": str(job_id), "status": "cancelled"}

    # 5. Persist PDF artifact atomically and mark job completed.
    async with pool.acquire() as conn:
        await conn.execute(
            "UPDATE render_jobs SET progress = 85, updated_at = NOW() "
            "WHERE id = $1 AND status = 'processing'",
            job_id,
        )

    storage_key = f"renders/{user_id}/{input_hash}.pdf"
    await asyncio.to_thread(persist_artifact, storage_dir, storage_key, result.pdf_bytes)

    diagnostics_json = json.dumps(result.diagnostics.model_dump())
    async with pool.acquire() as conn:
        await conn.execute(
            """
            UPDATE render_jobs
            SET status = 'completed',
                progress = 100,
                storage_key = $2,
                pdf_sha256 = $3,
                page_count = $4,
                size_bytes = $5,
                duration_ms = $6,
                diagnostics = $7::jsonb,
                error_code = NULL,
                error_message = NULL,
                completed_at = NOW(),
                updated_at = NOW()
            WHERE id = $1 AND status = 'processing'
            """,
            job_id,
            storage_key,
            result.sha256,
            result.page_count,
            result.size_bytes,
            result.duration_ms,
            diagnostics_json,
        )

    return {
        "job_id": str(job_id),
        "status": "completed",
        "sha256": result.sha256,
        "page_count": result.page_count,
    }


async def recover_interrupted_jobs(pool: Any, redis: Any | None = None) -> int:
    """Recover jobs left in 'processing' after an unclean worker restart."""
    recovered = 0
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT id, attempts, max_attempts
            FROM render_jobs
            WHERE status = 'processing'
            """
        )
        for row in rows:
            job_id = row["id"]
            if int(row["attempts"]) < int(row["max_attempts"]):
                await conn.execute(
                    """
                    UPDATE render_jobs
                    SET status = 'queued',
                        progress = 0,
                        error_code = 'WORKER_RESTARTED',
                        error_message = 'Worker restarted; job re-queued automatically.',
                        updated_at = NOW()
                    WHERE id = $1 AND status = 'processing'
                    """,
                    job_id,
                )
                if redis is not None:
                    await redis.enqueue_job(
                        "render_resume_job",
                        str(job_id),
                        _job_id=f"render:{job_id}:recover:{row['attempts']}",
                    )
            else:
                await conn.execute(
                    """
                    UPDATE render_jobs
                    SET status = 'failed',
                        progress = 100,
                        error_code = 'WORKER_RESTARTED',
                        error_message = 'Render exceeded retry limit after worker restart.',
                        completed_at = NOW(),
                        updated_at = NOW()
                    WHERE id = $1 AND status = 'processing'
                    """,
                    job_id,
                )
            recovered += 1
    return recovered


async def on_startup(ctx: dict[str, Any]) -> None:
    logging.basicConfig(level=os.environ.get("LOG_LEVEL", "INFO"))
    db_url = os.environ.get("DATABASE_URL")
    if not db_url:
        raise RuntimeError("DATABASE_URL environment variable is required for rendering worker.")

    pool = await asyncpg.create_pool(normalize_asyncpg_dsn(db_url), min_size=1, max_size=4)
    ctx["db_pool"] = pool
    ctx["engine"] = RenderingEngine()
    ctx["storage_dir"] = _get_storage_dir()
    ctx["timeout_seconds"] = _get_timeout_seconds()

    recovered = await recover_interrupted_jobs(pool, redis=ctx.get("redis"))
    if recovered:
        logger.info("Recovered %d interrupted render job(s) on startup.", recovered)

    health_port = _get_health_port()
    if health_port is not None:
        server = await start_health_server(health_port)
        ctx["health_server"] = server
        logger.info("Worker health endpoint listening on port %d (/healthz).", health_port)

    logger.info("Resutex ARQ rendering worker started.")


async def on_shutdown(ctx: dict[str, Any]) -> None:
    health_server = ctx.get("health_server")
    if health_server is not None:
        health_server.close()
        await health_server.wait_closed()
    pool = ctx.get("db_pool")
    if pool is not None:
        await pool.close()
    logger.info("Resutex ARQ rendering worker stopped.")


def _default_compiler() -> CompilerName:
    return "xelatex"


class WorkerSettings:
    """ARQ WorkerSettings entrypoint (`arq resutex_render.worker.WorkerSettings`)."""

    functions: ClassVar[list[Any]] = [render_resume_job]
    on_startup = on_startup
    on_shutdown = on_shutdown
    redis_settings = _get_redis_settings()
    max_jobs = _get_max_jobs()
    job_timeout = max(60, int(_get_timeout_seconds()) + 20)
    keep_result = 300
    allow_abort_jobs = True
    max_tries = 3
