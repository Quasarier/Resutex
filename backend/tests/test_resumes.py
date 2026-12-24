import pytest
from httpx import AsyncClient


async def _register_token(client: AsyncClient, email: str, name: str) -> str:
    resp = await client.post(
        "/api/auth/register",
        json={"email": email, "password": "SecurePass1", "full_name": name},
    )
    assert resp.status_code == 201, resp.text
    return str(resp.json()["access_token"])


@pytest.mark.usefixtures("db_clean")
async def test_resumes_require_authentication(client: AsyncClient) -> None:
    fake_id = "11111111-1111-1111-1111-111111111111"
    assert (await client.get("/api/resumes")).status_code == 401
    assert (await client.post("/api/resumes", json={"title": "Test"})).status_code == 401
    assert (await client.get(f"/api/resumes/{fake_id}")).status_code == 401
    assert (
        await client.patch(f"/api/resumes/{fake_id}", json={"title": "Nope"})
    ).status_code == 401
    assert (await client.post(f"/api/resumes/{fake_id}/duplicate")).status_code == 401
    assert (await client.delete(f"/api/resumes/{fake_id}")).status_code == 401


@pytest.mark.usefixtures("db_clean")
async def test_resume_crud_stats_and_filtering(client: AsyncClient) -> None:
    token = await _register_token(client, "owner@example.com", "Owner")
    headers = {"Authorization": f"Bearer {token}"}

    # Empty dashboard stats
    empty = await client.get("/api/resumes", headers=headers)
    assert empty.status_code == 200
    assert empty.json()["items"] == []
    assert empty.json()["stats"]["total_resumes"] == 0
    assert empty.json()["stats"]["last_modified_at"] is None

    # Create two resumes
    c1 = await client.post(
        "/api/resumes",
        json={"title": "Backend Engineer", "status": "active", "template_id": "technical"},
        headers=headers,
    )
    assert c1.status_code == 201
    r1 = c1.json()
    assert r1["schema_version"] == "1.0.0"
    assert r1["version_count"] == 1
    assert r1["revision"] == 1
    assert r1["template_id"] == "technical"

    c2 = await client.post(
        "/api/resumes",
        json={"title": "Product Lead", "status": "draft"},
        headers=headers,
    )
    assert c2.status_code == 201
    r2 = c2.json()

    # List & stats reflect real DB rows
    listed = await client.get("/api/resumes", headers=headers)
    assert listed.status_code == 200
    stats = listed.json()["stats"]
    assert stats["total_resumes"] == 2
    assert stats["active_count"] == 1
    assert stats["draft_count"] == 1
    assert stats["archived_count"] == 0
    assert stats["last_modified_at"] is not None

    # Filter & search
    filtered = await client.get("/api/resumes?status=active&search=backend", headers=headers)
    assert filtered.status_code == 200
    assert [item["id"] for item in filtered.json()["items"]] == [r1["id"]]

    # Update metadata increments revision
    upd = await client.patch(
        f"/api/resumes/{r2['id']}",
        json={"title": "Principal Product Lead", "status": "archived"},
        headers=headers,
    )
    assert upd.status_code == 200
    assert upd.json()["title"] == "Principal Product Lead"
    assert upd.json()["status"] == "archived"
    assert upd.json()["revision"] == 2

    # Duplicate creates independent draft copy with snapshot
    dup = await client.post(f"/api/resumes/{r1['id']}/duplicate", headers=headers)
    assert dup.status_code == 201
    dup_data = dup.json()
    assert dup_data["id"] != r1["id"]
    assert dup_data["title"] == "Backend Engineer (Copy)"
    assert dup_data["status"] == "draft"
    assert dup_data["version_count"] == 1

    # Delete removes record
    deleted = await client.delete(f"/api/resumes/{dup_data['id']}", headers=headers)
    assert deleted.status_code == 204
    after_del = await client.get(f"/api/resumes/{dup_data['id']}", headers=headers)
    assert after_del.status_code == 404


@pytest.mark.usefixtures("db_clean")
async def test_cross_user_access_prevented(client: AsyncClient) -> None:
    token_a = await _register_token(client, "usera@example.com", "User A")
    token_b = await _register_token(client, "userb@example.com", "User B")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    created = await client.post(
        "/api/resumes",
        json={"title": "User A Private Resume", "status": "active"},
        headers=headers_a,
    )
    assert created.status_code == 201
    resume_a_id = created.json()["id"]

    # User B list must be empty and stats zeroed
    list_b = await client.get("/api/resumes", headers=headers_b)
    assert list_b.status_code == 200
    assert list_b.json()["items"] == []
    assert list_b.json()["stats"]["total_resumes"] == 0

    # User B cannot read, modify, duplicate, or delete User A's resume
    assert (await client.get(f"/api/resumes/{resume_a_id}", headers=headers_b)).status_code == 404
    assert (
        await client.patch(
            f"/api/resumes/{resume_a_id}",
            json={"title": "Hacked"},
            headers=headers_b,
        )
    ).status_code == 404
    assert (
        await client.post(f"/api/resumes/{resume_a_id}/duplicate", headers=headers_b)
    ).status_code == 404
    assert (
        await client.delete(f"/api/resumes/{resume_a_id}", headers=headers_b)
    ).status_code == 404

    # User A's resume remains completely unchanged
    still_a = await client.get(f"/api/resumes/{resume_a_id}", headers=headers_a)
    assert still_a.status_code == 200
    assert still_a.json()["title"] == "User A Private Resume"
