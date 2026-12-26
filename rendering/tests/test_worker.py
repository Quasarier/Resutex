"""Unit tests for the isolated ARQ rendering worker lifecycle, retry, and recovery."""

from __future__ import annotations

import asyncio
import json
import uuid
from pathlib import Path
from typing import Any

import pytest
from arq import Retry

from resutex_render.schemas import (
    RenderDiagnostics,
    RenderError,
    RenderErrorCode,
    RenderResult,
)
from resutex_render.worker import (
    _get_health_port,
    normalize_asyncpg_dsn,
    persist_artifact,
    recover_interrupted_jobs,
    render_resume_job,
    start_health_server,
    write_artifact_atomically,
    write_artifact_to_s3,
)

SHARED_FIXTURES = Path(__file__).resolve().parents[2] / "shared" / "fixtures"


class _FakeConn:
    def __init__(self, state: dict[str, Any]) -> None:
        self.state = state

    async def fetchrow(self, query: str, *args: Any) -> dict[str, Any] | None:
        job_id = args[0]
        row = self.state["jobs"].get(job_id)
        if row is None or row["status"] not in ("queued", "processing"):
            return None
        row["status"] = "processing"
        row["progress"] = 15
        row["attempts"] += 1
        return dict(row)

    async def fetchval(self, query: str, *args: Any) -> Any:
        row = self.state["jobs"].get(args[0])
        return row["status"] if row else None

    async def fetch(self, query: str, *args: Any) -> list[dict[str, Any]]:
        return [dict(r) for r in self.state["jobs"].values() if r["status"] == "processing"]

    async def execute(self, query: str, *args: Any) -> None:
        job_id = args[0]
        row = self.state["jobs"].get(job_id)
        if row is None:
            return
        q = " ".join(query.split())
        if "SET status = 'completed'" in q:
            row["status"] = "completed"
            row["progress"] = 100
            row["storage_key"] = args[1]
            row["pdf_sha256"] = args[2]
            row["page_count"] = args[3]
            row["size_bytes"] = args[4]
            row["duration_ms"] = args[5]
        elif "SET status = 'failed'" in q:
            row["status"] = "failed"
            row["progress"] = 100
            row["error_code"] = args[1] if len(args) > 1 else "WORKER_RESTARTED"
        elif "SET status = 'queued'" in q:
            row["status"] = "queued"
            row["progress"] = 0
            row["error_code"] = args[1] if len(args) > 1 else "WORKER_RESTARTED"
        elif "SET progress =" in q:
            row["progress"] = 50 if "progress = 50" in q else 85


class _FakeAcquire:
    def __init__(self, state: dict[str, Any]) -> None:
        self._conn = _FakeConn(state)

    async def __aenter__(self) -> _FakeConn:
        return self._conn

    async def __aexit__(self, *args: Any) -> None:
        return None


class _FakePool:
    def __init__(self, state: dict[str, Any]) -> None:
        self.state = state

    def acquire(self) -> _FakeAcquire:
        return _FakeAcquire(self.state)


class _FakeEngine:
    def __init__(self, result: RenderResult | None = None, error: Exception | None = None) -> None:
        self._result = result
        self._error = error

    def render(self, request: Any) -> RenderResult:
        if self._error is not None:
            raise self._error
        assert self._result is not None
        return self._result


def _make_job_row(job_id: uuid.UUID, max_attempts: int = 3) -> dict[str, Any]:
    doc = json.loads((SHARED_FIXTURES / "valid_complete.json").read_text("utf-8"))
    return {
        "id": job_id,
        "user_id": uuid.uuid4(),
        "resume_id": uuid.uuid4(),
        "resume_version_id": None,
        "input_hash": "a" * 64,
        "compiler": "xelatex",
        "status": "queued",
        "progress": 0,
        "attempts": 0,
        "max_attempts": max_attempts,
        "snapshot_content": doc["content"],
        "snapshot_design": doc["design"],
    }


def _fake_result() -> RenderResult:
    pdf = b"%PDF-1.4\n" + b"0" * 1200
    return RenderResult(
        pdf_bytes=pdf,
        sha256="b" * 64,
        page_count=1,
        size_bytes=len(pdf),
        duration_ms=420,
        compiler="xelatex",
        template_id="technical",
        template_version="1.0.0",
        page_size="Letter",
        diagnostics=RenderDiagnostics(compiler="xelatex", passes=1),
    )


