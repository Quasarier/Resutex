"""Integration tests for resume JSON export and validated import endpoints."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from httpx import AsyncClient

SHARED_FIXTURES = Path(__file__).resolve().parents[2] / "shared" / "fixtures"


async def _register(client: AsyncClient, email: str, name: str) -> str:
    resp = await client.post(
        "/api/auth/register",
        json={"email": email, "password": "SecurePass1", "full_name": name},
    )
    assert resp.status_code == 201, resp.text
    return str(resp.json()["access_token"])


@pytest.mark.usefixtures("db_clean")
async def test_json_export_import_new_and_replace_with_occ(client: AsyncClient) -> None:
    token_a = await _register(client, "export-a@example.com", "Alice")
    token_b = await _register(client, "export-b@example.com", "Bob")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    complete = json.loads((SHARED_FIXTURES / "valid_complete.json").read_text("utf-8"))
    created = await client.post(
        "/api/resumes",
        json={"title": "Original Resume", "template_id": "classic"},
        headers=headers_a,
    )
    resume_id = created.json()["id"]
    await client.patch(
        f"/api/resumes/{resume_id}",
        json={"content": complete["content"], "expected_revision": 1},
        headers=headers_a,
    )

    # Export JSON (inline + download header).
    exported = await client.get(f"/api/resumes/{resume_id}/export/json", headers=headers_a)
    assert exported.status_code == 200
    envelope = exported.json()
    assert envelope["exportFormat"] == "resutex.resume.export.v1"
    assert envelope["schemaVersion"] == "1.0.0"
    assert envelope["metadata"]["revision"] == 2
    assert envelope["content"] == complete["content"]

    dl = await client.get(f"/api/resumes/{resume_id}/export/json?download=true", headers=headers_a)
    assert dl.status_code == 200
    assert 'attachment; filename="Original_Resume.json"' in dl.headers["content-disposition"]

    # Import as new resume.
    imported_new = await client.post(
        "/api/resumes/import/json",
        json={"document": envelope, "title": "Imported Copy"},
        headers=headers_a,
    )
    assert imported_new.status_code == 201
    new_id = imported_new.json()["id"]
    assert imported_new.json()["title"] == "Imported Copy"
    assert imported_new.json()["revision"] == 1
    assert imported_new.json()["content"] == complete["content"]

    # Replace existing with stale expected_revision -> 409 conflict.
    stale_replace = await client.post(
        f"/api/resumes/{resume_id}/import/json",
        json={"document": complete, "expected_revision": 1},
        headers=headers_a,
    )
    assert stale_replace.status_code == 409

    # Replace existing with matching expected_revision -> succeeds + creates safety backup.
    replaced = await client.post(
        f"/api/resumes/{resume_id}/import/json",
        json={"document": complete, "expected_revision": 2},
        headers=headers_a,
    )
    assert replaced.status_code == 200
    assert replaced.json()["revision"] == 3
    versions = await client.get(f"/api/resumes/{resume_id}/versions", headers=headers_a)
    assert any(
        "Auto-backup before JSON import" in (v["label"] or "") for v in versions.json()["items"]
    )

    # Cross-user export/replace blocked with 404.
    assert (
        await client.get(f"/api/resumes/{resume_id}/export/json", headers=headers_b)
    ).status_code == 404
    assert (
        await client.post(
            f"/api/resumes/{resume_id}/import/json",
            json={"document": complete},
            headers=headers_b,
        )
    ).status_code == 404
    assert (await client.get(f"/api/resumes/{new_id}", headers=headers_b)).status_code == 404


@pytest.mark.usefixtures("db_clean")
async def test_json_import_rejects_invalid_version_schema_and_size(client: AsyncClient) -> None:
    token = await _register(client, "bad-import@example.com", "Bad Import")
    headers = {"Authorization": f"Bearer {token}"}
    complete = json.loads((SHARED_FIXTURES / "valid_complete.json").read_text("utf-8"))

    # Wrong schemaVersion.
    bad_ver = dict(complete)
    bad_ver["schemaVersion"] = "2.0.0"
    resp_ver = await client.post(
        "/api/resumes/import/json", json={"document": bad_ver}, headers=headers
    )
    assert resp_ver.status_code == 422

    # Unsupported exportFormat.
    bad_fmt = dict(complete)
    bad_fmt["exportFormat"] = "other.format.v9"
    resp_fmt = await client.post(
        "/api/resumes/import/json", json={"document": bad_fmt}, headers=headers
    )
    assert resp_fmt.status_code == 422

    # Invalid design bounds.
    bad_bounds = json.loads((SHARED_FIXTURES / "invalid_design_bounds.json").read_text("utf-8"))
    resp_bounds = await client.post(
        "/api/resumes/import/json", json={"document": bad_bounds}, headers=headers
    )
    assert resp_bounds.status_code == 422

    # Oversized payload (> 512 KB).
    oversized = json.loads((SHARED_FIXTURES / "valid_minimal.json").read_text("utf-8"))
    oversized["content"]["summary"]["text"] = "x" * (600 * 1024)
    resp_big = await client.post(
        "/api/resumes/import/json", json={"document": oversized}, headers=headers
    )
    assert resp_big.status_code == 413
