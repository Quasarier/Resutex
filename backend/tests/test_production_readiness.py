"""Phase 10 production readiness tests: S3/R2 storage, orphan cleanup & config validation."""

from __future__ import annotations

import hashlib
import io
import uuid
from pathlib import Path

import pytest
from botocore.exceptions import ClientError
from httpx import AsyncClient
from pydantic import SecretStr

from app.core.config import Settings
from app.db.models.render_job import RenderJob
from app.db.session import get_session_factory
from app.services.storage import LocalFileStorage, S3ArtifactStorage, get_artifact_storage
from app.services.storage_cleanup import cleanup_orphaned_artifacts


class _FakeS3Body:
    def __init__(self, data: bytes) -> None:
        self._stream = io.BytesIO(data)

    def read(self) -> bytes:
        return self._stream.read()


class _FakeS3Client:
    def __init__(self) -> None:
        self.objects: dict[str, bytes] = {}
        self.content_types: dict[str, str] = {}

    def put_object(
        self,
        *,
        Bucket: str,  # noqa: N803
        Key: str,  # noqa: N803
        Body: bytes,  # noqa: N803
        ContentType: str,  # noqa: N803
    ) -> None:
        _ = Bucket
        self.objects[Key] = Body
        self.content_types[Key] = ContentType

    def get_object(self, *, Bucket: str, Key: str) -> dict[str, object]:  # noqa: N803
        _ = Bucket
        if Key not in self.objects:
            raise ClientError({"Error": {"Code": "NoSuchKey"}}, "GetObject")
        return {"Body": _FakeS3Body(self.objects[Key])}

    def head_object(self, *, Bucket: str, Key: str) -> dict[str, object]:  # noqa: N803
        _ = Bucket
        if Key not in self.objects:
            raise ClientError({"Error": {"Code": "404"}}, "HeadObject")
        return {"ContentLength": len(self.objects[Key])}

    def delete_object(self, *, Bucket: str, Key: str) -> None:  # noqa: N803
        _ = Bucket
        self.objects.pop(Key, None)

    def list_objects_v2(
        self,
        *,
        Bucket: str,  # noqa: N803
        Prefix: str,  # noqa: N803
        ContinuationToken: str | None = None,  # noqa: N803
    ) -> dict[str, object]:
        _ = (Bucket, ContinuationToken)
        contents = [{"Key": k} for k in sorted(self.objects) if k.startswith(Prefix)]
        return {"Contents": contents, "IsTruncated": False}


def test_s3_artifact_storage_and_config_validation() -> None:
    fake_s3 = _FakeS3Client()
    storage = S3ArtifactStorage(
        bucket="resutex-test-bucket",
        key_prefix="prod-prefix",
        client=fake_s3,
    )

    storage.put_bytes("renders/u1/abc.pdf", b"%PDF-1.4\ntest")
    assert fake_s3.content_types["prod-prefix/renders/u1/abc.pdf"] == "application/pdf"
    assert storage.exists("renders/u1/abc.pdf") is True
    assert storage.exists("renders/u1/missing.pdf") is False
    assert storage.get_bytes("renders/u1/abc.pdf") == b"%PDF-1.4\ntest"
    assert storage.list_keys("renders/") == ["renders/u1/abc.pdf"]

    with pytest.raises(ValueError):
        storage.put_bytes("../evil.pdf", b"nope")

    storage.delete("renders/u1/abc.pdf")
    assert storage.exists("renders/u1/abc.pdf") is False

    # Config factory requires bucket when backend=s3
    missing_bucket = Settings(artifact_storage_backend="s3", s3_bucket=None)
    with pytest.raises(ValueError, match="S3_BUCKET"):
        get_artifact_storage(missing_bucket)

    valid_s3 = Settings(
        artifact_storage_backend="s3",
        s3_bucket="my-bucket",
        s3_endpoint_url="https://s3.us-west-004.backblazeb2.com",
        s3_region="us-west-004",
        s3_access_key_id="key",
        s3_secret_access_key=SecretStr("secret"),
    )
    real_storage = get_artifact_storage(valid_s3)
    assert isinstance(real_storage, S3ArtifactStorage)
    client_cfg = real_storage._client._client_config
    assert client_cfg.signature_version == "s3v4"
    assert client_cfg.request_checksum_calculation == "when_required"
    assert client_cfg.response_checksum_validation == "when_required"
    assert client_cfg.s3 == {"addressing_style": "path"}


@pytest.mark.usefixtures("db_clean")
async def test_cleanup_orphaned_artifacts_dry_run_and_apply(
    client: AsyncClient, tmp_path: Path
) -> None:
    reg = await client.post(
        "/api/auth/register",
        json={"email": "cleanup@example.com", "password": "SecurePass1", "full_name": "Clean Up"},
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    me = (await client.get("/api/auth/me", headers=headers)).json()
    resume = (
        await client.post("/api/resumes", headers=headers, json={"title": "Cleanup CV"})
    ).json()

    storage = LocalFileStorage(tmp_path)
    referenced_key = "renders/u1/keep.pdf"
    orphan_key = "renders/u1/orphan.pdf"
    storage.put_bytes(referenced_key, b"%PDF-1.4 keep")
    storage.put_bytes(orphan_key, b"%PDF-1.4 orphan")

    factory = get_session_factory()
    async with factory() as session:
        session.add(
            RenderJob(
                user_id=uuid.UUID(me["id"]),
                resume_id=uuid.UUID(resume["id"]),
                resume_revision=1,
                status="completed",
                progress=100,
                input_hash=hashlib.sha256(b"keep").hexdigest(),
                template_id="classic",
                template_version="1.0.0",
                renderer_version="0.1.0",
                font_build_version="test",
                storage_key=referenced_key,
                pdf_sha256=hashlib.sha256(b"%PDF-1.4 keep").hexdigest(),
                page_count=1,
                size_bytes=13,
                snapshot_content=resume["content"],
                snapshot_design=resume["design"],
            )
        )
        await session.commit()

        dry_report = await cleanup_orphaned_artifacts(session, storage=storage, dry_run=True)
        assert dry_report.orphaned_keys == [orphan_key]
        assert dry_report.deleted_keys == []
        assert storage.exists(orphan_key) is True
        assert storage.exists(referenced_key) is True

        apply_report = await cleanup_orphaned_artifacts(session, storage=storage, dry_run=False)
        assert apply_report.deleted_keys == [orphan_key]
        assert storage.exists(orphan_key) is False
        assert storage.exists(referenced_key) is True
