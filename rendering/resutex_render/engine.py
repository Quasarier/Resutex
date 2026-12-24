"""High-level rendering pipeline orchestrator compatible with async workers."""

from __future__ import annotations

import time
from collections.abc import Mapping

from resutex_render.compilers.base import CompilerBackend
from resutex_render.compilers.tectonic import TectonicBackend
from resutex_render.compilers.xelatex import XeLaTeXBackend
from resutex_render.generator import LatexGenerator
from resutex_render.normalizer import normalize_resume
from resutex_render.registry import TemplateRegistry
from resutex_render.schemas import (
    CompilerName,
    RenderDiagnostics,
    RenderError,
    RenderErrorCode,
    RenderRequest,
    RenderResult,
)
from resutex_render.validator import PDFValidator


class RenderingEngine:
    """Orchestrates Validate -> Normalize -> Generate -> Compile -> Validate PDF."""

    def __init__(
        self,
        *,
        registry: TemplateRegistry | None = None,
        generator: LatexGenerator | None = None,
        validator: PDFValidator | None = None,
        compilers: Mapping[str, CompilerBackend] | None = None,
    ) -> None:
        self.registry = registry or TemplateRegistry()
        self.generator = generator or LatexGenerator()
        self.validator = validator or PDFValidator()
        self.compilers: dict[str, CompilerBackend] = (
            dict(compilers)
            if compilers is not None
            else {
                "xelatex": XeLaTeXBackend(),
                "tectonic": TectonicBackend(),
            }
        )

    def get_compiler(self, name: CompilerName | str) -> CompilerBackend:
        backend = self.compilers.get(name)
        if backend is None:
            raise RenderError(
                code=RenderErrorCode.COMPILER_UNAVAILABLE,
                message=f"Unsupported compiler backend: {name}",
                details={"compiler": name},
            )
        return backend

    def render_tex_only(self, request: RenderRequest) -> str:
        """Generate escaped XeLaTeX source without invoking the compiler binary."""
        design = request.effective_design()
        normalized = normalize_resume(request.content, design, self.registry)
        return self.generator.generate(normalized, strict_fonts=request.strict_fonts)

    def render(self, request: RenderRequest) -> RenderResult:
        """Execute full isolated rendering pipeline and return a validated PDF artifact."""
        total_start = time.monotonic()
        design = request.effective_design()
        normalized = normalize_resume(request.content, design, self.registry)
        tex_source = self.generator.generate(normalized, strict_fonts=request.strict_fonts)

        backend = self.get_compiler(request.compiler)
        compiled = backend.compile(
            tex_source,
            timeout_seconds=request.timeout_seconds,
            max_output_bytes=request.max_pdf_bytes,
        )

        # Sparse/blank resumes (no name or section text) still render valid placeholder text.
        validated = self.validator.validate(
            compiled.pdf_bytes,
            expected_tokens=normalized.expected_text_tokens,
            expected_page_size=design.pageSize,
            max_pages=request.max_pages,
            min_size_bytes=request.min_pdf_bytes,
            max_size_bytes=request.max_pdf_bytes,
            require_non_empty_text=True,
        )

        total_duration_ms = int((time.monotonic() - total_start) * 1000)
        diagnostics = RenderDiagnostics(
            compiler=compiled.compiler,
            compiler_version=compiled.compiler_version,
            passes=compiled.passes,
            warnings=compiled.warnings,
            sanitized_log_excerpt=compiled.sanitized_log_excerpt,
            fonts_embedded=validated.fonts_embedded,
            extracted_char_count=validated.extracted_char_count,
            matched_expected_tokens=validated.matched_expected_tokens,
        )

        return RenderResult(
            pdf_bytes=compiled.pdf_bytes,
            sha256=validated.sha256,
            page_count=validated.page_count,
            size_bytes=validated.size_bytes,
            duration_ms=total_duration_ms,
            compiler=compiled.compiler,
            template_id=design.templateId,
            template_version=self.registry.registry_version,
            page_size=design.pageSize,
            diagnostics=diagnostics,
            tex_source=tex_source if request.include_tex_source else None,
            metadata=request.metadata,
        )
