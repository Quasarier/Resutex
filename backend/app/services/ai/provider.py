"""Backend-only OpenAI-compatible AI provider abstraction with sanitized errors."""

from __future__ import annotations

import asyncio
import json
import time
from dataclasses import dataclass
from typing import Protocol
from urllib.parse import urlparse

import httpx

from app.core.config import Settings

MAX_PROVIDER_RESPONSE_BYTES = 256 * 1024


class AiProviderError(Exception):
    """Base sanitized error safe to translate into HTTP responses."""

    def __init__(self, code: str, message: str, http_status: int = 502) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.http_status = http_status


class AiUnconfiguredError(AiProviderError):
    def __init__(
        self,
        message: str = (
            "AI assistant is not configured on this server. "
            "You can continue editing, previewing, exporting, and running ATS checks normally."
        ),
    ) -> None:
        super().__init__("ai_unconfigured", message, http_status=503)


class AiTimeoutError(AiProviderError):
    def __init__(self, message: str = "The AI provider timed out. Please try again.") -> None:
        super().__init__("ai_timeout", message, http_status=504)


class AiRateLimitError(AiProviderError):
    def __init__(
        self,
        message: str = "The AI provider is temporarily rate-limiting requests. Try again shortly.",
    ) -> None:
        super().__init__("ai_provider_rate_limited", message, http_status=429)


class AiUpstreamError(AiProviderError):
    def __init__(
        self,
        message: str = "The AI provider encountered an error. Please try again later.",
    ) -> None:
        super().__init__("ai_provider_error", message, http_status=502)


class AiMalformedOutputError(AiProviderError):
    def __init__(
        self,
        message: str = (
            "The AI provider returned an invalid or unexpected response format. Please retry."
        ),
    ) -> None:
        super().__init__("ai_invalid_output", message, http_status=502)


@dataclass(frozen=True)
class AiCompletionResult:
    content: str
    model: str
    prompt_tokens: int | None
    completion_tokens: int | None
    total_tokens: int | None
    latency_ms: int


class AiProvider(Protocol):
    """Protocol implemented by server-side LLM adapters and test doubles."""

    provider_name: str
    model_name: str

    async def complete_json(
        self, *, system_prompt: str, user_prompt: str
    ) -> AiCompletionResult: ...


def _validate_base_url(raw_url: str) -> str:
    cleaned = raw_url.strip().rstrip("/")
    parsed = urlparse(cleaned)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise AiUnconfiguredError("AI provider base URL is invalid.")
    return cleaned


def _safe_int(value: object) -> int | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, int) and value >= 0:
        return value
    return None


