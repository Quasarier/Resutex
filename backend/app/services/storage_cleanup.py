"""Orphaned PDF artifact detection and cleanup utility (dry-run by default)."""

from __future__ import annotations

import argparse
import asyncio
import json
import logging
from dataclasses import asdict, dataclass

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.db.models.render_job import RenderJob
from app.db.session import dispose_engine, get_session_factory
from app.services.storage import ArtifactStorage, get_artifact_storage

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class CleanupReport:
    total_storage_keys: int
    referenced_keys: int
    orphaned_keys: list[str]
    deleted_keys: list[str]
    dry_run: bool


async def cleanup_orphaned_artifacts(
    db: AsyncSession,
    *,
    storage: ArtifactStorage,
    prefix: str = "renders/",
    dry_run: bool = True,
) -> CleanupReport:
    """Identify (and optionally delete) storage artifacts not referenced by any render_job."""
    result = await db.execute(
        select(RenderJob.storage_key).where(RenderJob.storage_key.is_not(None))
    )
    referenced = {str(key) for key in result.scalars().all() if key}

    storage_keys = await asyncio.to_thread(storage.list_keys, prefix)
    orphaned = sorted(key for key in storage_keys if key not in referenced)
    deleted: list[str] = []

    if not dry_run:
        for key in orphaned:
            await asyncio.to_thread(storage.delete, key)
            deleted.append(key)
        logger.info("Cleaned up %d orphaned PDF artifact(s).", len(deleted))

    return CleanupReport(
        total_storage_keys=len(storage_keys),
        referenced_keys=len(referenced),
        orphaned_keys=orphaned,
        deleted_keys=deleted,
        dry_run=dry_run,
    )


async def _run_cli(apply_changes: bool) -> int:
    settings = get_settings()
    storage = get_artifact_storage(settings)
    factory = get_session_factory()
    try:
        async with factory() as session:
            report = await cleanup_orphaned_artifacts(
                session,
                storage=storage,
                dry_run=not apply_changes,
            )
        print(json.dumps(asdict(report), indent=2))
        return 0
    finally:
        await dispose_engine()


def main() -> None:
    parser = argparse.ArgumentParser(description="Clean up orphaned Resutex PDF artifacts.")
    parser.add_argument(
        "--apply",
        action="store_true",
        help="Delete orphaned artifacts. Without this flag, runs in dry-run mode.",
    )
    args = parser.parse_args()
    raise SystemExit(asyncio.run(_run_cli(apply_changes=bool(args.apply))))


if __name__ == "__main__":
    main()
