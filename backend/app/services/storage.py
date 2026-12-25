"""Artifact storage abstraction with strict path-traversal protection."""

from __future__ import annotations

import os
import re
import tempfile
from pathlib import Path
from typing import Protocol

from app.core.config import Settings, get_settings

_SAFE_KEY_RE = re.compile(r"^[a-zA-Z0-9][a-zA-Z0-9._/-]*$")


def validate_storage_key(key: str) -> str:
    """Reject traversal, leading slashes, backslashes, or unsafe characters."""
    cleaned = key.strip()
    if (
        not cleaned
        or cleaned.startswith("/")
        or "\\" in cleaned
        or ".." in cleaned.split("/")
        or not _SAFE_KEY_RE.fullmatch(cleaned)
    ):
        raise ValueError(f"Invalid artifact storage key: {key!r}")
    return cleaned


class ArtifactStorage(Protocol):
    """Storage interface allowing LocalFileStorage in dev and S3/R2 in production."""

    def put_bytes(self, key: str, data: bytes) -> None: ...

    def get_bytes(self, key: str) -> bytes: ...

    def exists(self, key: str) -> bool: ...

    def delete(self, key: str) -> None: ...


class LocalFileStorage:
    """Local filesystem artifact store using atomic temp-file replacement."""

    def __init__(self, base_dir: str | Path) -> None:
        self.base_dir = Path(base_dir).resolve()

    def _resolve_path(self, key: str) -> Path:
        safe_key = validate_storage_key(key)
        candidate = (self.base_dir / safe_key).resolve()
        if not candidate.is_relative_to(self.base_dir):
            raise ValueError("Storage key escaped configured artifact root.")
        return candidate

    def put_bytes(self, key: str, data: bytes) -> None:
        target = self._resolve_path(key)
        target.parent.mkdir(parents=True, exist_ok=True)
        fd, tmp_name = tempfile.mkstemp(prefix=".tmp_", dir=str(target.parent))
        try:
            with os.fdopen(fd, "wb") as handle:
                handle.write(data)
            os.replace(tmp_name, target)
        except Exception:
            if os.path.exists(tmp_name):
                os.unlink(tmp_name)
            raise

    def get_bytes(self, key: str) -> bytes:
        target = self._resolve_path(key)
        return target.read_bytes()

    def exists(self, key: str) -> bool:
        target = self._resolve_path(key)
        return target.is_file()

    def delete(self, key: str) -> None:
        target = self._resolve_path(key)
        if target.is_file():
            target.unlink()


def get_artifact_storage(settings: Settings | None = None) -> ArtifactStorage:
    cfg = settings or get_settings()
    return LocalFileStorage(cfg.artifact_storage_dir)