def test_normalize_asyncpg_dsn_and_atomic_write(tmp_path: Path) -> None:
    assert (
        normalize_asyncpg_dsn("postgresql+asyncpg://u:p@h:5432/db") == "postgresql://u:p@h:5432/db"
    )
    assert normalize_asyncpg_dsn("postgres://u:p@h:5432/db") == "postgresql://u:p@h:5432/db"
    assert (
        normalize_asyncpg_dsn("postgresql+asyncpg://u:p@h:5432/db?ssl=require")
        == "postgresql://u:p@h:5432/db?sslmode=require"
    )
    assert (
        normalize_asyncpg_dsn("postgresql://u:p@h:5432/db?sslmode=require")
        == "postgresql://u:p@h:5432/db?sslmode=require"
    )
    write_artifact_atomically(tmp_path, "renders/u/h.pdf", b"%PDF-1.4")
    assert (tmp_path / "renders" / "u" / "h.pdf").read_bytes() == b"%PDF-1.4"
    with pytest.raises(ValueError):
        write_artifact_atomically(tmp_path, "../escape.pdf", b"x")


def test_worker_completes_job_and_writes_pdf(tmp_path: Path) -> None:
    job_id = uuid.uuid4()
    state: dict[str, Any] = {"jobs": {job_id: _make_job_row(job_id)}}
    ctx: dict[str, Any] = {
        "db_pool": _FakePool(state),
        "engine": _FakeEngine(result=_fake_result()),
        "storage_dir": tmp_path,
        "timeout_seconds": 15.0,
    }
    res = asyncio.run(render_resume_job(ctx, str(job_id)))
    assert res["status"] == "completed"
    row = state["jobs"][job_id]
    assert row["status"] == "completed"
    assert row["progress"] == 100
    assert (tmp_path / row["storage_key"]).is_file()


def test_worker_retries_timeout_then_fails_at_max_attempts(tmp_path: Path) -> None:
    job_id = uuid.uuid4()
    state: dict[str, Any] = {"jobs": {job_id: _make_job_row(job_id, max_attempts=2)}}
    ctx: dict[str, Any] = {
        "db_pool": _FakePool(state),
        "engine": _FakeEngine(error=RenderError(RenderErrorCode.TIMEOUT, "timed out")),
        "storage_dir": tmp_path,
        "timeout_seconds": 5.0,
    }

    with pytest.raises(Retry):
        asyncio.run(render_resume_job(ctx, str(job_id)))
    assert state["jobs"][job_id]["status"] == "queued"

    final = asyncio.run(render_resume_job(ctx, str(job_id)))
    assert final["status"] == "failed"
    assert final["error_code"] == "TIMEOUT"
    assert state["jobs"][job_id]["status"] == "failed"


def test_worker_marks_non_retryable_error_failed_immediately(tmp_path: Path) -> None:
    job_id = uuid.uuid4()
    state: dict[str, Any] = {"jobs": {job_id: _make_job_row(job_id, max_attempts=3)}}
    ctx: dict[str, Any] = {
        "db_pool": _FakePool(state),
        "engine": _FakeEngine(error=RenderError(RenderErrorCode.COMPILE_ERROR, "syntax error")),
        "storage_dir": tmp_path,
    }
    res = asyncio.run(render_resume_job(ctx, str(job_id)))
    assert res["status"] == "failed"
    assert state["jobs"][job_id]["attempts"] == 1


def test_worker_skips_cancelled_and_recovers_interrupted_jobs(tmp_path: Path) -> None:
    cancelled_id = uuid.uuid4()
    stuck_id = uuid.uuid4()
    exhausted_id = uuid.uuid4()

    cancelled_row = _make_job_row(cancelled_id)
    cancelled_row["status"] = "cancelled"
    stuck_row = _make_job_row(stuck_id, max_attempts=3)
    stuck_row["status"] = "processing"
    stuck_row["attempts"] = 1
    exhausted_row = _make_job_row(exhausted_id, max_attempts=2)
    exhausted_row["status"] = "processing"
    exhausted_row["attempts"] = 2

    state: dict[str, Any] = {
        "jobs": {
            cancelled_id: cancelled_row,
            stuck_id: stuck_row,
            exhausted_id: exhausted_row,
        }
    }
    pool = _FakePool(state)
    skipped = asyncio.run(
        render_resume_job(
            {
                "db_pool": pool,
                "engine": _FakeEngine(result=_fake_result()),
                "storage_dir": tmp_path,
            },
            str(cancelled_id),
        )
    )
    assert skipped["skipped"] is True

    class _FakeRedis:
        def __init__(self) -> None:
            self.enqueued: list[str] = []

        async def enqueue_job(self, name: str, arg: str, **kwargs: Any) -> None:
            self.enqueued.append(arg)

    fake_redis = _FakeRedis()
    count = asyncio.run(recover_interrupted_jobs(pool, redis=fake_redis))
    assert count == 2
    assert state["jobs"][stuck_id]["status"] == "queued"
    assert fake_redis.enqueued == [str(stuck_id)]
    assert state["jobs"][exhausted_id]["status"] == "failed"


