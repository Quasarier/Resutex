import json
from pathlib import Path

import pytest
from httpx import AsyncClient

from app.schemas.resume import ResumeDesign

SHARED_FIXTURES = Path(__file__).resolve().parents[2] / "shared" / "fixtures"
EXPECTED_TEMPLATE_IDS = {"classic", "academic", "modern", "minimal", "technical", "compact"}


async def _register_token(client: AsyncClient, email: str, name: str) -> str:
    resp = await client.post(
        "/api/auth/register",
        json={"email": email, "password": "SecurePass1", "full_name": name},
    )
    assert resp.status_code == 201, resp.text
    return str(resp.json()["access_token"])


async def test_list_templates_returns_six_distinct_designs(client: AsyncClient) -> None:
    response = await client.get("/api/templates")
    assert response.status_code == 200
    body = response.json()

    assert body["registryVersion"] == "1.0.0"
    assert len(body["fonts"]) == 6

    templates = body["templates"]
    assert len(templates) == 6
    assert {t["id"] for t in templates} == EXPECTED_TEMPLATE_IDS
    assert len({t["layoutType"] for t in templates}) == 6

    for template in templates:
        design = ResumeDesign.model_validate(template["defaultDesign"])
        assert design.templateId == template["id"]


async def test_list_templates_category_filter_and_get_single(client: AsyncClient) -> None:
    filtered = await client.get("/api/templates?category=Academic")
    assert filtered.status_code == 200
    items = filtered.json()["templates"]
    assert [t["id"] for t in items] == ["academic"]

    single = await client.get("/api/templates/technical")
    assert single.status_code == 200
    assert single.json()["name"] == "Technical"
    assert single.json()["defaultDesign"]["templateId"] == "technical"

    missing = await client.get("/api/templates/does-not-exist")
    assert missing.status_code == 404


@pytest.mark.usefixtures("db_clean")
async def test_create_resume_applies_template_defaults_and_rejects_unknown(
    client: AsyncClient,
) -> None:
    token = await _register_token(client, "tpl@example.com", "Template User")
    headers = {"Authorization": f"Bearer {token}"}

    bad = await client.post(
        "/api/resumes",
        json={"title": "Invalid Template", "template_id": "rainbow"},
        headers=headers,
    )
    assert bad.status_code == 422

    created = await client.post(
        "/api/resumes",
        json={"title": "Academic CV", "template_id": "academic"},
        headers=headers,
    )
    assert created.status_code == 201
    data = created.json()
    assert data["template_id"] == "academic"
    assert data["design"]["templateId"] == "academic"
    assert data["design"]["fontFamily"] == "liberation-serif"
    assert data["design"]["dateFormat"] == "year_only"


@pytest.mark.usefixtures("db_clean")
async def test_switch_template_and_customize_design_preserves_content_and_persists(
    client: AsyncClient,
) -> None:
    token = await _register_token(client, "design@example.com", "Design User")
    headers = {"Authorization": f"Bearer {token}"}

    created = await client.post(
        "/api/resumes",
        json={"title": "Custom Design CV", "template_id": "classic"},
        headers=headers,
    )
    resume_id = created.json()["id"]
    complete = json.loads((SHARED_FIXTURES / "valid_complete.json").read_text("utf-8"))

    # Persist complete 12-section content with Classic template
    saved_content = await client.patch(
        f"/api/resumes/{resume_id}",
        json={"content": complete["content"], "expected_revision": 1},
        headers=headers,
    )
    assert saved_content.status_code == 200

    # Switch to Modern with full custom design overrides
    custom_design = {
        **saved_content.json()["design"],
        "templateId": "modern",
        "fontFamily": "ibm-plex-sans",
        "fontSizePt": 9.5,
        "headingScale": 1.35,
        "lineSpacing": 1.25,
        "sectionSpacingPt": 14,
        "marginsMm": {"top": 14, "right": 16, "bottom": 14, "left": 16},
        "primaryColor": "#111827",
        "accentColor": "#0F766E",
        "textColor": "#334155",
        "headingStyle": "left_bar",
        "density": "comfortable",
        "dateFormat": "iso",
        "locationFormat": "below",
        "hiddenSections": ["internships"],
    }

    switched = await client.patch(
        f"/api/resumes/{resume_id}",
        json={"design": custom_design, "expected_revision": 2},
        headers=headers,
    )
    assert switched.status_code == 200
    assert switched.json()["revision"] == 3

    reloaded = await client.get(f"/api/resumes/{resume_id}", headers=headers)
    assert reloaded.status_code == 200
    body = reloaded.json()
    assert body["content"] == complete["content"]
    assert body["design"] == custom_design
    assert body["template_id"] == "modern"


@pytest.mark.usefixtures("db_clean")
async def test_invalid_design_customizations_rejected_without_mutation(
    client: AsyncClient,
) -> None:
    token = await _register_token(client, "bad_design@example.com", "Bad Design User")
    headers = {"Authorization": f"Bearer {token}"}

    created = await client.post("/api/resumes", json={"title": "Safe CV"}, headers=headers)
    resume_id = created.json()["id"]
    original_design = created.json()["design"]

    bad_design = {
        **original_design,
        "accentColor": "not-hex",
        "marginsMm": {"top": 40, "right": 15, "bottom": 15, "left": 15},
        "density": "ultra",
    }
    resp = await client.patch(
        f"/api/resumes/{resume_id}",
        json={"design": bad_design, "expected_revision": 1},
        headers=headers,
    )
    assert resp.status_code == 422

    still_valid = await client.get(f"/api/resumes/{resume_id}", headers=headers)
    assert still_valid.json()["revision"] == 1
    assert still_valid.json()["design"] == original_design
