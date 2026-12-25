"""Server-side AI Resume Assistant orchestration and privacy-preserving usage logging."""

from __future__ import annotations

import logging
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.rate_limit import acquire_ai_quota_slot, check_rate_limit, release_ai_quota_slot
from app.db.models.ai_usage_log import AiUsageLog
from app.schemas.ai_api import (
    AI_DISCLAIMER,
    AiStatusResponse,
    AiSuggestion,
    AiTailorRequest,
    AiTailorResponse,
    AiUsageQuotaSnapshot,
    AiWritingRequest,
    AiWritingResponse,
    RawLlmSuggestion,
    RawLlmTailorOutput,
    RawLlmWritingOutput,
)
from app.schemas.resume import ResumeContent
from app.services.ai import (
    AiMalformedOutputError,
    AiProvider,
    AiProviderError,
    AiRateLimitError,
    AiTimeoutError,
    AiUnconfiguredError,
    build_pii_minimized_resume_context,
    build_resume_factual_corpus,
    build_tailor_prompts,
    build_writing_prompts,
    detect_prompt_injection_signals,
    parse_strict_json_output,
    resolve_authoritative_original,
    sanitize_untrusted_text,
    verify_factual_preservation,
)
from app.services.ats.job_description import compare_job_description
from app.services.resume_service import _get_owned_resume, _raise_revision_conflict

logger = logging.getLogger(__name__)


async def _count_used_today(db: AsyncSession, user_id: uuid.UUID) -> int:
    since = datetime.now(UTC) - timedelta(hours=24)
    result = await db.execute(
        select(func.count(AiUsageLog.id)).where(
            AiUsageLog.user_id == user_id,
            AiUsageLog.status == "succeeded",
            AiUsageLog.created_at >= since,
        )
    )
    return int(result.scalar_one())


async def _build_quota_snapshot(
    db: AsyncSession, *, user_id: uuid.UUID, settings: Settings
) -> AiUsageQuotaSnapshot:
    used = await _count_used_today(db, user_id)
    return AiUsageQuotaSnapshot(
        used_today=used,
        daily_quota=settings.ai_daily_user_quota,
        remaining_today=max(0, settings.ai_daily_user_quota - used),
        rate_limit_per_minute=settings.ai_rate_limit_per_minute,
    )


async def _log_usage(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    resume_id: uuid.UUID | None,
    endpoint: str,
    target_section: str | None,
    provider_name: str,
    model_name: str,
    usage_status: str,
    prompt_tokens: int | None = None,
    completion_tokens: int | None = None,
    total_tokens: int | None = None,
    latency_ms: int | None = None,
    error_code: str | None = None,
) -> None:
    """Persist metadata only (never resume content, JD text, prompts, or PII)."""
    row = AiUsageLog(
        user_id=user_id,
        resume_id=resume_id,
        endpoint=endpoint,
        target_section=target_section,
        provider=provider_name[:64],
        model=model_name[:120],
        status=usage_status,
        prompt_tokens=prompt_tokens,
        completion_tokens=completion_tokens,
        total_tokens=total_tokens,
        latency_ms=latency_ms,
        error_code=error_code[:64] if error_code else None,
    )
    db.add(row)
    await db.commit()


def _raise_provider_http_error(exc: AiProviderError) -> HTTPException:
    return HTTPException(
        status_code=exc.http_status,
        detail={"code": exc.code, "message": exc.message},
    )


