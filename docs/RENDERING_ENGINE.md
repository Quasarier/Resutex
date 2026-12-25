# Resutex Rendering Engine (`rendering/`)

**Phase:** 5 — LaTeX Document Rendering Engine  
**Primary Compiler:** XeLaTeX (offline TeX Live on Debian Bookworm)  
**Optional Adapter:** Tectonic (`--only-cached --untrusted`, evaluation only)  
**Package Manager:** `uv` (`rendering/pyproject.toml`, `rendering/uv.lock`)

---

## 1. Architecture & Component Boundaries

The rendering engine is a standalone Python 3.12 package (`resutex_render`) with **zero imports** from `backend/` (FastAPI) or `frontend/` (React). It consumes canonical `resume.v1` JSON documents and returns validated PDF artifacts ready for Phase 6 asynchronous Redis/ARQ orchestration.

```text
rendering/resutex_render/
├── schemas.py             # Strict Pydantic v2 resume.v1 + RenderRequest/Result/Error
├── registry.py            # shared/templates/registry.json + curated FontSpec registry
├── escaper.py             # LaTeX special-char escaper, BiDi/control strip, URL allowlist
├── normalizer.py          # Date formatting, ordering, empty pruning, typography tokens
├── generator.py           # Jinja2 (TeX-safe custom delimiters) + pre-escaped context
├── diagnostics.py         # Log path redaction & structured error classification
├── validator.py           # Permissive PDF validator (pypdf, pdfplumber, pypdfium2)
├── engine.py              # High-level RenderingEngine orchestrator
├── cli.py                 # Standalone CLI (resutex-render)
├── compilers/
│   ├── base.py            # CompilerBackend ABC & CompilationOutput
│   ├── xelatex.py         # Hardened primary XeLaTeX backend
│   └── tectonic.py        # Minimal optional offline Tectonic adapter
└── templates/
    ├── _preamble.tex.j2   # Geometry, fontspec, xcolor, hyperref, metadata
    ├── _macros.tex.j2     # Shared heading styles, entry headers, date rail, tags, bullets
    ├── _sections.tex.j2   # Reusable Jinja2 macros for all 12 resume sections
    ├── classic.tex.j2     # Centered single-column serif layout
    ├── academic.tex.j2    # Left date-rail CV layout
    ├── modern.tex.j2      # Dark banner header + asymmetric 2-col paracol sidebar
    ├── minimal.tex.j2     # Swiss editorial left-aligned layout
    ├── technical.tex.j2   # Left accent stripe, mono chips, 2-col skill matrix, tech tags
    └── compact.tex.j2     # Split 2-col header, dense single-page rhythm
```

### Compilation Pipeline

1. **Validate:** Strict Pydantic v2 validation against `ResumeDocumentV1` / `RenderRequest` (`extra="forbid"`).
2. **Normalize:** Resolves template metadata, font family, typography bounds, date formats (`month_year`, `iso`, `year_only`), section order, hidden sections, empty section pruning, and `expected_text_tokens`. Unsafe URLs (`javascript:`, `data:`, `file:`, `ftp:`, etc.) are dropped.
3. **Escape & Generate:** Every untrusted string is escaped *before* Jinja2 rendering. Jinja2 uses TeX-safe delimiters (`\BLOCK{...}`, `\VAR{...}`, `\#{...}`) so LaTeX braces and comments never collide with template syntax.
4. **Compile (Isolated):** Runs `xelatex` in an ephemeral temporary directory cleaned up in `finally` with restricted `texmf.cnf`, `-no-shell-escape`, stripped environment variables, POSIX `rlimit` caps, and wall-clock timeout.
5. **Validate PDF:** Verifies `%PDF-` header, size bounds, structural parse (`pypdf`), text extraction & blank/corruption detection (`pdfplumber`), secondary parse & page dimensions (`pypdfium2`), font metadata, expected resume text tokens, and SHA-256 digest.
6. **Return Result:** Returns `RenderResult` (`pdf_bytes`, `sha256`, `page_count`, `size_bytes`, `duration_ms`, `compiler`, `template_id`, `template_version`, `page_size`, `diagnostics`, `metadata`) or raises sanitized `RenderError`.

