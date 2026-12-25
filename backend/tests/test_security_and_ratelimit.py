"""Phase 9 security, concurrency, readiness, and distributed rate-limit tests."""

from __future__ import annotations

import asyncio
import json
import uuid

import pytest
from httpx import AsyncClient

from app.api.routes.ai import get_ai_provider_dep
from app.core.config import Settings, get_settings
from app.core.rate_limit import (
    acquire_ai_quota_slot,
    check_rate_limit,
    rate_limiter,
    release_ai_quota_slot,
    reset_rate_limiter_redis_sync,
)
from app.main import app
from app.services.ai import AiCompletionResult


class SlowFakeAiProvider:
    def __init__(self) -> None:
        self.provider_name = "slow_mock"
        self.model_name = "slow-v1"

    async def complete_json(self, *, system_prompt: str, user_prompt: str) -> AiCompletionResult:
        _ = (system_prompt, user_prompt)
        await asyncio.sleep(0.05)
        return AiCompletionResult(
            content=json.dumps({"suggestions": [], "clarifying_questions": ["Any metrics?"]}),
            model=self.model_name,
            prompt_tokens=20,
            completion_tokens=10,
            total_tokens=30,
            latency_ms=50,
        )


async def _register(client: AsyncClient, email: str, name: str) -> str:
    resp = await client.post(
        "/api/auth/register",
        json={"email": email, "password": "SecurePass1", "full_name": name},
    )
    assert resp.status_code == 201, resp.text
    return str(resp.json()["access_token"])


async def test_security_headers_and_oversized_body_limit(client: AsyncClient) -> None:
    resp = await client.get("/api/health")
    assert resp.headers["x-content-type-options"] == "nosniff"
    assert resp.headers["x-frame-options"] == "DENY"
    assert resp.headers["referrer-policy"] == "strict-origin-when-cross-origin"
    assert "camera=()" in resp.headers["permissions-policy"]
    assert "default-src 'none'" in resp.headers["content-security-policy"]
    assert "x-request-id" in resp.headers

    # Oversized body (> 1 MB default) rejected early with HTTP 413
    oversized = '{"title":"' + ("a" * (1024 * 1024 + 100)) + '"}'
    big_resp = await client.post(
        "/api/resumes",
        content=oversized,
        headers={"Content-Type": "application/json"},
    )
    assert big_resp.status_code == 413
    assert big_resp.json()["error"]["code"] == "payload_too_large"


async def test_rate_limiter_concurrency_and_redis_fallback() -> None:
    rate_limiter.reset()
    reset_rate_limiter_redis_sync()

    # Memory backend enforces atomically under concurrent requests
    mem_cfg = Settings(
        rate_limit_enabled=True,
        rate_limit_backend="memory",
        rate_limit_fail_mode="closed",
    )
    results = await asyncio.gather(
        *[
            check_rate_limit(
                "concurrent:test",
                max_requests=3,
                window_seconds=60,
                settings=mem_cfg,
            )
            for _ in range(10)
        ]
    )
    assert sum(results) == 3

    # Unavailable Redis degrades cleanly in fallback mode, denies in closed mode
    bad_redis_fallback = Settings(
        rate_limit_enabled=True,
        rate_limit_backend="redis",
        rate_limit_fail_mode="fallback",
        redis_url="redis://127.0.0.1:1/0",
    )
    assert (
        await check_rate_limit(
            "fallback:test",
            max_requests=1,
            window_seconds=60,
            settings=bad_redis_fallback,
        )
        is True
    )
    assert (
        await check_rate_limit(
            "fallback:test",
            max_requests=1,
            window_seconds=60,
            settings=bad_redis_fallback,
        )
        is False
    )

    bad_redis_closed = Settings(
        rate_limit_enabled=True,
        rate_limit_backend="redis",
        rate_limit_fail_mode="closed",
        redis_url="redis://127.0.0.1:1/0",
    )
    assert (
        await check_rate_limit(
            "closed:test",
            max_requests=10,
            window_seconds=60,
            settings=bad_redis_closed,
        )
        is False
    )

    # Atomic AI quota slot reservation blocks concurrent over-allocation
    user_id = f"u-{uuid.uuid4().hex}"
    slots = await asyncio.gather(
        *[
            acquire_ai_quota_slot(user_id, used_today=0, daily_quota=2, settings=mem_cfg)
            for _ in range(6)
        ]
    )
    acquired = [s for s in slots if s is not None]
    assert len(acquired) == 2
    for s in acquired:
        await release_ai_quota_slot(user_id, s, settings=mem_cfg)
    rate_limiter.reset()
    reset_rate_limiter_redis_sync()


