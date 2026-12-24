import json
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator
from pydantic import ValidationError

from app.schemas.resume import ResumeDocumentV1

SHARED_DIR = Path(__file__).resolve().parents[2] / "shared"
SCHEMA_PATH = SHARED_DIR / "schemas" / "resume.v1.schema.json"
FIXTURES_DIR = SHARED_DIR / "fixtures"


def _load_validator() -> Draft202012Validator:
    schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
    Draft202012Validator.check_schema(schema)
    return Draft202012Validator(schema)


VALID_FIXTURES = sorted(FIXTURES_DIR.glob("valid_*.json"))
INVALID_FIXTURES = sorted(FIXTURES_DIR.glob("invalid_*.json"))


def test_fixtures_exist() -> None:
    assert len(VALID_FIXTURES) >= 2
    assert len(INVALID_FIXTURES) >= 3


@pytest.mark.parametrize("fixture_path", VALID_FIXTURES, ids=lambda p: p.name)
def test_valid_fixtures_pass_json_schema_and_pydantic(fixture_path: Path) -> None:
    payload = json.loads(fixture_path.read_text(encoding="utf-8"))
    validator = _load_validator()

    validator.validate(payload)
    parsed = ResumeDocumentV1.model_validate(payload)
    assert parsed.schemaVersion == "1.0.0"


@pytest.mark.parametrize("fixture_path", INVALID_FIXTURES, ids=lambda p: p.name)
def test_invalid_fixtures_fail_json_schema_and_pydantic(fixture_path: Path) -> None:
    payload = json.loads(fixture_path.read_text(encoding="utf-8"))
    validator = _load_validator()

    assert not validator.is_valid(payload), (
        f"Expected JSON Schema rejection for {fixture_path.name}"
    )
    with pytest.raises(ValidationError):
        ResumeDocumentV1.model_validate(payload)
