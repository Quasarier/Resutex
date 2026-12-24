"""Resutex isolated LaTeX rendering engine."""

from resutex_render.engine import RenderingEngine
from resutex_render.escaper import escape_latex, escape_latex_url, sanitize_hex_color, validate_url
from resutex_render.registry import FontSpec, TemplateRegistry
from resutex_render.schemas import (
    RenderDiagnostics,
    RenderError,
    RenderErrorCode,
    RenderMetadata,
    RenderRequest,
    RenderResult,
    ResumeContent,
    ResumeDesign,
    ResumeDocumentV1,
    TemplateId,
)
from resutex_render.validator import PDFValidationResult, PDFValidator

__all__ = [
    "FontSpec",
    "PDFValidationResult",
    "PDFValidator",
    "RenderDiagnostics",
    "RenderError",
    "RenderErrorCode",
    "RenderMetadata",
    "RenderRequest",
    "RenderResult",
    "RenderingEngine",
    "ResumeContent",
    "ResumeDesign",
    "ResumeDocumentV1",
    "TemplateId",
    "TemplateRegistry",
    "escape_latex",
    "escape_latex_url",
    "sanitize_hex_color",
    "validate_url",
]

__version__ = "0.1.0"