@pytest.mark.usefixtures("db_clean")
async def test_readiness_endpoint_live_services(client: AsyncClient) -> None:
    resp = await client.get("/api/ready")
    assert resp.status_code in (200, 503)
    body = resp.json()
    assert body["database"] == "connected"
    assert body["redis"] in ("connected", "disconnected")
    assert body["storage"] == "ok"


@pytest.mark.usefixtures("db_clean")
async def test_concurrent_occ_and_ai_quota_and_redis_rl(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("RATE_LIMIT_ENABLED", "true")
    monkeypatch.setenv("RATE_LIMIT_BACKEND", "auto")
    monkeypatch.setenv("AI_DAILY_USER_QUOTA", "2")
    monkeypatch.setenv("AI_RATE_LIMIT_PER_MINUTE", "20")
    get_settings.cache_clear()
    rate_limiter.reset()
    reset_rate_limiter_redis_sync()
    app.dependency_overrides[get_ai_provider_dep] = lambda: SlowFakeAiProvider()

    try:
        token = await _register(client, "race@example.com", "Race Tester")
        headers = {"Authorization": f"Bearer {token}"}

        resume = (
            await client.post("/api/resumes", headers=headers, json={"title": "OCC Race CV"})
        ).json()
        rid = resume["id"]

        # Two concurrent PATCH requests against revision 1 -> exactly one 200 and one 409
        p1, p2 = await asyncio.gather(
            client.patch(
                f"/api/resumes/{rid}",
                headers=headers,
                json={"expected_revision": 1, "title": "Winner A"},
            ),
            client.patch(
                f"/api/resumes/{rid}",
                headers=headers,
                json={"expected_revision": 1, "title": "Winner B"},
            ),
        )
        assert sorted([p1.status_code, p2.status_code]) == [200, 409]

        # Five concurrent AI requests against daily_quota=2 -> exactly 2 succeed, 3 get 429
        ai_resps = await asyncio.gather(
            *[
                client.post(
                    f"/api/resumes/{rid}/ai/writing",
                    headers=headers,
                    json={"target_section": "summary", "goal": "clarity"},
                )
                for _ in range(5)
            ]
        )
        codes = [r.status_code for r in ai_resps]
        assert codes.count(200) == 2, f"Expected 2x 200, got {codes}"
        assert codes.count(429) == 3, f"Expected 3x 429, got {codes}"

        # Atomic Redis rate-limit check against live Compose Redis (if reachable)
        rl_key = f"p9_redis:{uuid.uuid4().hex}"
        live_cfg = Settings(
            rate_limit_enabled=True,
            rate_limit_backend="redis",
            rate_limit_fail_mode="closed",
            redis_url=get_settings().redis_url,
        )
        redis_probe = await check_rate_limit(
            rl_key, max_requests=2, window_seconds=60, settings=live_cfg
        )
        if redis_probe:
            more = await asyncio.gather(
                *[
                    check_rate_limit(rl_key, max_requests=2, window_seconds=60, settings=live_cfg)
                    for _ in range(5)
                ]
            )
            assert sum(more) == 1  # 1 already used + 1 allowed == 2 total
    finally:
        app.dependency_overrides.clear()
        get_settings.cache_clear()
        rate_limiter.reset()
        reset_rate_limiter_redis_sync()
