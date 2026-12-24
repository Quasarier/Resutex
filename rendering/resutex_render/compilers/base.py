"""Abstract compiler backend contract."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field


@dataclass(frozen=True, slots=True)
class CompilationOutput:
    """Raw output produced by a sandboxed TeX compiler backend."""

    pdf_bytes: bytes
    compiler: str
    compiler_version: str | None
    passes: int
    duration_ms: int
    warnings: list[str] = field(default_factory=list)
    sanitized_log_excerpt: str | None = None


class CompilerBackend(ABC):
    """Interface allowing XeLaTeX (primary) and Tectonic (optional) behind one contract."""

    name: str

    @abstractmethod
    def is_available(self) -> bool:
        """Return True if the compiler executable is installed and accessible."""

    @abstractmethod
    def get_version(self) -> str | None:
        """Return a short compiler version string if available."""

    @abstractmethod
    def compile(
        self,
        tex_source: str,
        *,
        timeout_seconds: float = 20.0,
        max_output_bytes: int = 10 * 1024 * 1024,
    ) -> CompilationOutput:
        """Compile generated LaTeX source inside an isolated temporary workspace."""