class OpenAICompatibleProvider:
    """Async HTTP adapter for OpenAI-compatible /chat/completions endpoints."""

    def __init__(
        self,
        *,
        provider_name: str,
        base_url: str,
        api_key: str,
        model: str,
        temperature: float = 0.2,
        timeout_seconds: float = 25.0,
        max_output_tokens: int = 1200,
        max_retries: int = 1,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.provider_name = provider_name
        self.base_url = _validate_base_url(base_url)
        self._api_key = api_key
        self.model_name = model
        self.temperature = temperature
        self.timeout_seconds = timeout_seconds
        self.max_output_tokens = max_output_tokens
        self.max_retries = max(0, min(3, max_retries))
        self._transport = transport

    async def complete_json(self, *, system_prompt: str, user_prompt: str) -> AiCompletionResult:
        endpoint = f"{self.base_url}/chat/completions"
        headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": self.model_name,
            "temperature": self.temperature,
            "max_tokens": self.max_output_tokens,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }

        start = time.perf_counter()
        last_error: AiProviderError | None = None

        for attempt in range(self.max_retries + 1):
            try:
                timeout = httpx.Timeout(self.timeout_seconds)
                async with (
                    httpx.AsyncClient(
                        timeout=timeout, transport=self._transport, follow_redirects=False
                    ) as client,
                    client.stream("POST", endpoint, headers=headers, json=payload) as response,
                ):
                    if response.status_code == 429:
                        raise AiRateLimitError()
                    if response.status_code in {401, 403}:
                        raise AiUpstreamError(
                            "AI provider authentication failed. Contact your administrator."
                        )
                    if response.status_code >= 500:
                        last_error = AiUpstreamError()
                        if attempt < self.max_retries:
                            await asyncio.sleep(0.25 * (attempt + 1))
                            continue
                        raise last_error
                    if response.status_code >= 400:
                        raise AiUpstreamError("The AI provider rejected the request format.")

                    chunks: list[bytes] = []
                    total_bytes = 0
                    async for chunk in response.aiter_bytes():
                        total_bytes += len(chunk)
                        if total_bytes > MAX_PROVIDER_RESPONSE_BYTES:
                            raise AiMalformedOutputError(
                                "The AI provider response exceeded the maximum allowed size."
                            )
                        chunks.append(chunk)
                    raw_body = b"".join(chunks)

                latency_ms = max(0, round((time.perf_counter() - start) * 1000))
                return self._parse_response(raw_body, latency_ms)
            except (AiRateLimitError, AiMalformedOutputError):
                raise
            except AiUpstreamError as exc:
                last_error = exc
                if attempt >= self.max_retries:
                    raise
            except httpx.TimeoutException as exc:
                last_error = AiTimeoutError()
                if attempt < self.max_retries:
                    await asyncio.sleep(0.25 * (attempt + 1))
                    continue
                raise last_error from exc
            except httpx.RequestError as exc:
                last_error = AiUpstreamError(
                    "Unable to reach the configured AI provider. Please try again later."
                )
                if attempt < self.max_retries:
                    await asyncio.sleep(0.25 * (attempt + 1))
                    continue
                raise last_error from exc

        raise last_error or AiUpstreamError()

    def _parse_response(self, raw_body: bytes, latency_ms: int) -> AiCompletionResult:
        try:
            data = json.loads(raw_body.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise AiMalformedOutputError() from exc

        if not isinstance(data, dict):
            raise AiMalformedOutputError()

        choices = data.get("choices")
        if not isinstance(choices, list) or not choices:
            raise AiMalformedOutputError()

        first = choices[0]
        if not isinstance(first, dict):
            raise AiMalformedOutputError()
        message = first.get("message")
        if not isinstance(message, dict):
            raise AiMalformedOutputError()
        content = message.get("content")
        if not isinstance(content, str) or not content.strip():
            raise AiMalformedOutputError()

        usage = data.get("usage")
        prompt_tokens = _safe_int(usage.get("prompt_tokens")) if isinstance(usage, dict) else None
        completion_tokens = (
            _safe_int(usage.get("completion_tokens")) if isinstance(usage, dict) else None
        )
        total_tokens = _safe_int(usage.get("total_tokens")) if isinstance(usage, dict) else None
        model_used = data.get("model")
        resolved_model = (
            model_used.strip()[:120]
            if isinstance(model_used, str) and model_used.strip()
            else self.model_name
        )

        return AiCompletionResult(
            content=content,
            model=resolved_model,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            total_tokens=total_tokens,
            latency_ms=latency_ms,
        )


def get_ai_provider(settings: Settings) -> AiProvider | None:
    """Build the configured OpenAI-compatible provider, or None when unconfigured."""
    if not settings.is_ai_configured or settings.ai_api_key is None:
        return None
    return OpenAICompatibleProvider(
        provider_name=settings.ai_provider,
        base_url=settings.ai_base_url,
        api_key=settings.ai_api_key.get_secret_value(),
        model=settings.ai_model,
        temperature=settings.ai_temperature,
        timeout_seconds=settings.ai_timeout_seconds,
        max_output_tokens=settings.ai_max_output_tokens,
        max_retries=settings.ai_max_retries,
    )
