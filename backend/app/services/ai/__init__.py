"""Server-side AI Resume Assistant provider, prompts, and safety guardrails."""

from app.services.ai.guardrails import (
    build_pii_minimized_resume_context,
    build_resume_factual_corpus,
    detect_prompt_injection_signals,
    parse_strict_json_output,
    resolve_authoritative_original,
    sanitize_untrusted_text,
    verify_factual_preservation,
)
from app.services.ai.prompts import build_tailor_prompts, build_writing_prompts
from app.services.ai.provider import (
    AiCompletionResult,
    AiMalformedOutputError,
    AiProvider,
    AiProviderError,
    AiRateLimitError,
    AiTimeoutError,
    AiUnconfiguredError,
    AiUpstreamError,
    OpenAICompatibleProvider,
    get_ai_provider,
)

__all__ = [
    "AiCompletionResult",
    "AiMalformedOutputError",
    "AiProvider",
    "AiProviderError",
    "AiRateLimitError",
    "AiTimeoutError",
    "AiUnconfiguredError",
    "AiUpstreamError",
    "OpenAICompatibleProvider",
    "build_pii_minimized_resume_context",
    "build_resume_factual_corpus",
    "build_tailor_prompts",
    "build_writing_prompts",
    "detect_prompt_injection_signals",
    "get_ai_provider",
    "parse_strict_json_output",
    "resolve_authoritative_original",
    "sanitize_untrusted_text",
    "verify_factual_preservation",
]
