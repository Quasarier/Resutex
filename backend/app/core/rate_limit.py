"""Atomic distributed Redis + in-memory fallback rate limiting & AI quota slots."""

from __future__ import annotations

import logging
import time
import uuid
from collections import defaultdict, deque
from collections.abc import Callable, Coroutine
from threading import Lock
from typing import Any, cast

import redis.asyncio as aioredis
from fastapi import HTTPException, Request, status

from app.core.config import Settings, get_settings

logger = logging.getLogger(__name__)

# Atomic Redis Lua script: prune expired entries, reject if >= max, else add unique member + TTL.
_SLIDING_WINDOW_LUA = """
local key = KEYS[1]
local now_ms = tonumber(ARGV[1])
local window_ms = tonumber(ARGV[2])
local max_requests = tonumber(ARGV[3])
local member = ARGV[4]

redis.call('ZREMRANGEBYSCORE', key, '-inf', now_ms - window_ms)
local current = redis.call('ZCARD', key)
if current >= max_requests then
    return 0
end
redis.call('ZADD', key, now_ms, member)
redis.call('PEXPIRE', key, window_ms + 1000)
return 1
"""

# Atomic AI quota slot reservation (prevents concurrent bursts bypassing daily_quota).
_ACQUIRE_QUOTA_LUA = """
local key = KEYS[1]
local now_ms = tonumber(ARGV[1])
local ttl_ms = tonumber(ARGV[2])
local used_today = tonumber(ARGV[3])
local daily_quota = tonumber(ARGV[4])
local slot_id = ARGV[5]

redis.call('ZREMRANGEBYSCORE', key, '-inf', now_ms)
local in_flight = redis.call('ZCARD', key)
if (used_today + in_flight) >= daily_quota then
    return 0
end
redis.call('ZADD', key, now_ms + ttl_ms, slot_id)
redis.call('PEXPIRE', key, ttl_ms + 5000)
return 1
"""