---

## 2. Six LaTeX Templates (Phase 4 Parity)

| Template ID | Layout Architecture | Default Font | Default Page | Key Structural Elements |
| :--- | :--- | :--- | :--- | :--- |
| `classic` | Single-column centered | `source-serif-4` | A4 | Centered serif header, italic accent headline, horizontal accent rule |
| `academic` | Left date rail (CV) | `liberation-serif` | A4 | `CURRICULUM VITAE` header, 2-col labeled contacts, page-break-safe `\rtDateRail` |
| `modern` | Asymmetric 2-col sidebar | `inter` | A4 | Dark `rtPrimary` banner with left accent stripe, tinted `paracol` sidebar (`skills`, `languages`, `certifications`) |
| `minimal` | Editorial Swiss | `inter` | A4 | High-whitespace left-aligned header, quiet uppercase headings, restrained ornament |
| `technical` | Engineering grid | `ibm-plex-sans` + `jetbrains-mono` | Letter | Left accent bar header, mono contact chips, 2-col bordered skill matrix, mono project tags |
| `compact` | High-density split header | `tex-gyre-heros` | Letter | Uppercase left name/headline + right-aligned stacked contacts, tight margins & spacing |

All 12 canonical resume sections are supported across every template: `personalInfo`, `summary`, `education`, `workExperience`, `internships`, `projects`, `skills`, `certifications`, `achievements`, `publications`, `languages`, and `customSections`.

---

## 3. Curated Fonts, Licenses & Attribution

All six font families are bundled locally inside the Docker image at build time. **Zero font downloads occur at render time.**

| Font ID | TeX / Fontconfig Family | Fallback | Source in Image | License | Attribution |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `inter` | `Inter` | `TeX Gyre Heros` | Debian `fonts-inter` | SIL OFL 1.1 | The Inter Project Authors (Rasmus Andersson) |
| `source-serif-4` | `Source Serif 4` | `Liberation Serif` | Pinned `adobe-fonts/source-serif` (`4.005R` OTF) | SIL OFL 1.1 | Adobe (Frank Grießhammer) |
| `ibm-plex-sans` | `IBM Plex Sans` | `TeX Gyre Heros` | Pinned `IBM/plex` (`@ibm/plex-sans@1.0.0` OTF) | SIL OFL 1.1 | IBM Corp. (Mike Abbink, Bold Monday) |
| `jetbrains-mono` | `JetBrains Mono` | `Latin Modern Mono` | Debian `fonts-jetbrains-mono` | SIL OFL 1.1 | JetBrains s.r.o. |
| `liberation-serif` | `Liberation Serif` | `Latin Modern Roman` | Debian `fonts-liberation` | SIL OFL 1.1 | Ascender Corp. / Red Hat, Inc. |
| `tex-gyre-heros` | `TeX Gyre Heros` | `Latin Modern Sans` | Debian `fonts-texgyre` | GUST Font License (`GFL-1.0`) | Bogusław Jackowski & Janusz M. Nowacki (GUST) |

Build-time verification (`infrastructure/docker/rendering.Dockerfile`) runs `fc-cache -f -v` and asserts via `fc-list : family` that all six families are indexed locally before the image build succeeds.

### PDF & Runtime Dependency License Audit (No AGPLv3 / No `PyMuPDF`)

Verified directly from installed `rendering/.venv` package metadata:

| Package | Version | License |
| :--- | :--- | :--- |
| `pypdf` | `7.4.2` | `BSD-3-Clause` |
| `pdfplumber` | `0.11.11` | `MIT License` |
| `pdfminer.six` | `20260107` | `MIT` |
| `pypdfium2` | `5.16.0` | `BSD-3-Clause, Apache-2.0` |
| `pillow` | `13.0.0` | `MIT-CMU` |
| `pydantic` | `2.14.4` | `MIT` |
| `Jinja2` | `3.1.6` | `BSD License` |
| `MarkupSafe` | `3.0.4` | `BSD-3-Clause` |
| `jsonschema` | `4.26.0` | `MIT` |
| `cryptography` | `51.0.1` | `Apache-2.0 OR BSD-3-Clause` |
| `cffi` | `2.1.1` | `MIT-0` |

