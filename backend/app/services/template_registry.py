import json
from functools import lru_cache

from fastapi import HTTPException, status

from app.core.config import get_settings
from app.schemas.resume import ResumeDesign
from app.schemas.template import TemplateMetadata, TemplateRegistryResponse


@lru_cache(maxsize=1)
def get_template_registry() -> TemplateRegistryResponse:
    """Load and validate the shared template registry from shared/templates/registry.json."""
    settings = get_settings()
    registry_path = settings.shared_dir / "templates" / "registry.json"
    if not registry_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Template registry file is unavailable.",
        )

    raw = json.loads(registry_path.read_text(encoding="utf-8"))
    return TemplateRegistryResponse.model_validate(raw)


def list_templates(category: str | None = None) -> TemplateRegistryResponse:
    """Return the template registry, optionally filtered by category."""
    registry = get_template_registry()
    if category is None or not category.strip():
        return registry

    needle = category.strip().lower()
    filtered = [t for t in registry.templates if t.category.lower() == needle]
    return TemplateRegistryResponse(
        registryVersion=registry.registryVersion,
        fonts=registry.fonts,
        constraints=registry.constraints,
        templates=filtered,
    )


def get_template(template_id: str) -> TemplateMetadata:
    """Look up a single template by ID or raise 404."""
    registry = get_template_registry()
    for template in registry.templates:
        if template.id == template_id:
            return template
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Template '{template_id}' not found.",
    )


def get_template_default_design(template_id: str) -> ResumeDesign:
    """Return a deep copy of a registered template's default ResumeDesign."""
    return get_template(template_id).defaultDesign.model_copy(deep=True)