_RELEASE_QUOTA_LUA = """
return redis.call('ZREM', KEYS[1], ARGV[1])
"""


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding-window limiter (fallback & unit-test backend)."""

    def __init__(self) -> None:
        self._lock = Lock()
        self._buckets: dict[str, deque[float]] = defaultdict(deque)
        self._ai_slots: dict[str, dict[str, float]] = defaultdict(dict)

    def check(self, key: str, max_requests: int, window_seconds: int) -> bool:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            bucket = self._buckets[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= max_requests:
                return False
            bucket.append(now)
            return True

    def acquire_ai_slot(
        self,
        user_id: str,
        *,
        used_today: int,
        daily_quota: int,
        ttl_seconds: int = 60,
        slot_id: str,
    ) -> bool:
        now = time.monotonic()
        with self._lock:
            slots = self._ai_slots[user_id]
            expired = [sid for sid, exp in slots.items() if exp <= now]
            for sid in expired:
                del slots[sid]
            if (used_today + len(slots)) >= daily_quota:
                return False
            slots[slot_id] = now + ttl_seconds
            return True

    def release_ai_slot(self, user_id: str, slot_id: str) -> None:
        with self._lock:
            slots = self._ai_slots.get(user_id)
            if slots is not None:
                slots.pop(slot_id, None)

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()
            self._ai_slots.clear()


rate_limiter = SlidingWindowRateLimiter()

_redis_client: aioredis.Redis | None = None
_redis_url_cached: str | None = None


def _get_redis_client(redis_url: str) -> Any:
    global _redis_client, _redis_url_cached
    if _redis_client is None or _redis_url_cached != redis_url:
        _redis_client = aioredis.from_url(  # type: ignore[no-untyped-call]
            redis_url,
            decode_responses=True,
            socket_connect_timeout=1.0,
            socket_timeout=1.0,
        )
        _redis_url_cached = redis_url
    return _redis_client


async def close_rate_limiter_redis() -> None:
    """Close shared Redis rate-limiter connection cleanly during shutdown."""
    global _redis_client, _redis_url_cached
    if _redis_client is not None:
        await _redis_client.aclose()
        _redis_client = None
        _redis_url_cached = None


def reset_rate_limiter_redis_sync() -> None:
    """Drop cached Redis reference (used in isolated tests switching event loops)."""
    global _redis_client, _redis_url_cached
    _redis_client = None
    _redis_url_cached = None


async def check_rate_limit(
    key: str,
    *,
    max_requests: int,
    window_seconds: int,
    settings: Settings | None = None,
) -> bool:
    """Atomically enforce a sliding-window limit using Redis (with configured fallback)."""
    cfg = settings or get_settings()
    if not cfg.rate_limit_enabled:
        return True

    if cfg.rate_limit_backend == "memory":
        return rate_limiter.check(key, max_requests=max_requests, window_seconds=window_seconds)

    try:
        client = _get_redis_client(cfg.redis_url)
        now_ms = int(time.time() * 1000)
        window_ms = window_seconds * 1000
        member = f"{now_ms}:{uuid.uuid4().hex}"
        allowed = await client.eval(
            _SLIDING_WINDOW_LUA,
            1,
            f"resutex:rl:{key}",
            str(now_ms),
            str(window_ms),
            str(max_requests),
            member,
        )
        return bool(int(cast(Any, allowed)) == 1)
    except Exception as exc:
        logger.warning(
            "Redis rate-limit check failed (%s); fail_mode=%s",
            type(exc).__name__,
            cfg.rate_limit_fail_mode,
        )
        if cfg.rate_limit_fail_mode == "closed":
            return False
        return rate_limiter.check(key, max_requests=max_requests, window_seconds=window_seconds)


async def acquire_ai_quota_slot(
    user_id: str,
    *,
    used_today: int,
    daily_quota: int,
    ttl_seconds: int = 60,
    settings: Settings | None = None,
) -> str | None:
    """Atomically reserve an in-flight AI quota slot to block concurrent quota bypasses."""
    cfg = settings or get_settings()
    slot_id = uuid.uuid4().hex

    if cfg.rate_limit_backend == "memory":
        ok = rate_limiter.acquire_ai_slot(
            user_id,
            used_today=used_today,
            daily_quota=daily_quota,
            ttl_seconds=ttl_seconds,
            slot_id=slot_id,
        )
        return slot_id if ok else None

    try:
        client = _get_redis_client(cfg.redis_url)
        now_ms = int(time.time() * 1000)
        ttl_ms = ttl_seconds * 1000
        allowed = await client.eval(
            _ACQUIRE_QUOTA_LUA,
            1,
            f"resutex:ai_slots:{user_id}",
            str(now_ms),
            str(ttl_ms),
            str(used_today),
            str(daily_quota),
            slot_id,
        )
        return slot_id if int(cast(Any, allowed)) == 1 else None
    except Exception as exc:
        logger.warning(
            "Redis AI quota slot failed (%s); fail_mode=%s",
            type(exc).__name__,
            cfg.rate_limit_fail_mode,
        )
        if cfg.rate_limit_fail_mode == "closed":
            return None
        ok = rate_limiter.acquire_ai_slot(
            user_id,
            used_today=used_today,
            daily_quota=daily_quota,
            ttl_seconds=ttl_seconds,
            slot_id=slot_id,
        )
        return slot_id if ok else None


async def release_ai_quota_slot(
    user_id: str,
    slot_id: str | None,
    settings: Settings | None = None,
) -> None:
    """Release a previously reserved AI quota slot (idempotent)."""
    if not slot_id:
        return
    cfg = settings or get_settings()
    rate_limiter.release_ai_slot(user_id, slot_id)
    if cfg.rate_limit_backend == "memory":
        return
    try:
        client = _get_redis_client(cfg.redis_url)
        await client.eval(_RELEASE_QUOTA_LUA, 1, f"resutex:ai_slots:{user_id}", slot_id)
    except Exception:
        return


def _client_identifier(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def rate_limit(
    scope: str, *, max_requests: int, window_seconds: int
) -> Callable[[Request], Coroutine[Any, Any, None]]:
    """FastAPI dependency enforcing a distributed per-IP sliding-window rate limit."""

    async def dependency(request: Request) -> None:
        settings = get_settings()
        if not settings.rate_limit_enabled:
            return
        key = f"{scope}:{_client_identifier(request)}"
        allowed = await check_rate_limit(
            key,
            max_requests=max_requests,
            window_seconds=window_seconds,
            settings=settings,
        )
        if not allowed:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many requests. Please try again later.",
            )

    return dependency
