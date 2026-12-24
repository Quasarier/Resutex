"""Schema parity tests verifying rendering models match shared resume.v1 contracts."""

from __future__ import annotations

import json
from pathlib import Path

import jsonschema
import pytest
from pydantic import ValidationError

from resutex_render.registry import TemplateRegistry
from resutex_render.schemas import RenderError, RenderErrorCode, RenderRequest, ResumeDocumentV1

REPO_ROOT = Path(__file__).resolve().parents[2]
SHARED_FIXTURES = REPO_ROOT / "shared" / "fixtures"


def test_valid_shared_fixtures_pass_jsonschema_and_pydantic() -> None:
    registry = TemplateRegistry()
    schema = registry.load_json_schema()

    valid_files = sorted(SHARED_FIXTURES.glob("valid_*.json"))
    assert len(valid_files) >= 3

    for fixture in valid_files:
        payload = json.loads(fixture.read_text(encoding="utf-8"))
        jsonschema.validate(instance=payload, schema=schema)
        doc = ResumeDocumentV1.model_validate(payload)
        req = RenderRequest.from_document_dict(payload)
        assert doc.schemaVersion == "1.0.0"
        assert req.effective_design().templateId == doc.design.templateId


def test_invalid_shared_fixtures_rejected_by_pydantic() -> None:
    invalid_files = sorted(SHARED_FIXTURES.glob("invalid_*.json"))
    assert len(invalid_files) >= 4

    for fixture in invalid_files:
        payload = json.loads(fixture.read_text(encoding="utf-8"))
        with pytest.raises(ValidationError):
            ResumeDocumentV1.model_validate(payload)
        with pytest.raises(RenderError) as exc_info:
            RenderRequest.from_document_dict(payload)
        assert exc_info.value.code == RenderErrorCode.VALIDATION_ERROR


def test_registry_loads_all_six_templates_and_fonts() -> None:
    registry = TemplateRegistry()
    template_ids = {t.id for t in registry.list_templates()}
    font_ids = {f.id for f in registry.list_fonts()}
    assert template_ids == {"classic", "academic", "modern", "minimal", "technical", "compact"}
    assert font_ids == {
        "inter",
        "source-serif-4",
        "ibm-plex-sans",
        "jetbrains-mono",
        "liberation-serif",
        "tex-gyre-heros",
    }
    with pytest.raises(RenderError) as exc_info:
        registry.get_template("nonexistent")
    assert exc_info.value.code == RenderErrorCode.TEMPLATE_NOT_FOUND
