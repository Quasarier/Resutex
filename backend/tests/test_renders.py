"""Integration tests for /api/renders lifecycle, caching, IDOR, cancel, and retry."""

from __future__ import annotations

import hashlib
import json
import uuid
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest
from httpx import AsyncClient
from sqlalchemy import update

from app.api.routes.renders import get_queue_dep, get_storage_dep
from app.db.models.render_job import RenderJob
from app.db.session import get_session_factory
from app.main import app
from app.services.render_service import sanitize_download_filename
from app.services.storage import LocalFileStorage, validate_storage_key

SHARED_FIXTURES = Path(__file__).resolve().parents[2] / "shared" / "fixtures"
FAKE_PDF = b"%PDF-1.4\n% Fake valid test PDF bytes\n" + b"0" * 1200 + b"\n%%EOF\n"


class FakeQueueClient:
    def __init__(self) -> None:
        self.enqueued: list[uuid.UUID] = []
        self.aborted: list[str] = []

    async def enqueue_render_job(self, job_id: uuid.UUID) -> str:
        self.enqueued.append(job_id)
        return f"fake:{job_id}"

    async def abort_render_job(self, arq_job_id: str) -> bool:
        self.aborted.append(arq_job_id)
        return True

    async def ping(self) -> bool:
        return True

    async def close(self) -> None:
        return None


async def _register(client: AsyncClient, email: str, name: str) -> str:
    resp = await client.post(
        "/api/auth/register",
        json={"email": email, "password": "SecurePass1", "full_name": name},
    )
    assert resp.status_code == 201, resp.text
    return str(resp.json()["access_token"])


def test_sanitize_download_filename_and_storage_key() -> None:
    assert sanitize_download_filename("../../evil:name?.pdf", ".pdf") == "evil_name.pdf"
    assert sanitize_download_filename("   ", ".pdf") == "Resume.pdf"
    assert sanitize_download_filename("José García — CV", ".json") == "Jos_Garc_a_CV.json"

    assert validate_storage_key("renders/abc/hash.pdf") == "renders/abc/hash.pdf"
    for bad in ("", "/abs/path.pdf", "renders/../secret.pdf", "renders\\bad.pdf"):
        with pytest.raises(ValueError):
            validate_storage_key(bad)


