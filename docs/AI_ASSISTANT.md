# AI Resume Assistant (Phase 8)

## Overview

Resutex includes a strictly server-side, human-controlled AI Resume Assistant (`backend/app/services/ai/`) supporting any OpenAI-compatible `/chat/completions` provider.

**Core Principles:**
- **Backend-only credentials:** `AI_API_KEY` and provider settings live exclusively in environment variables on the backend. Never exposed to the frontend bundle, API responses, or logs.
- **Graceful degraded mode:** When `AI_API_KEY` is unset or the provider fails/times out, the editor, templates, PDF rendering, export, and deterministic ATS checker remain 100% functional.
- **Zero automatic overwrites:** AI endpoints are strictly read-only on `resumes` and `resume_versions`. Every change requires explicit user **Accept**, **Edit & Accept**, or **Reject**, then flows through standard schema validation, autosave, optimistic concurrency (`expected_revision`), and version history.
- **Phase 7 reuse:** JD tailoring directly calls `compare_job_description` from Phase 7's deterministic ATS engine instead of duplicating keyword matching.

## Environment Variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `AI_ENABLED` | `true` | Master toggle for AI endpoints. |
| `AI_PROVIDER` | `openai_compatible` | Provider label recorded in usage logs. |
| `AI_BASE_URL` | `https://api.openai.com/v1` | OpenAI-compatible base URL (`http://` or `https://`). |
| `AI_API_KEY` | *(blank)* | Secret API key (backend-only; blank activates degraded mode). |
| `AI_MODEL` | `gpt-4o-mini` | Model identifier sent to provider. |
| `AI_TEMPERATURE` | `0.2` | Sampling temperature (`0.0..1.0`). |
| `AI_TIMEOUT_SECONDS` | `25` | Request timeout (`3..120`). |
| `AI_MAX_OUTPUT_TOKENS` | `1200` | Maximum completion tokens (`128..4096`). |
| `AI_MAX_RETRIES` | `1` | Bounded retries for transient timeout/network/`5xx` only. |
| `AI_RATE_LIMIT_PER_MINUTE` | `10` | Per-user sliding-window request cap. |
| `AI_DAILY_USER_QUOTA` | `50` | Per-user 24-hour succeeded request quota (`ai_usage_logs`). |

## Safety & Privacy Guardrails

1. **PII minimization:** `build_pii_minimized_resume_context` explicitly strips `personalInfo` (`fullName`, `email`, `phone`, `location`, `website`, `linkedin`, `github`, `customLinks`) before sending context to the provider.
2. **Untrusted-input isolation:** Inputs are sanitized (HTML/control chars stripped, bounded length) and wrapped inside `<untrusted_resume_data>`, `<untrusted_job_description>`, and `<untrusted_user_context>` XML-like delimiters. Instruction-override phrases set `injection_signals_detected: true`.
3. **Strict structured output validation:** Responses are size-capped (`256 KB`), stripped of optional markdown code fences, and validated strictly against `extra="forbid"` Pydantic models.
4. **Authoritative target verification:** Every LLM suggestion's `target_section`, `entry_id`, `field`, and `highlight_index` is verified against the saved `ResumeContent`; hallucinated/non-existent targets are dropped and `original_text` is always loaded authoritatively from PostgreSQL.
5. **Factual-preservation check:** Newly introduced numeric metrics (`%`, `$`, units, multi-digit numbers) and canonical technical skills absent from the saved resume corpus trigger `unverified_additions` and an amber `factual_warning` in the UI.
6. **Privacy-preserving usage logs:** `ai_usage_logs` stores metadata only (`user_id`, `resume_id`, `endpoint`, `target_section`, `provider`, `model`, `status`, token counts, `latency_ms`, `error_code`, `created_at`) — **never** raw resume content, JD text, prompts, or PII.

## Security Limitations

- Prompt-injection regex detection is defense-in-depth and cannot guarantee detection of every obfuscated adversarial phrasing; untrusted-data isolation and explicit human review remain the primary barriers.
- Automated factual-preservation checks detect numeric tokens and curated canonical skills, so subtle semantic exaggerations (e.g., changing "assisted" to "owned") still require user verification.
- Per-user per-minute rate limiting currently uses the in-memory sliding-window limiter (Redis-backed distributed rate limiting is queued for Phase 9).
- Live external LLM smoke testing requires an operator-supplied `AI_API_KEY`; automated CI tests use `httpx.MockTransport` and protocol fakes.
