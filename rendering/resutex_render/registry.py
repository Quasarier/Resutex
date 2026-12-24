"""Canonical template registry and curated local font metadata loader."""

from __future__ import annotations

import json
import os
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from resutex_render.schemas import FontFamilyId, RenderError, RenderErrorCode, TemplateId


@dataclass(frozen=True, slots=True)
class FontSpec:
    """Curated open-source font configuration shared between Docker and XeLaTeX."""

    id: FontFamilyId
    label: str
    category: str
    tex_family: str
    fallback_family: str
    license_name: str
    license_spdx: str
    attribution: str
    package_source: str


@dataclass(frozen=True, slots=True)
class TemplateSpec:
    """Template metadata loaded from shared/templates/registry.json."""

    id: TemplateId
    name: str
    category: str
    layout_type: str
    supported_page_sizes: tuple[str, ...]
    default_design: dict[str, Any]
    template_filename: str


CURATED_FONTS: dict[FontFamilyId, FontSpec] = {
    "inter": FontSpec(
        id="inter",
        label="Inter",
        category="sans",
        tex_family="Inter",
        fallback_family="TeX Gyre Heros",
        license_name="SIL Open Font License 1.1",
        license_spdx="OFL-1.1",
        attribution="The Inter Project Authors (Rasmus Andersson)",
        package_source="Debian fonts-inter / pinned rsms/inter release OTF",
    ),
    "source-serif-4": FontSpec(
        id="source-serif-4",
        label="Source Serif 4",
        category="serif",
        tex_family="Source Serif 4",
        fallback_family="Liberation Serif",
        license_name="SIL Open Font License 1.1",
        license_spdx="OFL-1.1",
        attribution="Adobe (Frank Grießhammer)",
        package_source="Pinned adobe-fonts/source-serif release OTF",
    ),
    "ibm-plex-sans": FontSpec(
        id="ibm-plex-sans",
        label="IBM Plex Sans",
        category="sans",
        tex_family="IBM Plex Sans",
        fallback_family="TeX Gyre Heros",
        license_name="SIL Open Font License 1.1",
        license_spdx="OFL-1.1",
        attribution="IBM Corp. (Mike Abbink, Bold Monday)",
        package_source="Pinned IBM/plex @ibm/plex-sans@1.0.0 OTF",
    ),
    "jetbrains-mono": FontSpec(
        id="jetbrains-mono",
        label="JetBrains Mono",
        category="mono",
        tex_family="JetBrains Mono",
        fallback_family="Latin Modern Mono",
        license_name="SIL Open Font License 1.1",
        license_spdx="OFL-1.1",
        attribution="JetBrains s.r.o.",
        package_source="Debian fonts-jetbrains-mono",
    ),
    "liberation-serif": FontSpec(
        id="liberation-serif",
        label="Liberation Serif",
        category="serif",
        tex_family="Liberation Serif",
        fallback_family="Latin Modern Roman",
        license_name="SIL Open Font License 1.1",
        license_spdx="OFL-1.1",
        attribution="Ascender Corp. / Red Hat, Inc.",
        package_source="Debian fonts-liberation",
    ),
    "tex-gyre-heros": FontSpec(
        id="tex-gyre-heros",
        label="TeX Gyre Heros",
        category="sans",
        tex_family="TeX Gyre Heros",
        fallback_family="Latin Modern Sans",
        license_name="GUST Font License (LPPL-compatible)",
        license_spdx="GFL-1.0",
        attribution="Bogusław Jackowski & Janusz M. Nowacki (GUST)",
        package_source="Debian fonts-texgyre",
    ),
}


def resolve_shared_dir(explicit: Path | str | None = None) -> Path:
    """Locate the shared contracts directory without hard-coding host paths."""
    if explicit is not None:
        candidate = Path(explicit).resolve()
        if candidate.is_dir():
            return candidate
        raise RenderError(
            code=RenderErrorCode.INTERNAL_ERROR,
            message="Configured shared directory does not exist.",
        )

    env_dir = os.environ.get("RESUTEX_SHARED_DIR") or os.environ.get("SHARED_DIR")
    if env_dir:
        candidate = Path(env_dir).resolve()
        if candidate.is_dir():
            return candidate

    current = Path(__file__).resolve()
    for parent in current.parents:
        candidate = parent / "shared"
        if (candidate / "templates" / "registry.json").is_file():
            return candidate

    raise RenderError(
        code=RenderErrorCode.INTERNAL_ERROR,
        message="Unable to locate shared template registry directory.",
    )


class TemplateRegistry:
    """Reads and exposes canonical templates and font specs."""

    def __init__(self, shared_dir: Path | str | None = None) -> None:
        self.shared_dir = resolve_shared_dir(shared_dir)
        self.registry_path = self.shared_dir / "templates" / "registry.json"
        self.schema_path = self.shared_dir / "schemas" / "resume.v1.schema.json"

        raw = json.loads(self.registry_path.read_text(encoding="utf-8"))
        self.registry_version: str = str(raw.get("registryVersion", "1.0.0"))
        self.constraints: dict[str, Any] = dict(raw.get("constraints", {}))

        self._templates: dict[str, TemplateSpec] = {}
        for item in raw.get("templates", []):
            tid = str(item["id"])
            self._templates[tid] = TemplateSpec(
                id=tid,  # type: ignore[arg-type]
                name=str(item["name"]),
                category=str(item.get("category", "")),
                layout_type=str(item.get("layoutType", "")),
                supported_page_sizes=tuple(str(s) for s in item.get("supportedPageSizes", ["A4"])),
                default_design=dict(item.get("defaultDesign", {})),
                template_filename=f"{tid}.tex.j2",
            )

    def list_templates(self) -> list[TemplateSpec]:
        return list(self._templates.values())

    def get_template(self, template_id: str) -> TemplateSpec:
        spec = self._templates.get(template_id)
        if spec is None:
            raise RenderError(
                code=RenderErrorCode.TEMPLATE_NOT_FOUND,
                message=f"Unknown template identifier: {template_id}",
                details={"template_id": template_id},
            )
        return spec

    def list_fonts(self) -> list[FontSpec]:
        return list(CURATED_FONTS.values())

    def get_font(self, font_id: str) -> FontSpec:
        fonts_by_str: dict[str, FontSpec] = {str(k): v for k, v in CURATED_FONTS.items()}
        spec = fonts_by_str.get(font_id)
        if spec is None:
            raise RenderError(
                code=RenderErrorCode.FONT_MISSING,
                message=f"Unsupported font family identifier: {font_id}",
                details={"font_id": font_id},
            )
        return spec

    def template_filename(self, template_id: str) -> str:
        return self.get_template(template_id).template_filename

    def load_json_schema(self) -> dict[str, Any]:
        return dict(json.loads(self.schema_path.read_text(encoding="utf-8")))
