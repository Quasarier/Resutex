"""Live PostgreSQL API tests for /api/resumes/{id}/ats/* routes."""

from __future__ import annotations

import hashlib
import io
import uuid
from datetime import UTC, datetime
from pathlib import Path

import pytest
from httpx import AsyncClient
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

from app.api.routes.renders import get_storage_dep
from app.db.models.render_job import RenderJob
from app.db.session import get_session_factory
from app.main import app
from app.services.storage import LocalFileStorage


def _build_pdf_bytes() -> bytes:
    writer = PdfWriter()
    page = writer.add_blank_page(width=595, height=842)
    font = DictionaryObject(
        {
            NameObject("/Type"): NameObject("/Font"),
            NameObject("/Subtype"): NameObject("/Type1"),
            NameObject("/BaseFont"): NameObject("/Helvetica"),
        }
    )
    page[NameObject("/Resources")] = DictionaryObject(
        {NameObject("/Font"): DictionaryObject({NameObject("/F1"): writer._add_object(font)})}
    )
    stream = DecodedStreamObject()
    stream.set_data(
        b"BT /F1 10 Tf 50 760 Td (Alice Example) Tj "
        b"0 -18 Td (alice@example.com) Tj "
        b"0 -24 Td (Acme Corp - Backend Engineer) Tj "
        b"0 -20 Td (State University - Computer Science) Tj ET"
    )
    page[NameObject("/Contents")] = writer._add_object(stream)
    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()


async def _register(client: AsyncClient, email: str, name: str) -> str:
    resp = await client.post(
        "/api/auth/register",
        json={"email": email, "password": "SecurePass1", "full_name": name},
    )
    assert resp.status_code == 201, resp.text
    return str(resp.json()["access_token"])


