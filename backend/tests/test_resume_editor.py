import json
from pathlib import Path

import pytest
from httpx import AsyncClient

SHARED_FIXTURES = Path(__file__).resolve().parents[2] / "shared" / "fixtures"


async def _register_token(client: AsyncClient, email: str, name: str) -> str:
    resp = await client.post(
        "/api/auth/register",
        json={"email": email, "password": "SecurePass1", "full_name": name},
    )
    assert resp.status_code == 201, resp.text
    return str(resp.json()["access_token"])


@pytest.mark.usefixtures("db_clean")
async def test_save_all_12_sections_and_design_persists_across_reload(
    client: AsyncClient,
) -> None:
    token = await _register_token(client, "editor@example.com", "Editor User")
    headers = {"Authorization": f"Bearer {token}"}

    created = await client.post(
        "/api/resumes",
        json={"title": "Full 12-Section Resume", "status": "draft"},
        headers=headers,
    )
    assert created.status_code == 201
    resume_id = created.json()["id"]
    assert created.json()["revision"] == 1

    complete_fixture = json.loads((SHARED_FIXTURES / "valid_complete.json").read_text("utf-8"))

    saved = await client.patch(
        f"/api/resumes/{resume_id}",
        json={
            "title": "José García — Staff Engineer",
            "status": "active",
            "content": complete_fixture["content"],
            "design": complete_fixture["design"],
            "expected_revision": 1,
        },
        headers=headers,
    )
    assert saved.status_code == 200, saved.text
    assert saved.json()["revision"] == 2
    assert saved.json()["title"] == "José García — Staff Engineer"
    assert saved.json()["status"] == "active"

    reloaded = await client.get(f"/api/resumes/{resume_id}", headers=headers)
    assert reloaded.status_code == 200
    data = reloaded.json()
    assert data["revision"] == 2
    assert data["content"] == complete_fixture["content"]
    for key, value in complete_fixture["design"].items():
        assert data["design"][key] == value
    # Optional Phase 4 design fields receive canonical defaults for backward compatibility.
    for key in (
        "primaryColor",
        "textColor",
        "headingStyle",
        "density",
        "dateFormat",
        "locationFormat",
    ):
        assert key in data["design"]


@pytest.mark.usefixtures("db_clean")
async def test_invalid_resume_content_rejected_without_mutation(client: AsyncClient) -> None:
    token = await _register_token(client, "val@example.com", "Validator")
    headers = {"Authorization": f"Bearer {token}"}

    created = await client.post("/api/resumes", json={"title": "Original"}, headers=headers)
    resume_id = created.json()["id"]

    bad_payload = {
        "expected_revision": 1,
        "content": {
            "personalInfo": {"fullName": "Bad"},
            "summary": {"text": ""},
            "education": [{"institution": "Missing ID", "highlights": "not-a-list"}],
        },
    }
    resp = await client.patch(f"/api/resumes/{resume_id}", json=bad_payload, headers=headers)
    assert resp.status_code == 422

    still_original = await client.get(f"/api/resumes/{resume_id}", headers=headers)
    assert still_original.status_code == 200
    assert still_original.json()["revision"] == 1
    assert still_original.json()["content"]["education"] == []


@pytest.mark.usefixtures("db_clean")
async def test_optimistic_concurrency_409_conflict_and_recovery(client: AsyncClient) -> None:
    token = await _register_token(client, "occ@example.com", "OCC User")
    headers = {"Authorization": f"Bearer {token}"}

    created = await client.post("/api/resumes", json={"title": "OCC Resume"}, headers=headers)
    resume_id = created.json()["id"]
    base_content = created.json()["content"]

    content_v2 = {**base_content, "summary": {"text": "Server version 2"}}
    save_v2 = await client.patch(
        f"/api/resumes/{resume_id}",
        json={"content": content_v2, "expected_revision": 1},
        headers=headers,
    )
    assert save_v2.status_code == 200
    assert save_v2.json()["revision"] == 2

    # Stale client attempting to overwrite using expected_revision=1 must receive 409.
    content_stale = {**base_content, "summary": {"text": "Stale overwrite attempt"}}
    conflict = await client.patch(
        f"/api/resumes/{resume_id}",
        json={"content": content_stale, "expected_revision": 1},
        headers=headers,
    )
    assert conflict.status_code == 409
    err = conflict.json()["error"]
    assert err["code"] == "revision_conflict"
    assert err["details"]["current_revision"] == 2
    assert err["details"]["expected_revision"] == 1

    # Confirm server state was NOT silently overwritten.
    check = await client.get(f"/api/resumes/{resume_id}", headers=headers)
    assert check.json()["revision"] == 2
    assert check.json()["content"]["summary"]["text"] == "Server version 2"

    # Recovery save using current expected_revision=2 succeeds.
    recovered = await client.patch(
        f"/api/resumes/{resume_id}",
        json={"content": content_stale, "expected_revision": 2},
        headers=headers,
    )
    assert recovered.status_code == 200
    assert recovered.json()["revision"] == 3
    assert recovered.json()["content"]["summary"]["text"] == "Stale overwrite attempt"