async def _enforce_user_ai_limits(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    resume_id: uuid.UUID,
    endpoint: str,
    target_section: str | None,
    settings: Settings,
    provider_name: str,
    model_name: str,
) -> str | None:
    allowed = await check_rate_limit(
        f"ai_user:{user_id}",
        max_requests=settings.ai_rate_limit_per_minute,
        window_seconds=60,
        settings=settings,
    )
    if not allowed:
        await _log_usage(
            db,
            user_id=user_id,
            resume_id=resume_id,
            endpoint=endpoint,
            target_section=target_section,
            provider_name=provider_name,
            model_name=model_name,
            usage_status="rate_limited",
            error_code="ai_rate_limited",
        )
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={
                "code": "ai_rate_limited",
                "message": (
                    f"You have reached the AI request limit "
                    f"({settings.ai_rate_limit_per_minute}/min). Please wait a moment."
                ),
            },
        )

    used_today = await _count_used_today(db, user_id)
    slot_id = await acquire_ai_quota_slot(
        str(user_id),
        used_today=used_today,
        daily_quota=settings.ai_daily_user_quota,
        ttl_seconds=int(settings.ai_timeout_seconds) + 30,
        settings=settings,
    )
    if slot_id is None:
        await _log_usage(
            db,
            user_id=user_id,
            resume_id=resume_id,
            endpoint=endpoint,
            target_section=target_section,
            provider_name=provider_name,
            model_name=model_name,
            usage_status="quota_exceeded",
            error_code="ai_quota_exceeded",
        )
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={
                "code": "ai_quota_exceeded",
                "message": (
                    f"Daily AI usage quota reached ({settings.ai_daily_user_quota} requests "
                    "per 24 hours). Editing, preview, export, and ATS checks remain available."
                ),
            },
        )
    return slot_id


def _materialize_suggestions(
    content: ResumeContent,
    raw_suggestions: list[RawLlmSuggestion],
    *,
    corpus: str,
    allowed_section: str | None = None,
) -> list[AiSuggestion]:
    """Validate targets against real resume entries and run factual-preservation checks."""
    verified: list[AiSuggestion] = []
    for idx, raw in enumerate(raw_suggestions):
        if allowed_section is not None and raw.target_section != allowed_section:
            continue
        resolved = resolve_authoritative_original(content, raw)
        if resolved is None:
            continue
        original_text, entry_label = resolved
        proposed_text = sanitize_untrusted_text(raw.proposed_text, max_chars=2000)
        rationale = sanitize_untrusted_text(raw.rationale, max_chars=500)
        if not proposed_text or proposed_text.strip() == original_text.strip():
            continue

        unverified, warning = verify_factual_preservation(original_text, proposed_text, corpus)
        verified.append(
            AiSuggestion(
                id=f"sug-{idx + 1}",
                target_section=raw.target_section,
                entry_id=raw.entry_id,
                entry_label=entry_label,
                field=raw.field,
                highlight_index=raw.highlight_index,
                original_text=original_text,
                proposed_text=proposed_text,
                rationale=rationale,
                unverified_additions=unverified,
                factual_warning=warning,
            )
        )
    return verified


def _usage_status_for_error(exc: AiProviderError) -> str:
    if isinstance(exc, AiTimeoutError):
        return "timeout"
    if isinstance(exc, AiRateLimitError):
        return "rate_limited"
    if isinstance(exc, AiMalformedOutputError):
        return "invalid_output"
    if isinstance(exc, AiUnconfiguredError):
        return "unconfigured"
    return "provider_error"


async def get_ai_status(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    settings: Settings,
    provider: AiProvider | None,
) -> AiStatusResponse:
    """Return safe configuration status and user quota (never exposes secrets)."""
    quota = await _build_quota_snapshot(db, user_id=user_id, settings=settings)
    return AiStatusResponse(
        enabled=settings.ai_enabled,
        configured=provider is not None and settings.ai_enabled,
        provider=provider.provider_name if provider is not None else settings.ai_provider,
        model=provider.model_name if provider is not None else settings.ai_model,
        quota=quota,
        disclaimer=AI_DISCLAIMER,
    )