@pytest.mark.usefixtures("db_clean")
async def test_ats_api_lifecycle_readonly_staleness_pdf_and_idor(
    client: AsyncClient, tmp_path: Path
) -> None:
    storage = LocalFileStorage(tmp_path)
    app.dependency_overrides[get_storage_dep] = lambda: storage

    try:
        token_a = await _register(client, "alice@example.com", "Alice Example")
        token_b = await _register(client, "bob@example.com", "Bob Example")
        headers_a = {"Authorization": f"Bearer {token_a}"}
        headers_b = {"Authorization": f"Bearer {token_b}"}

        # Unauthenticated request rejected
        unauth = await client.get(f"/api/resumes/{uuid.uuid4()}/ats/latest")
        assert unauth.status_code == 401

        # Create & populate resume for Alice
        create_resp = await client.post(
            "/api/resumes",
            headers=headers_a,
            json={"title": "Alice Backend CV", "template_id": "classic"},
        )
        assert create_resp.status_code == 201
        resume_id = create_resp.json()["id"]

        content = create_resp.json()["content"]
        content["personalInfo"]["fullName"] = "Alice Example"
        content["personalInfo"]["email"] = "alice@example.com"
        content["workExperience"] = [
            {
                "id": "w1",
                "company": "Acme Corp",
                "position": "Backend Engineer",
                "location": "Remote",
                "startDate": "2022-01",
                "endDate": "",
                "current": True,
                "summary": "",
                "highlights": [
                    "Built FastAPI services processing 50k requests daily with PostgreSQL.",
                ],
            }
        ]
        content["education"] = [
            {
                "id": "e1",
                "institution": "State University",
                "degree": "B.S.",
                "fieldOfStudy": "Computer Science",
                "location": "",
                "startDate": "2018-09",
                "endDate": "2022-05",
                "current": False,
                "gpa": "",
                "highlights": [],
            }
        ]
        content["skills"] = [{"id": "s1", "category": "Backend", "items": ["Python", "FastAPI"]}]

        patch_resp = await client.patch(
            f"/api/resumes/{resume_id}",
            headers=headers_a,
            json={"expected_revision": 1, "content": content},
        )
        assert patch_resp.status_code == 200
        rev_before = patch_resp.json()["revision"]
        assert rev_before == 2

        # Create a Bob resume & completed render job to test cross-user render_job_id IDOR
        bob_resume = (
            await client.post("/api/resumes", headers=headers_b, json={"title": "Bob CV"})
        ).json()
        pdf_bytes = _build_pdf_bytes()
        alice_key = f"renders/{resume_id}/rev2.pdf"
        bob_key = f"renders/{bob_resume['id']}/rev1.pdf"
        storage.put_bytes(alice_key, pdf_bytes)
        storage.put_bytes(bob_key, pdf_bytes)

        now = datetime.now(UTC)
        factory = get_session_factory()
        alice_job_id = uuid.uuid4()
        bob_job_id = uuid.uuid4()
        async with factory() as session:
            me_a = (await client.get("/api/auth/me", headers=headers_a)).json()
            me_b = (await client.get("/api/auth/me", headers=headers_b)).json()
            session.add(
                RenderJob(
                    id=alice_job_id,
                    user_id=uuid.UUID(me_a["id"]),
                    resume_id=uuid.UUID(resume_id),
                    resume_revision=2,
                    status="completed",
                    progress=100,
                    input_hash=hashlib.sha256(b"alice").hexdigest(),
                    template_id="classic",
                    template_version="1.0.0",
                    renderer_version="0.1.0",
                    font_build_version="test",
                    storage_key=alice_key,
                    pdf_sha256=hashlib.sha256(pdf_bytes).hexdigest(),
                    page_count=1,
                    size_bytes=len(pdf_bytes),
                    snapshot_content=content,
                    snapshot_design=patch_resp.json()["design"],
                    completed_at=now,
                )
            )
            session.add(
                RenderJob(
                    id=bob_job_id,
                    user_id=uuid.UUID(me_b["id"]),
                    resume_id=uuid.UUID(bob_resume["id"]),
                    resume_revision=1,
                    status="completed",
                    progress=100,
                    input_hash=hashlib.sha256(b"bob").hexdigest(),
                    template_id="classic",
                    template_version="1.0.0",
                    renderer_version="0.1.0",
                    font_build_version="test",
                    storage_key=bob_key,
                    pdf_sha256=hashlib.sha256(pdf_bytes).hexdigest(),
                    page_count=1,
                    size_bytes=len(pdf_bytes),
                    snapshot_content=bob_resume["content"],
                    snapshot_design=bob_resume["design"],
                    completed_at=now,
                )
            )
            await session.commit()

        # Alice cannot reference Bob's render_job_id (404)
        idor_job = await client.post(
            f"/api/resumes/{resume_id}/ats/analyze",
            headers=headers_a,
            json={"render_job_id": str(bob_job_id)},
        )
        assert idor_job.status_code == 404

        # Wrong expected_revision -> 409
        conflict = await client.post(
            f"/api/resumes/{resume_id}/ats/analyze",
            headers=headers_a,
            json={"expected_revision": 99},
        )
        assert conflict.status_code == 409

        # Oversized JD -> 422
        too_big = await client.post(
            f"/api/resumes/{resume_id}/ats/analyze",
            headers=headers_a,
            json={"job_description": "x" * 30001},
        )
        assert too_big.status_code == 422

        # Run full analysis WITH compiled PDF + JD
        analyze = await client.post(
            f"/api/resumes/{resume_id}/ats/analyze",
            headers=headers_a,
            json={
                "expected_revision": 2,
                "job_description": "Looking for Python, FastAPI, PostgreSQL, and Terraform.",
                "include_pdf": True,
            },
        )
        assert analyze.status_code == 201, analyze.text
        report = analyze.json()
        analysis_id = report["id"]
        assert report["pdf_analyzed"] is True
        assert report["pdf_status"] == "analyzed"
        assert report["resume_revision"] == 2
        assert report["is_stale"] is False
        assert report["jd_relevance_score"] is not None
        assert "python" in report["job_description_comparison"]["exact_matches"]
        assert "terraform" in report["job_description_comparison"]["missing_keywords"]

        # Read-only invariant: resume revision and content are untouched
        resume_after = (await client.get(f"/api/resumes/{resume_id}", headers=headers_a)).json()
        assert resume_after["revision"] == rev_before
        assert resume_after["content"] == content
        assert resume_after["version_count"] == 1

        # Bob cannot access Alice's ATS endpoints (all 404)
        assert (
            await client.post(f"/api/resumes/{resume_id}/ats/analyze", headers=headers_b, json={})
        ).status_code == 404
        assert (
            await client.get(f"/api/resumes/{resume_id}/ats/latest", headers=headers_b)
        ).status_code == 404
        assert (
            await client.get(f"/api/resumes/{resume_id}/ats/history", headers=headers_b)
        ).status_code == 404
        assert (
            await client.get(f"/api/resumes/{resume_id}/ats/{analysis_id}", headers=headers_b)
        ).status_code == 404

        # Latest & history work for Alice
        latest = (
            await client.get(f"/api/resumes/{resume_id}/ats/latest", headers=headers_a)
        ).json()
        assert latest["analysis"]["id"] == analysis_id
        assert latest["is_stale"] is False

        history = (
            await client.get(f"/api/resumes/{resume_id}/ats/history", headers=headers_a)
        ).json()
        assert history["total"] == 1

        detail = (
            await client.get(f"/api/resumes/{resume_id}/ats/{analysis_id}", headers=headers_a)
        ).json()
        assert detail["id"] == analysis_id

        # Modifying resume makes previous report stale
        patch_2 = await client.patch(
            f"/api/resumes/{resume_id}",
            headers=headers_a,
            json={"expected_revision": 2, "title": "Alice Backend CV v2"},
        )
        assert patch_2.status_code == 200
        stale_latest = (
            await client.get(f"/api/resumes/{resume_id}/ats/latest", headers=headers_a)
        ).json()
        assert stale_latest["is_stale"] is True
        assert stale_latest["current_revision"] == 3
    finally:
        app.dependency_overrides.clear()