`PyMuPDF` (`fitz`) is **excluded** due to AGPLv3 licensing obligations.

---

## 4. Security Boundaries & Defense-in-Depth

Resume content is always treated as **untrusted input**:

1. **No Raw User LaTeX:** Only canonical structured JSON is accepted; raw TeX is never stored or executed.
2. **Complete Escaping:** Single-pass regex escaping handles `\`, `{`, `}`, `$`, `&`, `%`, `#`, `_`, `~`, `^`, `[`, `]`, `<`, and `>`. NUL bytes, C0/C1 control chars, and Unicode BiDi override/isolate controls (`U+200E/F`, `U+202A–202E`, `U+2066–2069`) are stripped.
3. **Strict URL Allowlist:** Only `http://`, `https://`, and `mailto:` URLs without control characters, whitespace, backslashes, or quotes are permitted. Disallowed URLs (`javascript:`, `data:`, `file:`, `vbscript:`, `ftp:`) are stripped before template rendering. Safe URLs have `%`, `#`, `{`, `}`, `\`, `~`, `^` escaped inside `\href{...}{...}`.
4. **Compiler Hardening:**
   - Invoked with `-no-shell-escape -interaction=nonstopmode -halt-on-error -file-line-error`.
   - Loaded with read-only `infrastructure/tex/texmf.cnf`:
     - `shell_escape = f`, `shell_escape_commands =`
     - `openin_any = p` (paranoid read restriction)
     - `openout_any = r` (restricted write mode)
     - `parse_first_line = f`
5. **Process & Environment Isolation:**
   - Stripped subprocess `env`: passes only `PATH`, `HOME=<workdir>`, `TMPDIR=<workdir>`, `XDG_CACHE_HOME=<workdir>/.cache`, `TEXMFCNF`, optional `OSFONTDIR`, `LC_ALL=C.UTF-8`, `SOURCE_DATE_EPOCH=0`, and `FORCE_SOURCE_DATE=1`. Zero inherited DB/API/JWT secrets.
   - Isolated ephemeral `TemporaryDirectory` cleaned up in `finally`.
   - POSIX `RLIMIT_CPU` and `RLIMIT_FSIZE` limits applied on Linux alongside hard wall-clock `timeout`.
6. **Container Isolation (`infrastructure/docker/rendering.Dockerfile`):**
   - Runs as unprivileged user `renderer` (`uid 10001`, `gid 10001`).
   - `curl` and `unzip` are purged from the final image after font installation.
   - Docker Compose profile & tests run with `--network=none --read-only --tmpfs /tmp:rw,noexec,nosuid,size=256m --cpus=2 --memory=1g`.
7. **Sanitized Diagnostics:** Absolute paths (`/tmp/...`, `/app/...`, `/etc/...`, `/home/...`, `C:\...`) are redacted before surfacing log excerpts.

---

## 5. Error Codes

| Code | Meaning |
| :--- | :--- |
| `VALIDATION_ERROR` | Input JSON failed `resume.v1` Pydantic validation |
| `TEMPLATE_NOT_FOUND` | Unknown `templateId` not present in `shared/templates/registry.json` |
| `FONT_MISSING` | Unsupported font ID or `fontspec` / strict-font missing-font failure |
| `TIMEOUT` | Compilation exceeded wall-clock timeout or CPU cap |
| `COMPILE_ERROR` | Non-zero compiler exit (excluding font/timeout) |
| `COMPILER_UNAVAILABLE` | Requested compiler executable (`xelatex` / `tectonic`) not installed |
| `OUTPUT_MISSING` | Compiler exited 0 without creating `resume.pdf` |
| `PDF_INVALID` | Failed PDF header, size, structure, page limit, blank-page, geometry, corruption, or expected-text check |
| `INTERNAL_ERROR` | Unexpected runtime/configuration error |

---

## 6. Determinism

`XeLaTeXBackend` sets `SOURCE_DATE_EPOCH=0` and `FORCE_SOURCE_DATE=1` inside the sanitized compiler environment so PDF creation/modification timestamps are deterministic. Consecutive renders of identical canonical inputs are verified by `test_deterministic_output_metadata_and_checksum`.

---

## 7. Tectonic Evaluation Notes

Tectonic is implemented only as an optional `CompilerBackend` adapter (`resutex_render.compilers.tectonic.TectonicBackend`) enforcing `--only-cached` and `--untrusted`.

- **Why XeLaTeX remains primary:** Tectonic downloads TeX bundles from the network by default, conflicting with Resutex's zero-network offline container requirement unless a large custom bundle cache is pre-populated and maintained. XeLaTeX with Debian Bookworm slim TeX Live gives predictable offline builds, native `texmf.cnf` hardening (`openin_any = p`, `shell_escape = f`), mature `fontspec`/`paracol` compatibility, and deterministic `SOURCE_DATE_EPOCH` behavior with zero extra bundle tooling.
- **When to revisit Tectonic:** Only if container image size or multi-pass cold-start latency becomes a bottleneck in Phase 9/10 optimization.

---

## 8. Local Development & Docker Testing

### Host Static & Unit Tests (No TeX Required)

```powershell
cd rendering
uv sync
uv run ruff check .
uv run ruff format --check .
uv run mypy resutex_render
uv run pytest -v
```

### Build & Test Inside Offline Non-Root Docker Container

```powershell
# Build runtime and test stages
docker build -f infrastructure/docker/rendering.Dockerfile --target runtime -t resutex-rendering:local .
docker build -f infrastructure/docker/rendering.Dockerfile --target test -t resutex-rendering-test:local .

