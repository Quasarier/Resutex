# Resutex Rendering Engine

Standalone, isolated, security-hardened LaTeX (`XeLaTeX`) PDF rendering package for Resutex (**Phase 5**).

Full architecture, font licenses, security boundaries, and testing guide: [../docs/RENDERING_ENGINE.md](../docs/RENDERING_ENGINE.md).

## Key Properties

- Zero dependencies on FastAPI (`backend/`) or React (`frontend/`).
- Consumes canonical `shared/schemas/resume.v1.schema.json` and `shared/templates/registry.json`.
- Supports all **6 distinct templates** (`classic`, `academic`, `modern`, `minimal`, `technical`, `compact`) and all **12 resume sections**.
- Primary compiler: **XeLaTeX** in an offline Debian Bookworm TeX Live Linux container (`Tectonic` included only as an optional `--only-cached --untrusted` adapter).
- Permissive PDF validation stack only: **`pypdf`**, **`pdfplumber`**, **`pypdfium2`** (no `PyMuPDF`).
- Managed with **`uv`**.

## Quick Commands

```powershell
# Host static & unit checks (no TeX required)
cd rendering
uv sync
uv run ruff check .
uv run ruff format --check .
uv run mypy resutex_render
uv run pytest -v

# Docker offline test run
docker build -f infrastructure/docker/rendering.Dockerfile --target test -t resutex-rendering-test:local .
docker run --rm --network=none --read-only --tmpfs /tmp:rw,noexec,nosuid,size=256m --cpus=2 --memory=1g `
  -e RUN_LATEX_TESTS=1 resutex-rendering-test:local
```
