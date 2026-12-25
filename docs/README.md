# Resutex Technical Documentation

Living technical documentation maintained as each corresponding phase lands:

- [API.md](./API.md) — REST API contract & authentication flows (Phase 1–2)
- [DATABASE.md](./DATABASE.md) — PostgreSQL schema, indexes, and Alembic migration guide (Phase 2)
- [RENDERING_ENGINE.md](./RENDERING_ENGINE.md) — XeLaTeX compilation pipeline, escaping, sandbox model, font licenses, and Tectonic evaluation (Phase 5)
- [ATS_ANALYSIS.md](./ATS_ANALYSIS.md) — Deterministic ATS validation engine, scoring formula, PDF inspection heuristics, and limitations (Phase 7)
- [AI_ASSISTANT.md](./AI_ASSISTANT.md) — Server-side OpenAI-compatible AI assistant, anti-hallucination guardrails, usage controls, and privacy model (Phase 8)
- [SECURITY.md](./SECURITY.md) — Security architecture, threat model, and Phase 9/10 audit findings by severity
- [OPERATIONS.md](./OPERATIONS.md) — Health/readiness probes, backup/restore runbook, orphaned artifact cleanup, Redis & worker recovery, and deployment-critical env vars
- [DEPLOYMENT.md](./DEPLOYMENT.md) — Production hosting evaluation, estimated costs, Vercel + Render + Cloudflare R2 deployment steps, and `docker-compose.prod.yml` runbook

Root specifications:
- [../ARCHITECTURE.md](../ARCHITECTURE.md)
- [../MASTER_ROADMAP.md](../MASTER_ROADMAP.md)
- [../AGENTS.md](../AGENTS.md)
