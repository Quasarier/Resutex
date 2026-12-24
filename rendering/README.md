# Resutex Rendering Engine

This directory is reserved for the independent, security-isolated LaTeX (XeLaTeX) rendering engine and ARQ worker runtime (**Phase 5**).

## Planned Responsibilities

- Consumes canonical `shared/schemas/resume.v1.schema.json` payloads and `shared/templates/registry.json`.
- Zero dependencies on FastAPI or React.
- Uses **XeLaTeX** inside an offline TeX Live Linux container (`Tectonic` evaluated only as an optional adapter).
- Uses permissive PDF inspection libraries (`pypdf`, `pdfplumber`, `pypdfium2`) rather than `PyMuPDF` by default.
- Managed with **`uv`**.