async def run_writing_assist(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    resume_id: uuid.UUID,
    payload: AiWritingRequest,
    settings: Settings,
    provider: AiProvider | None,
) -> AiWritingResponse:
    """Generate human-reviewed writing suggestions without modifying the resume."""
    resume = await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)
    if payload.expected_revision is not None and resume.revision != payload.expected_revision:
        _raise_revision_conflict(resume, payload.expected_revision)

    if not settings.ai_enabled or provider is None:
        err = AiUnconfiguredError()
        await _log_usage(
            db,
            user_id=user_id,
            resume_id=resume.id,
            endpoint="writing",
            target_section=payload.target_section,
            provider_name=settings.ai_provider,
            model_name=settings.ai_model,
            usage_status="unconfigured",
            error_code=err.code,
        )
        raise _raise_provider_http_error(err)

    slot_id = await _enforce_user_ai_limits(
        db,
        user_id=user_id,
        resume_id=resume.id,
        endpoint="writing",
        target_section=payload.target_section,
        settings=settings,
        provider_name=provider.provider_name,
        model_name=provider.model_name,
    )

    try:
        content = ResumeContent.model_validate(resume.content)
        resume_ctx = build_pii_minimized_resume_context(
            content, target_section=payload.target_section, entry_id=payload.entry_id
        )
        user_context = (
            sanitize_untrusted_text(payload.user_context, max_chars=1000)
            if payload.user_context
            else None
        )
        corpus = build_resume_factual_corpus(content)
        if user_context:
            corpus = f"{corpus} {user_context.lower()}"

        injection_hits = detect_prompt_injection_signals(user_context or "")
        for value in corpus.split("\n"):
            if detect_prompt_injection_signals(value):
                injection_hits.append("resume_text_signal")
                break

        system_prompt, user_prompt = build_writing_prompts(
            target_section=payload.target_section,
            goal=payload.goal,
            resume_context=resume_ctx,
            user_context=user_context,
        )

        try:
            result = await provider.complete_json(
                system_prompt=system_prompt, user_prompt=user_prompt
            )
            parsed = parse_strict_json_output(result.content, RawLlmWritingOutput)
        except AiProviderError as exc:
            logger.warning(
                "AI writing request failed: endpoint=writing status=%s code=%s",
                exc.http_status,
                exc.code,
            )
            await _log_usage(
                db,
                user_id=user_id,
                resume_id=resume.id,
                endpoint="writing",
                target_section=payload.target_section,
                provider_name=provider.provider_name,
                model_name=provider.model_name,
                usage_status=_usage_status_for_error(exc),
                error_code=exc.code,
            )
            raise _raise_provider_http_error(exc) from exc

        suggestions = _materialize_suggestions(
            content,
            parsed.suggestions,
            corpus=corpus,
            allowed_section=payload.target_section,
        )
        questions = [
            sanitize_untrusted_text(q, max_chars=300)
            for q in parsed.clarifying_questions
            if q.strip()
        ]

        await _log_usage(
            db,
            user_id=user_id,
            resume_id=resume.id,
            endpoint="writing",
            target_section=payload.target_section,
            provider_name=provider.provider_name,
            model_name=result.model,
            usage_status="succeeded",
            prompt_tokens=result.prompt_tokens,
            completion_tokens=result.completion_tokens,
            total_tokens=result.total_tokens,
            latency_ms=result.latency_ms,
        )
        quota = await _build_quota_snapshot(db, user_id=user_id, settings=settings)
    finally:
        await release_ai_quota_slot(str(user_id), slot_id, settings=settings)

    return AiWritingResponse(
        resume_id=resume.id,
        resume_revision=resume.revision,
        target_section=payload.target_section,
        goal=payload.goal,
        model=result.model,
        suggestions=suggestions,
        clarifying_questions=questions,
        injection_signals_detected=bool(injection_hits),
        disclaimer=AI_DISCLAIMER,
        quota=quota,
    )