@pytest.mark.usefixtures("db_clean")
async def test_render_lifecycle_idempotency_caching_and_idor(
    client: AsyncClient, tmp_path: Path
) -> None:
    fake_queue = FakeQueueClient()
    storage = LocalFileStorage(tmp_path)
    app.dependency_overrides[get_queue_dep] = lambda: fake_queue
    app.dependency_overrides[get_storage_dep] = lambda: storage

    try:
        token_a = await _register(client, "alice@example.com", "Alice")
        token_b = await _register(client, "bob@example.com", "Bob")
        headers_a = {"Authorization": f"Bearer {token_a}"}
        headers_b = {"Authorization": f"Bearer {token_b}"}

        complete = json.loads((SHARED_FIXTURES / "valid_complete.json").read_text("utf-8"))
        created_res = await client.post(
            "/api/resumes",
            json={"title": "Alice Staff Engineer", "template_id": "modern"},
            headers=headers_a,
        )
        assert created_res.status_code == 201
        resume_id = created_res.json()["id"]

        patched = await client.patch(
            f"/api/resumes/{resume_id}",
            json={"content": complete["content"], "expected_revision": 1},
            headers=headers_a,
        )
        assert patched.status_code == 200
        assert patched.json()["revision"] == 2

        # Wrong expected_revision returns 409 conflict.
        conflict = await client.post(
            "/api/renders",
            json={"resume_id": resume_id, "expected_revision": 1},
            headers=headers_a,
        )
        assert conflict.status_code == 409

        # First enqueue returns 201 queued.
        create_job = await client.post(
            "/api/renders",
            json={"resume_id": resume_id, "expected_revision": 2},
            headers={**headers_a, "Idempotency-Key": "idem-key-1"},
        )
        assert create_job.status_code == 201, create_job.text
        job = create_job.json()
        job_id = uuid.UUID(job["id"])
        assert job["status"] == "queued"
        assert job["resume_revision"] == 2
        assert len(fake_queue.enqueued) == 1

        # Same Idempotency-Key returns existing job without re-enqueuing.
        idem_hit = await client.post(
            "/api/renders",
            json={"resume_id": resume_id, "expected_revision": 2},
            headers={**headers_a, "Idempotency-Key": "idem-key-1"},
        )
        assert idem_hit.status_code == 200
        assert idem_hit.json()["id"] == str(job_id)
        assert len(fake_queue.enqueued) == 1

        # In-flight deduplication prevents duplicate compiles for identical hash.
        dedup_hit = await client.post(
            "/api/renders",
            json={"resume_id": resume_id, "expected_revision": 2},
            headers=headers_a,
        )
        assert dedup_hit.status_code == 200
        assert dedup_hit.json()["id"] == str(job_id)
        assert len(fake_queue.enqueued) == 1

        # PDF endpoint returns 409 while still queued.
        not_ready = await client.get(f"/api/renders/{job_id}/pdf", headers=headers_a)
        assert not_ready.status_code == 409

        # Simulate worker completing the job and writing artifact to storage.
        storage_key = f"renders/test/{job['input_hash']}.pdf"
        storage.put_bytes(storage_key, FAKE_PDF)
        pdf_sha = hashlib.sha256(FAKE_PDF).hexdigest()
        async with get_session_factory()() as session:
            await session.execute(
                update(RenderJob)
                .where(RenderJob.id == job_id)
                .values(
                    status="completed",
                    progress=100,
                    storage_key=storage_key,
                    pdf_sha256=pdf_sha,
                    page_count=1,
                    size_bytes=len(FAKE_PDF),
                    duration_ms=980,
                    completed_at=datetime.now(UTC),
                )
            )
            await session.commit()

        # Latest endpoint shows non-stale completed render.
        latest = await client.get(f"/api/renders/resume/{resume_id}/latest", headers=headers_a)
        assert latest.status_code == 200
        assert latest.json()["is_stale"] is False
        assert latest.json()["last_completed_job"]["status"] == "completed"

        # Inline PDF & attachment download return valid headers & bytes.
        inline_pdf = await client.get(f"/api/renders/{job_id}/pdf", headers=headers_a)
        assert inline_pdf.status_code == 200
        assert inline_pdf.headers["content-type"] == "application/pdf"
        assert "inline;" in inline_pdf.headers["content-disposition"]
        assert inline_pdf.headers["x-content-type-options"] == "nosniff"
        assert inline_pdf.content == FAKE_PDF

        etag = inline_pdf.headers["etag"]
        not_modified = await client.get(
            f"/api/renders/{job_id}/pdf",
            headers={**headers_a, "If-None-Match": etag},
        )
        assert not_modified.status_code == 304

        dl_pdf = await client.get(f"/api/renders/{job_id}/download", headers=headers_a)
        assert dl_pdf.status_code == 200
        assert (
            'attachment; filename="Alice_Staff_Engineer.pdf"'
            in dl_pdf.headers["content-disposition"]
        )
        assert dl_pdf.content == FAKE_PDF

        # Repeating render hits cache (200, no enqueue).
        cache_hit = await client.post(
            "/api/renders",
            json={"resume_id": resume_id, "expected_revision": 2},
            headers=headers_a,
        )
        assert cache_hit.status_code == 200
        assert cache_hit.json()["id"] == str(job_id)
        assert len(fake_queue.enqueued) == 1

        # Cross-user IDOR protections: User B gets 404 on every endpoint.
        assert (await client.get(f"/api/renders/{job_id}", headers=headers_b)).status_code == 404
        assert (
            await client.get(f"/api/renders/{job_id}/pdf", headers=headers_b)
        ).status_code == 404
        assert (
            await client.get(f"/api/renders/{job_id}/download", headers=headers_b)
        ).status_code == 404
        assert (
            await client.post(f"/api/renders/{job_id}/cancel", headers=headers_b)
        ).status_code == 404
        assert (
            await client.post(f"/api/renders/{job_id}/retry", headers=headers_b)
        ).status_code == 404
        assert (
            await client.get(f"/api/renders/resume/{resume_id}/latest", headers=headers_b)
        ).status_code == 404
        assert (
            await client.post("/api/renders", json={"resume_id": resume_id}, headers=headers_b)
        ).status_code == 404

        # Cache MUST NOT cross user boundaries even for identical content.
        bob_res = await client.post(
            "/api/resumes",
            json={"title": "Bob Copy", "template_id": "modern"},
            headers=headers_b,
        )
        bob_id = bob_res.json()["id"]
        await client.patch(
            f"/api/resumes/{bob_id}",
            json={"content": complete["content"], "expected_revision": 1},
            headers=headers_b,
        )
        bob_render = await client.post(
            "/api/renders",
            json={"resume_id": bob_id},
            headers=headers_b,
        )
        assert bob_render.status_code == 201
        assert bob_render.json()["cache_hit"] is False
        assert bob_render.json()["id"] != str(job_id)
    finally:
        app.dependency_overrides.clear()


