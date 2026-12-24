from typing import Literal

from pydantic import BaseModel, ConfigDict

from app.schemas.resume import (
    ContentDensity,
    DateFormat,
    HeadingStyle,
    LocationFormat,
    ResumeDesign,
    TemplateId,
)


class FontOption(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    label: str
    category: Literal["sans", "serif", "mono"]
    cssStack: str  # noqa: N815
    description: str


class NumericRange(BaseModel):
    model_config = ConfigDict(extra="forbid")

    min: float
    max: float


class DesignConstraints(BaseModel):
    model_config = ConfigDict(extra="forbid")

    fontSizePt: NumericRange  # noqa: N815
    headingScale: NumericRange  # noqa: N815
    lineSpacing: NumericRange  # noqa: N815
    sectionSpacingPt: NumericRange  # noqa: N815
    marginsMm: NumericRange  # noqa: N815
    pageSizes: list[Literal["A4", "Letter"]]  # noqa: N815
    headingStyles: list[HeadingStyle]  # noqa: N815
    densities: list[ContentDensity]
    dateFormats: list[DateFormat]  # noqa: N815
    locationFormats: list[LocationFormat]  # noqa: N815


class TemplateMetadata(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: TemplateId
    name: str
    tagline: str
    description: str
    category: str
    layoutType: str  # noqa: N815
    supportedPageSizes: list[Literal["A4", "Letter"]]  # noqa: N815
    recommendedFor: list[str]  # noqa: N815
    supportedSettings: list[str]  # noqa: N815
    defaultDesign: ResumeDesign  # noqa: N815


class TemplateRegistryResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    registryVersion: str  # noqa: N815
    fonts: list[FontOption]
    constraints: DesignConstraints
    templates: list[TemplateMetadata]
