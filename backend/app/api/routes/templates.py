from typing import Annotated

from fastapi import APIRouter, Query

from app.schemas.template import TemplateMetadata, TemplateRegistryResponse
from app.services.template_registry import get_template, list_templates

router = APIRouter(prefix="/templates", tags=["templates"])


@router.get("", response_model=TemplateRegistryResponse)
async def get_templates(
    category: Annotated[str | None, Query(max_length=64)] = None,
) -> TemplateRegistryResponse:
    """Return registered resume templates, font catalog, and design constraints."""
    return list_templates(category=category)


@router.get("/{template_id}", response_model=TemplateMetadata)
async def get_template_by_id(template_id: str) -> TemplateMetadata:
    """Return metadata and default design settings for a single template."""
    return get_template(template_id)
