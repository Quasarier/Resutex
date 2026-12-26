"""Artifact storage abstraction supporting LocalFileStorage (dev) and S3/R2 (prod)."""

from __future__ import annotations

import os
import re
import tempfile
from pathlib import Path
from typing import Any, Protocol

from botocore.exceptions import ClientError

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

    def list_keys(self, prefix: str = "") -> list[str]: ...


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
            os.chmod(tmp_name, 0o644)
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

    def list_keys(self, prefix: str = "") -> list[str]:
        if not self.base_dir.is_dir():
            return []
        clean_prefix = prefix.strip().lstrip("/")
        results: list[str] = []
        for path in self.base_dir.rglob("*"):
            if not path.is_file() or path.name.startswith(".tmp_"):
                continue
            rel = path.relative_to(self.base_dir).as_posix()
            if not clean_prefix or rel.startswith(clean_prefix):
                results.append(rel)
        return sorted(results)


class S3ArtifactStorage:
    """Private S3-compatible artifact storage (Backblaze B2, R2, Supabase, AWS S3, MinIO)."""

    def __init__(
        self,
        *,
        bucket: str,
        endpoint_url: str | None = None,
        region: str = "auto",
        access_key_id: str | None = None,
        secret_access_key: str | None = None,
        key_prefix: str = "",
        client: Any | None = None,
    ) -> None:
        clean_bucket = bucket.strip()
        if not clean_bucket:
            raise ValueError("S3 bucket name must not be empty.")
        self.bucket = clean_bucket
        self.key_prefix = key_prefix.strip().strip("/")
        if client is not None:
            self._client = client
        else:
            import boto3
            from botocore.config import Config

            config_kwargs: dict[str, Any] = {
                "signature_version": "s3v4",
                "request_checksum_calculation": "when_required",
                "response_checksum_validation": "when_required",
            }
            if endpoint_url:
                config_kwargs["s3"] = {"addressing_style": "path"}
            kwargs: dict[str, Any] = {
                "region_name": region or "auto",
                "config": Config(**config_kwargs),
            }
            if endpoint_url:
                kwargs["endpoint_url"] = endpoint_url
            if access_key_id and secret_access_key:
                kwargs["aws_access_key_id"] = access_key_id
                kwargs["aws_secret_access_key"] = secret_access_key
            self._client = boto3.client("s3", **kwargs)

    def _object_key(self, key: str) -> str:
        safe_key = validate_storage_key(key)
        if self.key_prefix:
            return f"{self.key_prefix}/{safe_key}"
        return safe_key

    def _strip_prefix(self, object_key: str) -> str:
        if self.key_prefix:
            prefix = f"{self.key_prefix}/"
            if object_key.startswith(prefix):
                return object_key[len(prefix) :]
        return object_key

    def put_bytes(self, key: str, data: bytes) -> None:
        obj_key = self._object_key(key)
        self._client.put_object(
            Bucket=self.bucket,
            Key=obj_key,
            Body=data,
            ContentType="application/pdf",
        )

    def get_bytes(self, key: str) -> bytes:
        obj_key = self._object_key(key)
        resp = self._client.get_object(Bucket=self.bucket, Key=obj_key)
        body = resp["Body"]
        return bytes(body.read())

    def exists(self, key: str) -> bool:
        obj_key = self._object_key(key)
        try:
            self._client.head_object(Bucket=self.bucket, Key=obj_key)
            return True
        except ClientError as exc:
            code = str(exc.response.get("Error", {}).get("Code", ""))
            if code in {"404", "NoSuchKey", "NotFound"}:
                return False
            raise

    def delete(self, key: str) -> None:
        obj_key = self._object_key(key)
        self._client.delete_object(Bucket=self.bucket, Key=obj_key)

    def list_keys(self, prefix: str = "") -> list[str]:
        clean_prefix = prefix.strip().lstrip("/")
        full_prefix = f"{self.key_prefix}/{clean_prefix}" if self.key_prefix else clean_prefix
        keys: list[str] = []
        continuation: str | None = None
        while True:
            params: dict[str, Any] = {"Bucket": self.bucket, "Prefix": full_prefix}
            if continuation:
                params["ContinuationToken"] = continuation
            resp = self._client.list_objects_v2(**params)
            for item in resp.get("Contents", []):
                raw_key = item.get("Key")
                if isinstance(raw_key, str):
                    keys.append(self._strip_prefix(raw_key))
            if not resp.get("IsTruncated"):
                break
            continuation = resp.get("NextContinuationToken")
            if not continuation:
                break
        return sorted(keys)


def get_artifact_storage(settings: Settings | None = None) -> ArtifactStorage:
    cfg = settings or get_settings()
    if cfg.artifact_storage_backend == "s3":
        if not cfg.s3_bucket:
            raise ValueError("ARTIFACT_STORAGE_BACKEND=s3 requires S3_BUCKET to be set.")
        return S3ArtifactStorage(
            bucket=cfg.s3_bucket,
            endpoint_url=cfg.s3_endpoint_url,
            region=cfg.s3_region,
            access_key_id=cfg.s3_access_key_id,
            secret_access_key=(
                cfg.s3_secret_access_key.get_secret_value()
                if cfg.s3_secret_access_key is not None
                else None
            ),
            key_prefix=cfg.s3_key_prefix,
        )
    return LocalFileStorage(cfg.artifact_storage_dir)