# Check all 6 curated fonts offline
docker run --rm --network=none --read-only --tmpfs /tmp:rw,noexec,nosuid,size=256m --cpus=2 --memory=1g `
  resutex-rendering:local check-fonts

# Run full unit + XeLaTeX PDF regression suite offline
docker run --rm --network=none --read-only --tmpfs /tmp:rw,noexec,nosuid,size=256m --cpus=2 --memory=1g `
  -e RUN_LATEX_TESTS=1 resutex-rendering-test:local

# Render a fixture via CLI
docker run --rm --network=none --read-only --tmpfs /tmp:rw,noexec,nosuid,size=256m --cpus=2 --memory=1g `
  resutex-rendering:local render --input /shared/fixtures/valid_complete.json --output /tmp/out.pdf `
  --template classic --strict-fonts --json-summary
```

### Docker Compose Profile

The standalone CLI `rendering` service remains available under `profiles: ["rendering"]` (`network_mode: none`):

```powershell
docker compose --profile rendering build rendering
```

### Asynchronous Redis + ARQ Worker (Phase 6)

`rendering/resutex_render/worker.py` wraps `RenderingEngine` in an ARQ worker (`arq resutex_render.worker.WorkerSettings`) with **zero FastAPI imports**:

- **Network isolation:** In `docker-compose.yml`, `rendering-worker` attaches exclusively to `resutex-internal` (`internal: true` — no outbound internet access), runs as non-root `renderer` (`uid 10001`), uses a read-only root filesystem with `/tmp` tmpfs (`noexec,nosuid,size=256m`), and caps CPU/memory (`2.0` CPUs, `1g` RAM).
- **Subprocess secret isolation:** Even though the worker reads `DATABASE_URL` and `REDIS_URL` to update job rows and dequeue jobs, `XeLaTeXBackend.compile` passes a strictly stripped environment to `xelatex`, so DB/Redis credentials are never visible to TeX compilation.
- **Artifact volume:** `rendering-worker` writes validated PDFs atomically to `resutex_artifacts:/var/lib/resutex/artifacts:rw`, while `backend` mounts the same volume read-only (`:ro`).
- **Retry & restart recovery:** Transient/retryable errors (`TIMEOUT`, `OUTPUT_MISSING`, `INTERNAL_ERROR`) trigger exponential-backoff `arq.Retry` up to `max_attempts`; non-retryable errors mark `failed` immediately. On startup, `recover_interrupted_jobs` re-queues or fails any rows left in `processing` after an unclean worker restart.
- **Host port mapping:** Redis maps `${REDIS_HOST_PORT:-6380}:6379` to avoid host port `6379` conflicts.
