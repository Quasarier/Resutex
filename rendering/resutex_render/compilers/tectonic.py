"""Optional Tectonic compiler adapter (offline cached mode only; evaluation only)."""

from __future__ import annotations

import os
import shutil
import subprocess
import tempfile
import time
from pathlib import Path

from resutex_render.compilers.base import CompilationOutput, CompilerBackend
from resutex_render.compilers.xelatex import build_sanitized_env
from resutex_render.diagnostics import classify_compilation_failure
from resutex_render.schemas import RenderDiagnostics, RenderError, RenderErrorCode


class TectonicBackend(CompilerBackend):
    """Minimal optional Tectonic adapter enforcing --only-cached and --untrusted."""

    name = "tectonic"

    def __init__(self, *, executable: str | None = None, cache_dir: Path | str | None = None):
        self._explicit_executable = executable
        self._cache_dir = Path(cache_dir) if cache_dir is not None else None

    def _resolve_executable(self) -> str | None:
        if self._explicit_executable:
            return shutil.which(self._explicit_executable)
        return shutil.which("tectonic")

    def is_available(self) -> bool:
        return self._resolve_executable() is not None

    def get_version(self) -> str | None:
        exe = self._resolve_executable()
        if exe is None:
            return None
        try:
            proc = subprocess.run(
                [exe, "--version"],
                capture_output=True,
                text=True,
                timeout=5,
                check=False,
                env={"PATH": os.environ.get("PATH", ""), "LC_ALL": "C.UTF-8"},
            )
            return (proc.stdout or proc.stderr).strip() or None
        except (OSError, subprocess.SubprocessError):
            return None

    def build_command(self, exe: str, work_dir: Path, tex_path: Path) -> list[str]:
        """Always run offline (--only-cached) and untrusted (--untrusted)."""
        return [
            exe,
            "-X",
            "compile",
            "--only-cached",
            "--untrusted",
            "--outdir",
            str(work_dir),
            str(tex_path),
        ]

    def compile(
        self,
        tex_source: str,
        *,
        timeout_seconds: float = 20.0,
        max_output_bytes: int = 10 * 1024 * 1024,
    ) -> CompilationOutput:
        exe = self._resolve_executable()
        if exe is None:
            raise RenderError(
                code=RenderErrorCode.COMPILER_UNAVAILABLE,
                message=(
                    "Optional Tectonic compiler backend is not installed. "
                    "Use the primary XeLaTeX backend."
                ),
            )

        start = time.monotonic()
        version = self.get_version()
        with tempfile.TemporaryDirectory(prefix="resutex_tectonic_") as tmp_str:
            work_dir = Path(tmp_str)
            tex_path = work_dir / "resume.tex"
            pdf_path = work_dir / "resume.pdf"
            tex_path.write_text(tex_source, encoding="utf-8")

            env = build_sanitized_env(work_dir, path_value=os.environ.get("PATH"))
            if self._cache_dir is not None and self._cache_dir.is_dir():
                env["XDG_CACHE_HOME"] = str(self._cache_dir)

            cmd = self.build_command(exe, work_dir, tex_path)
            try:
                proc = subprocess.run(
                    cmd,
                    cwd=str(work_dir),
                    env=env,
                    stdin=subprocess.DEVNULL,
                    capture_output=True,
                    text=True,
                    encoding="utf-8",
                    errors="replace",
                    timeout=timeout_seconds,
                    check=False,
                )
            except subprocess.TimeoutExpired as exc:
                duration_ms = int((time.monotonic() - start) * 1000)
                raise RenderError(
                    code=RenderErrorCode.TIMEOUT,
                    message="Tectonic compilation exceeded the allowed execution time limit.",
                    diagnostics=RenderDiagnostics(
                        compiler=self.name,
                        compiler_version=version,
                        passes=1,
                    ),
                    duration_ms=duration_ms,
                ) from exc

            duration_ms = int((time.monotonic() - start) * 1000)
            if proc.returncode != 0:
                code, msg, warnings, excerpt = classify_compilation_failure(
                    proc.stdout or "",
                    proc.stderr or "",
                    "",
                    returncode=proc.returncode,
                    work_dir=work_dir,
                )
                raise RenderError(
                    code=code,
                    message=msg,
                    details={"exit_code": proc.returncode},
                    diagnostics=RenderDiagnostics(
                        compiler=self.name,
                        compiler_version=version,
                        passes=1,
                        warnings=warnings,
                        sanitized_log_excerpt=excerpt or None,
                    ),
                    duration_ms=duration_ms,
                )

            if not pdf_path.is_file():
                raise RenderError(
                    code=RenderErrorCode.OUTPUT_MISSING,
                    message="Tectonic completed without producing a PDF file.",
                    duration_ms=duration_ms,
                )

            pdf_bytes = pdf_path.read_bytes()
            if len(pdf_bytes) > max_output_bytes:
                raise RenderError(
                    code=RenderErrorCode.PDF_INVALID,
                    message="Compiled PDF exceeds the maximum allowed artifact size.",
                    duration_ms=duration_ms,
                )

            return CompilationOutput(
                pdf_bytes=pdf_bytes,
                compiler=self.name,
                compiler_version=version,
                passes=1,
                duration_ms=duration_ms,
            )