@pytest.mark.usefixtures("db_clean")
async def test_version_history_create_list_get_and_restore_with_safety_backup(
    client: AsyncClient,
) -> None:
    token = await _register_token(client, "ver@example.com", "Version User")
    headers = {"Authorization": f"Bearer {token}"}

    created = await client.post("/api/resumes", json={"title": "Versioned CV"}, headers=headers)
    resume_id = created.json()["id"]
    base_content = created.json()["content"]

    # Initial version v1 created automatically
    versions_init = await client.get(f"/api/resumes/{resume_id}/versions", headers=headers)
    assert versions_init.status_code == 200
    assert versions_init.json()["total"] == 1
    v1_id = versions_init.json()["items"][0]["id"]

    # Edit content & save labeled snapshot v2
    content_a = {**base_content, "summary": {"text": "Milestone A summary"}}
    await client.patch(
        f"/api/resumes/{resume_id}",
        json={"content": content_a, "expected_revision": 1},
        headers=headers,
    )
    snap_v2 = await client.post(
        f"/api/resumes/{resume_id}/versions",
        json={"label": "Milestone A"},
        headers=headers,
    )
    assert snap_v2.status_code == 201
    assert snap_v2.json()["version_number"] == 2
    assert snap_v2.json()["label"] == "Milestone A"
    v2_id = snap_v2.json()["id"]

    # Inspect v2 detail
    v2_detail = await client.get(f"/api/resumes/{resume_id}/versions/{v2_id}", headers=headers)
    assert v2_detail.status_code == 200
    assert v2_detail.json()["content"]["summary"]["text"] == "Milestone A summary"

    # Edit again to rev 3
    content_b = {**base_content, "summary": {"text": "Latest draft B"}}
    await client.patch(
        f"/api/resumes/{resume_id}",
        json={"content": content_b, "expected_revision": 2},
        headers=headers,
    )

    # Stale expected_revision on restore returns 409
    stale_restore = await client.post(
        f"/api/resumes/{resume_id}/versions/{v1_id}/restore",
        json={"expected_revision": 1},
        headers=headers,
    )
    assert stale_restore.status_code == 409

    # Valid restore of v2 creates auto-backup v3 and restores Milestone A
    restored = await client.post(
        f"/api/resumes/{resume_id}/versions/{v2_id}/restore",
        json={"expected_revision": 3},
        headers=headers,
    )
    assert restored.status_code == 200
    restored_data = restored.json()
    assert restored_data["revision"] == 4
    assert restored_data["content"]["summary"]["text"] == "Milestone A summary"
    assert restored_data["version_count"] == 3

    versions_after = await client.get(f"/api/resumes/{resume_id}/versions", headers=headers)
    latest_version = versions_after.json()["items"][0]
    assert latest_version["version_number"] == 3
    assert "Auto-backup before restoring v2" in latest_version["label"]


@pytest.mark.usefixtures("db_clean")
async def test_editor_and_version_endpoints_enforce_auth_and_ownership(
    client: AsyncClient,
) -> None:
    token_a = await _register_token(client, "owner_a@example.com", "Owner A")
    token_b = await _register_token(client, "other_b@example.com", "Other B")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    created = await client.post("/api/resumes", json={"title": "Private"}, headers=headers_a)
    resume_id = created.json()["id"]
    versions = await client.get(f"/api/resumes/{resume_id}/versions", headers=headers_a)
    version_id = versions.json()["items"][0]["id"]

    # Unauthenticated calls -> 401
    assert (await client.get(f"/api/resumes/{resume_id}/versions")).status_code == 401
    assert (
        await client.post(f"/api/resumes/{resume_id}/versions", json={"label": "Hack"})
    ).status_code == 401
    assert (await client.get(f"/api/resumes/{resume_id}/versions/{version_id}")).status_code == 401
    assert (
        await client.post(f"/api/resumes/{resume_id}/versions/{version_id}/restore", json={})
    ).status_code == 401

    # Cross-user calls -> 404
    assert (
        await client.patch(
            f"/api/resumes/{resume_id}",
            json={"content": created.json()["content"], "expected_revision": 1},
            headers=headers_b,
        )
    ).status_code == 404
    assert (
        await client.get(f"/api/resumes/{resume_id}/versions", headers=headers_b)
    ).status_code == 404
    assert (
        await client.post(
            f"/api/resumes/{resume_id}/versions",
            json={"label": "Intrusion"},
            headers=headers_b,
        )
    ).status_code == 404
    assert (
        await client.get(
            f"/api/resumes/{resume_id}/versions/{version_id}",
            headers=headers_b,
        )
    ).status_code == 404
    assert (
        await client.post(
            f"/api/resumes/{resume_id}/versions/{version_id}/restore",
            json={},
            headers=headers_b,
        )
    ).status_code == 404
