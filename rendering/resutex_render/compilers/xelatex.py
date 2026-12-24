"""Hardened, sandboxed XeLaTeX compiler backend."""

from __future__ import annotations

import math
import os
import shutil
import subprocess
import sys
import tempfile
import time
from collections.abc import Callable
from pathlib import Path
from typing import Any

from resutex_render.compilers.base import CompilationOutput, CompilerBackend
from resutex_render.diagnostics import (
    classify_compilation_failure,
    extract_warnings,
    sanitize_log,
)
from resutex_render.schemas import RenderDiagnostics, RenderError, RenderErrorCode

_resource: Any = None
if sys.platform != "win32":
    import resource as _posix_resource

    _resource = _posix_resource

_MAX_WRITE_FSIZE_BYTES = 25 * 1024 * 1024
_DEFAULT_SAFE_PATH = "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
_RERUN_MARKER = "rerun to get"


def build_sanitized_env(
    work_dir: Path,
    *,
    texmf_cnf_dir: Path | None = None,
    os_font_dir: str | None = None,
    path_value: str | None = None,
) -> dict[str, str]:
    """Construct a minimal subprocess environment with zero inherited application secrets."""
    cache_dir = work_dir / ".cache"
    cache_dir.mkdir(parents=True, exist_ok=True)

    env: dict[str, str] = {
        "PATH": path_value or os.environ.get("PATH") or _DEFAULT_SAFE_PATH,
        "HOME": str(work_dir),
        "TMPDIR": str(work_dir),
        "XDG_CACHE_HOME": str(cache_dir),
        "LC_ALL": "C.UTF-8",
        "SOURCE_DATE_EPOCH": "0",
        "FORCE_SOURCE_DATE": "1",
    }

    if texmf_cnf_dir is not None and texmf_cnf_dir.is_dir():
        # Trailing colon appends default TeX Live search paths after our restricted overrides.
        env["TEXMFCNF"] = f"{texmf_cnf_dir}:"

    if os_font_dir:
        env["OSFONTDIR"] = os_font_dir

    return env


def _make_rlimit_preexec(cpu_seconds: int, fsize_bytes: int) -> Callable[[], None] | None:
    """Create POSIX resource-limit hook for Linux compilation subprocesses."""
    if _resource is None:
        return None

    def _apply_limits() -> None:
        _resource.setrlimit(_resource.RLIMIT_CPU, (cpu_seconds, cpu_seconds))
        _resource.setrlimit(_resource.RLIMIT_FSIZE, (fsize_bytes, fsize_bytes))

    return _apply_limits


def _resolve_texmf_cnf_dir() -> Path | None:
    env_dir = os.environ.get("RESUTEX_TEXMFCNF")
    if env_dir:
        candidate = Path(env_dir)
        if (candidate / "texmf.cnf").is_file():
            return candidate
    for candidate in (
        Path("/etc/resutex/tex"),
        *[(p / "infrastructure" / "tex") for p in Path(__file__).resolve().parents],
    ):
        if (candidate / "texmf.cnf").is_file():
            return candidate
    return None