@pytest.mark.usefixtures("db_clean")
async def test_cancel_and_retry_render_jobs(client: AsyncClient, tmp_path: Path) -> None:
    fake_queue = FakeQueueClient()
    storage = LocalFileStorage(tmp_path)
    app.dependency_overrides[get_queue_dep] = lambda: fake_queue
    app.dependency_overrides[get_storage_dep] = lambda: storage

    try:
        token = await _register(client, "ops@example.com", "Ops User")
        headers = {"Authorization": f"Bearer {token}"}
        res = await client.post("/api/resumes", json={"title": "Retry Resume"}, headers=headers)
        resume_id = res.json()["id"]

        created = await client.post("/api/renders", json={"resume_id": resume_id}, headers=headers)
        assert created.status_code == 201
        job_id = uuid.UUID(created.json()["id"])

        # Cancel eligible queued job -> cancelled + ARQ abort called.
        cancelled = await client.post(f"/api/renders/{job_id}/cancel", headers=headers)
        assert cancelled.status_code == 200
        assert cancelled.json()["status"] == "cancelled"
        assert len(fake_queue.aborted) == 1

        # Re-cancelling cancelled job returns 409.
        assert (
            await client.post(f"/api/renders/{job_id}/cancel", headers=headers)
        ).status_code == 409

        # Create a new job, mark failed (retryable TIMEOUT) and retry -> creates linked job.
        second = await client.post(
            "/api/renders",
            json={"resume_id": resume_id, "force_refresh": True},
            headers=headers,
        )
        second_id = uuid.UUID(second.json()["id"])
        async with get_session_factory()() as session:
            await session.execute(
                update(RenderJob)
                .where(RenderJob.id == second_id)
                .values(status="failed", error_code="TIMEOUT", error_message="Timed out")
            )
            await session.commit()

        retried = await client.post(f"/api/renders/{second_id}/retry", headers=headers)
        assert retried.status_code == 201
        body: dict[str, Any] = retried.json()
        assert body["status"] == "queued"
        assert body["source_job_id"] == str(second_id)

        # Non-retryable VALIDATION_ERROR cannot be retried.
        async with get_session_factory()() as session:
            await session.execute(
                update(RenderJob)
                .where(RenderJob.id == uuid.UUID(body["id"]))
                .values(
                    status="failed",
                    error_code="VALIDATION_ERROR",
                    error_message="Bad schema",
                )
            )
            await session.commit()
        blocked = await client.post(f"/api/renders/{body['id']}/retry", headers=headers)
        assert blocked.status_code == 422
    finally:
        app.dependency_overrides.clear()