async def run_jd_tailor(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    resume_id: uuid.UUID,
    payload: AiTailorRequest,
    settings: Settings,
    provider: AiProvider | None,
) -> AiTailorResponse:
    """Compare JD deterministically (Phase 7) and generate factual tailoring suggestions."""
    resume = await _get_owned_resume(db, user_id=user_id, resume_id=resume_id)
    if payload.expected_revision is not None and resume.revision != payload.expected_revision:
        _raise_revision_conflict(resume, payload.expected_revision)

    if not settings.ai_enabled or provider is None:
        err = AiUnconfiguredError()
        await _log_usage(
            db,
            user_id=user_id,
            resume_id=resume.id,
            endpoint="tailor",
            target_section=None,
            provider_name=settings.ai_provider,
            model_name=settings.ai_model,
            usage_status="unconfigured",
            error_code=err.code,
        )
        raise _raise_provider_http_error(err)

    slot_id = await _enforce_user_ai_limits(
        db,
        user_id=user_id,
        resume_id=resume.id,
        endpoint="tailor",
        target_section=None,
        settings=settings,
        provider_name=provider.provider_name,
        model_name=provider.model_name,
    )

    try:
        content = ResumeContent.model_validate(resume.content)
        clean_jd = sanitize_untrusted_text(payload.job_description, max_chars=20000)
        if len(clean_jd) < 20:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail={
                    "code": "invalid_job_description",
                    "message": "Please paste at least 20 characters of job description text.",
                },
            )

        # Reuse Phase 7 deterministic ATS JD comparison — never duplicate its engine.
        deterministic_cmp, _ = compare_job_description(content, clean_jd)
        resume_ctx = build_pii_minimized_resume_context(content, target_section=None)
        corpus = build_resume_factual_corpus(content)

        injection_hits = detect_prompt_injection_signals(clean_jd)
        if detect_prompt_injection_signals(corpus):
            injection_hits.append("resume_text_signal")

        system_prompt, user_prompt = build_tailor_prompts(
            resume_context=resume_ctx,
            job_description=clean_jd,
            deterministic_comparison=deterministic_cmp,
        )

        try:
            result = await provider.complete_json(
                system_prompt=system_prompt, user_prompt=user_prompt
            )
            parsed = parse_strict_json_output(result.content, RawLlmTailorOutput)
        except AiProviderError as exc:
            logger.warning(
                "AI tailor request failed: endpoint=tailor status=%s code=%s",
                exc.http_status,
                exc.code,
            )
            await _log_usage(
                db,
                user_id=user_id,
                resume_id=resume.id,
                endpoint="tailor",
                target_section=None,
                provider_name=provider.provider_name,
                model_name=provider.model_name,
                usage_status=_usage_status_for_error(exc),
                error_code=exc.code,
            )
            raise _raise_provider_http_error(exc) from exc

        suggestions = _materialize_suggestions(content, parsed.suggestions, corpus=corpus)
        questions = [
            sanitize_untrusted_text(q, max_chars=300)
            for q in parsed.clarifying_questions
            if q.strip()
        ]
        not_evidenced = [
            sanitize_untrusted_text(item, max_chars=240)
            for item in parsed.requirements_not_evidenced
            if item.strip()
        ]

        await _log_usage(
            db,
            user_id=user_id,
            resume_id=resume.id,
            endpoint="tailor",
            target_section=None,
            provider_name=provider.provider_name,
            model_name=result.model,
            usage_status="succeeded",
            prompt_tokens=result.prompt_tokens,
            completion_tokens=result.completion_tokens,
            total_tokens=result.total_tokens,
            latency_ms=result.latency_ms,
        )
        quota = await _build_quota_snapshot(db, user_id=user_id, settings=settings)
    finally:
        await release_ai_quota_slot(str(user_id), slot_id, settings=settings)

    return AiTailorResponse(
        resume_id=resume.id,
        resume_revision=resume.revision,
        model=result.model,
        deterministic_comparison=deterministic_cmp,
        suggestions=suggestions,
        clarifying_questions=questions,
        requirements_not_evidenced=not_evidenced,
        injection_signals_detected=bool(injection_hits),
        disclaimer=AI_DISCLAIMER,
        quota=quota,
    )