class XeLaTeXBackend(CompilerBackend):
    """Primary offline XeLaTeX backend with strict sandboxing and sanitized logs."""

    name = "xelatex"

    def __init__(
        self,
        *,
        executable: str | None = None,
        texmf_cnf_dir: Path | str | None = None,
        os_font_dir: str | None = None,
        max_passes: int = 2,
    ) -> None:
        self._explicit_executable = executable
        self._texmf_cnf_dir = (
            Path(texmf_cnf_dir) if texmf_cnf_dir is not None else _resolve_texmf_cnf_dir()
        )
        self._os_font_dir = os_font_dir or os.environ.get("RESUTEX_OSFONTDIR")
        self._max_passes = max(1, min(max_passes, 3))
        self._cached_version: str | None = None

    def _resolve_executable(self) -> str | None:
        if self._explicit_executable:
            return shutil.which(self._explicit_executable) or (
                self._explicit_executable if Path(self._explicit_executable).is_file() else None
            )
        return shutil.which("xelatex")

    def is_available(self) -> bool:
        return self._resolve_executable() is not None

    def get_version(self) -> str | None:
        if self._cached_version is not None:
            return self._cached_version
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
                env={"PATH": os.environ.get("PATH") or _DEFAULT_SAFE_PATH, "LC_ALL": "C.UTF-8"},
            )
            first_line = (proc.stdout or proc.stderr).splitlines()
            if first_line:
                self._cached_version = first_line[0].strip()
                return self._cached_version
        except (OSError, subprocess.SubprocessError):
            return None
        return None

    def build_command(self, exe: str, work_dir: Path, tex_path: Path) -> list[str]:
        """Build locked-down XeLaTeX argv with shell escape disabled.

        Passes relative paths because openin_any=p / openout_any=r strictly forbid
        absolute paths even inside the isolated working directory (cwd=work_dir).
        """
        _ = work_dir
        return [
            exe,
            "-no-shell-escape",
            "-interaction=nonstopmode",
            "-halt-on-error",
            "-file-line-error",
            "-output-directory=.",
            tex_path.name,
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
                message="XeLaTeX compiler executable is not installed in this environment.",
            )

        start = time.monotonic()
        deadline = start + timeout_seconds
        version = self.get_version()

        with tempfile.TemporaryDirectory(prefix="resutex_compile_") as tmp_str:
            work_dir = Path(tmp_str)
            tex_path = work_dir / "resume.tex"
            pdf_path = work_dir / "resume.pdf"
            log_path = work_dir / "resume.log"

            tex_path.write_text(tex_source, encoding="utf-8")
            env = build_sanitized_env(
                work_dir,
                texmf_cnf_dir=self._texmf_cnf_dir,
                os_font_dir=self._os_font_dir,
                path_value=os.environ.get("PATH"),
            )
            cmd = self.build_command(exe, work_dir, tex_path)

            passes = 0
            last_stdout = ""
            last_stderr = ""
            log_text = ""

            for pass_num in range(1, self._max_passes + 1):
                remaining = deadline - time.monotonic()
                if remaining <= 0.1:
                    duration_ms = int((time.monotonic() - start) * 1000)
                    raise RenderError(
                        code=RenderErrorCode.TIMEOUT,
                        message="PDF compilation exceeded the allowed execution time limit.",
                        diagnostics=RenderDiagnostics(
                            compiler=self.name,
                            compiler_version=version,
                            passes=passes,
                            sanitized_log_excerpt=sanitize_log(log_text, work_dir=work_dir) or None,
                        ),
                        duration_ms=duration_ms,
                    )

                passes = pass_num
                cpu_cap = max(1, math.ceil(remaining) + 1)
                preexec = _make_rlimit_preexec(cpu_cap, _MAX_WRITE_FSIZE_BYTES)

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
                        timeout=remaining,
                        check=False,
                        preexec_fn=preexec,
                    )
                except subprocess.TimeoutExpired as exc:
                    duration_ms = int((time.monotonic() - start) * 1000)
                    out_s = (
                        exc.stdout.decode("utf-8", errors="replace")
                        if isinstance(exc.stdout, bytes)
                        else (exc.stdout or "")
                    )
                    err_s = (
                        exc.stderr.decode("utf-8", errors="replace")
                        if isinstance(exc.stderr, bytes)
                        else (exc.stderr or "")
                    )
                    if log_path.is_file():
                        log_text = log_path.read_text(encoding="utf-8", errors="replace")
                    code, msg, warnings, excerpt = classify_compilation_failure(
                        out_s,
                        err_s,
                        log_text,
                        returncode=-1,
                        timed_out=True,
                        work_dir=work_dir,
                    )
                    raise RenderError(
                        code=code,
                        message=msg,
                        diagnostics=RenderDiagnostics(
                            compiler=self.name,
                            compiler_version=version,
                            passes=passes,
                            warnings=warnings,
                            sanitized_log_excerpt=excerpt or None,
                        ),
                        duration_ms=duration_ms,
                    ) from exc
                except OSError as exc:
                    duration_ms = int((time.monotonic() - start) * 1000)
                    raise RenderError(
                        code=RenderErrorCode.INTERNAL_ERROR,
                        message="Failed to launch XeLaTeX compiler process.",
                        details={"reason": type(exc).__name__},
                        duration_ms=duration_ms,
                    ) from exc

                last_stdout = proc.stdout or ""
                last_stderr = proc.stderr or ""
                log_text = (
                    log_path.read_text(encoding="utf-8", errors="replace")
                    if log_path.is_file()
                    else ""
                )

                if proc.returncode != 0:
                    duration_ms = int((time.monotonic() - start) * 1000)
                    code, msg, warnings, excerpt = classify_compilation_failure(
                        last_stdout,
                        last_stderr,
                        log_text,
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
                            passes=passes,
                            warnings=warnings,
                            sanitized_log_excerpt=excerpt or None,
                        ),
                        duration_ms=duration_ms,
                    )

                needs_rerun = _RERUN_MARKER in log_text.lower()
                if not needs_rerun or pass_num == self._max_passes:
                    break

            duration_ms = int((time.monotonic() - start) * 1000)
            warnings = extract_warnings(log_text + "\n" + last_stdout)

            if not pdf_path.is_file():
                raise RenderError(
                    code=RenderErrorCode.OUTPUT_MISSING,
                    message="XeLaTeX completed without producing a PDF file.",
                    diagnostics=RenderDiagnostics(
                        compiler=self.name,
                        compiler_version=version,
                        passes=passes,
                        warnings=warnings,
                        sanitized_log_excerpt=sanitize_log(log_text, work_dir=work_dir) or None,
                    ),
                    duration_ms=duration_ms,
                )

            size = pdf_path.stat().st_size
            if size > max_output_bytes:
                raise RenderError(
                    code=RenderErrorCode.PDF_INVALID,
                    message="Compiled PDF exceeds the maximum allowed artifact size.",
                    details={"size_bytes": size, "max_output_bytes": max_output_bytes},
                    duration_ms=duration_ms,
                )

            pdf_bytes = pdf_path.read_bytes()
            return CompilationOutput(
                pdf_bytes=pdf_bytes,
                compiler=self.name,
                compiler_version=version,
                passes=passes,
                duration_ms=duration_ms,
                warnings=warnings,
                sanitized_log_excerpt=None,
            )
