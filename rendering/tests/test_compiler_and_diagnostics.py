"""Mocked compiler security, env sanitization, timeout, and diagnostics tests."""

from __future__ import annotations

import subprocess
from pathlib import Path
from typing import Any

import pytest

from resutex_render.compilers.tectonic import TectonicBackend
from resutex_render.compilers.xelatex import XeLaTeXBackend, build_sanitized_env
from resutex_render.diagnostics import classify_compilation_failure, sanitize_log
from resutex_render.schemas import RenderError, RenderErrorCode


def test_build_sanitized_env_strips_secrets(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("DATABASE_URL", "postgresql://secret")
    monkeypatch.setenv("JWT_SECRET_KEY", "super-secret-jwt")
    monkeypatch.setenv("OPENAI_API_KEY", "sk-secret-key")

    env = build_sanitized_env(tmp_path, texmf_cnf_dir=tmp_path)
    assert "DATABASE_URL" not in env
    assert "JWT_SECRET_KEY" not in env
    assert "OPENAI_API_KEY" not in env
    assert env["HOME"] == str(tmp_path)
    assert env["SOURCE_DATE_EPOCH"] == "0"
    assert env["FORCE_SOURCE_DATE"] == "1"
    assert env["TEXMFCNF"] == f"{tmp_path}:"
    assert Path(env["XDG_CACHE_HOME"]).is_dir()


def test_xelatex_command_disables_shell_escape(tmp_path: Path) -> None:
    backend = XeLaTeXBackend()
    cmd = backend.build_command("/usr/bin/xelatex", tmp_path, tmp_path / "resume.tex")
    assert "-no-shell-escape" in cmd
    assert "-interaction=nonstopmode" in cmd
    assert "-halt-on-error" in cmd
    assert "-output-directory=." in cmd
    assert cmd[-1] == "resume.tex"


def test_sanitize_log_redacts_host_paths() -> None:
    raw = (
        "Error in /tmp/resutex_compile_abc123/resume.tex:12\n"
        "Cannot read /etc/passwd or /home/renderer/.secret\n"
        r"Host path C:\Users\dev\secret.env"
    )
    sanitized = sanitize_log(raw, work_dir=Path("/tmp/resutex_compile_abc123"))
    assert "/tmp/resutex_compile_abc123" not in sanitized
    assert "/etc/passwd" not in sanitized
    assert "/home/renderer" not in sanitized
    assert r"C:\Users\dev" not in sanitized


def test_classify_font_missing_and_timeout() -> None:
    code, msg, _, _ = classify_compilation_failure(
        "",
        "",
        '! Package fontspec Error: The font "NoSuchFont" cannot be found.',
        returncode=1,
    )
    assert code == RenderErrorCode.FONT_MISSING
    assert "font" in msg.lower()

    code_t, _, _, _ = classify_compilation_failure(
        "", "", "still running", returncode=-1, timed_out=True
    )
    assert code_t == RenderErrorCode.TIMEOUT


def test_xelatex_timeout_and_temp_cleanup(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    created_dirs: list[Path] = []

    def _fake_which(name: str) -> str:
        return "/usr/bin/xelatex"

    def _fake_run(cmd: list[str], **kwargs: Any) -> subprocess.CompletedProcess[str]:
        if "--version" in cmd:
            return subprocess.CompletedProcess(cmd, 0, stdout="XeTeX 3.14159", stderr="")
        cwd = Path(kwargs["cwd"])
        created_dirs.append(cwd)
        assert "DATABASE_URL" not in kwargs["env"]
        raise subprocess.TimeoutExpired(cmd, timeout=kwargs["timeout"])

    monkeypatch.setenv("DATABASE_URL", "postgresql://do-not-leak")
    monkeypatch.setattr("resutex_render.compilers.xelatex.shutil.which", _fake_which)
    monkeypatch.setattr("resutex_render.compilers.xelatex.subprocess.run", _fake_run)

    backend = XeLaTeXBackend(executable="xelatex", texmf_cnf_dir=tmp_path)
    with pytest.raises(RenderError) as exc_info:
        backend.compile(
            r"\documentclass{article}\begin{document}x\end{document}", timeout_seconds=1.0
        )
    assert exc_info.value.code == RenderErrorCode.TIMEOUT
    assert len(created_dirs) == 1
    assert not created_dirs[0].exists()


def test_tectonic_backend_uses_offline_untrusted_flags(tmp_path: Path) -> None:
    backend = TectonicBackend()
    cmd = backend.build_command("/usr/bin/tectonic", tmp_path, tmp_path / "resume.tex")
    assert "--only-cached" in cmd
    assert "--untrusted" in cmd