def test_persist_artifact_s3_and_local(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[dict[str, Any]] = []

    class _FakeS3Client:
        def put_object(self, **kwargs: Any) -> None:
            calls.append(kwargs)

    fake_s3 = _FakeS3Client()
    write_artifact_to_s3(
        "renders/user1/hash1.pdf",
        b"%PDF-1.4\nbody",
        bucket="resutex-prod-artifacts",
        key_prefix="env/prod",
        client=fake_s3,
    )
    assert len(calls) == 1
    assert calls[0]["Bucket"] == "resutex-prod-artifacts"
    assert calls[0]["Key"] == "env/prod/renders/user1/hash1.pdf"
    assert "ACL" not in calls[0]
    assert calls[0]["ContentType"] == "application/pdf"
    assert calls[0]["Body"] == b"%PDF-1.4\nbody"

    with pytest.raises(ValueError):
        write_artifact_to_s3("../escape.pdf", b"x", bucket="b", client=fake_s3)

    # Dispatch via env var: local mode
    monkeypatch.setenv("ARTIFACT_STORAGE_BACKEND", "local")
    persist_artifact(tmp_path, "renders/u/local.pdf", b"%PDF-local", s3_client=fake_s3)
    assert (tmp_path / "renders" / "u" / "local.pdf").read_bytes() == b"%PDF-local"
    assert len(calls) == 1

    # Dispatch via env var: s3 mode requires S3_BUCKET
    monkeypatch.setenv("ARTIFACT_STORAGE_BACKEND", "s3")
    monkeypatch.delenv("S3_BUCKET", raising=False)
    with pytest.raises(ValueError, match="S3_BUCKET"):
        persist_artifact(tmp_path, "renders/u/s3.pdf", b"%PDF-s3", s3_client=fake_s3)

    monkeypatch.setenv("S3_BUCKET", "resutex-prod-artifacts")
    monkeypatch.setenv("S3_KEY_PREFIX", "prod")
    persist_artifact(tmp_path, "renders/u/s3.pdf", b"%PDF-s3", s3_client=fake_s3)
    assert len(calls) == 2
    assert calls[1]["Key"] == "prod/renders/u/s3.pdf"
    assert "ACL" not in calls[1]
    assert calls[1]["ContentType"] == "application/pdf"


def test_optional_worker_health_server(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("WORKER_HEALTH_PORT", raising=False)
    assert _get_health_port() is None
    monkeypatch.setenv("WORKER_HEALTH_PORT", "0")
    assert _get_health_port() is None
    monkeypatch.setenv("WORKER_HEALTH_PORT", "8000")
    assert _get_health_port() == 8000

    async def _exercise() -> None:
        server = await start_health_server(0, host="127.0.0.1")
        port = int(server.sockets[0].getsockname()[1])
        try:

            async def _fetch(method: str, path: str) -> tuple[str, str]:
                reader, writer = await asyncio.open_connection("127.0.0.1", port)
                writer.write(f"{method} {path} HTTP/1.1\r\nHost: localhost\r\n\r\n".encode("ascii"))
                await writer.drain()
                raw = await reader.read()
                writer.close()
                await writer.wait_closed()
                head, _, body = raw.decode("utf-8").partition("\r\n\r\n")
                return head.splitlines()[0], body

            status_hz, body_hz = await _fetch("GET", "/healthz")
            assert status_hz == "HTTP/1.1 200 OK"
            assert json.loads(body_hz) == {"status": "ok"}

            status_root, _ = await _fetch("GET", "/")
            assert status_root == "HTTP/1.1 200 OK"

            status_head, body_head = await _fetch("HEAD", "/healthz")
            assert status_head == "HTTP/1.1 200 OK"
            assert body_head == ""

            status_404, _ = await _fetch("GET", "/unknown")
            assert status_404 == "HTTP/1.1 404 Not Found"
        finally:
            server.close()
            await server.wait_closed()

    asyncio.run(_exercise())
