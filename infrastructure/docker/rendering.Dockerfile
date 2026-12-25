# Resutex Isolated Offline XeLaTeX Rendering Container
# Multi-stage build:
#   - runtime: minimal non-root rendering engine image (no dev deps)
#   - test: includes pytest/ruff/mypy + rendering tests for offline verification

FROM python:3.12-slim-bookworm AS base

ENV DEBIAN_FRONTEND=noninteractive \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_SYSTEM_PYTHON=0 \
    RESUTEX_TEXMFCNF=/etc/resutex/tex \
    RESUTEX_SHARED_DIR=/shared

COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/

# Install lean TeX Live (XeLaTeX), PDF/font tooling, and Debian-packaged curated fonts
RUN apt-get update && apt-get install -y --no-install-recommends \
      texlive-xetex \
      texlive-latex-base \
      texlive-latex-recommended \
      texlive-latex-extra \
      texlive-fonts-recommended \
      lmodern \
      fonts-texgyre \
      fonts-liberation \
      fonts-jetbrains-mono \
      fonts-inter \
      fontconfig \
      ca-certificates \
      curl \
      unzip \
    && rm -rf /var/lib/apt/lists/*

# Bundle Source Serif 4 and IBM Plex Sans (both SIL OFL 1.1) locally for offline rendering
ARG SOURCE_SERIF_URL=https://github.com/adobe-fonts/source-serif/releases/download/4.005R/source-serif-4.005_Desktop.zip
ARG IBM_PLEX_SANS_URL=https://github.com/IBM/plex/releases/download/%40ibm%2Fplex-sans%401.0.0/ibm-plex-sans.zip
RUN set -eux; \
    mkdir -p /usr/local/share/fonts/resutex/source-serif-4 /usr/local/share/fonts/resutex/ibm-plex-sans /usr/share/doc/resutex-fonts /tmp/fonts; \
    curl -fsSL "${SOURCE_SERIF_URL}" -o /tmp/fonts/source-serif.zip; \
    unzip -q /tmp/fonts/source-serif.zip -d /tmp/fonts/ss4; \
    find /tmp/fonts/ss4 -type f -path '*/OTF/*.otf' -exec cp {} /usr/local/share/fonts/resutex/source-serif-4/ \;; \
    find /tmp/fonts/ss4 -type f -iname '*license*' -exec cp {} /usr/share/doc/resutex-fonts/source-serif-4-license.txt \; || true; \
    curl -fsSL "${IBM_PLEX_SANS_URL}" -o /tmp/fonts/ibm-plex-sans.zip; \
    unzip -q /tmp/fonts/ibm-plex-sans.zip -d /tmp/fonts/plex; \
    find /tmp/fonts/plex -type f \( -path '*/complete/otf/*.otf' -o -path '*/otf/*.otf' -o -name '*.otf' \) -exec cp {} /usr/local/share/fonts/resutex/ibm-plex-sans/ \;; \
    find /tmp/fonts/plex -type f -iname '*license*' -exec cp {} /usr/share/doc/resutex-fonts/ibm-plex-sans-license.txt \; || true; \
    rm -rf /tmp/fonts; \
    # Ensure TeX Gyre Heros OTF files are visible to fontconfig if packaged under texmf
    if [ -d /usr/share/texmf/fonts/opentype/public/tex-gyre ]; then \
      ln -sfn /usr/share/texmf/fonts/opentype/public/tex-gyre /usr/local/share/fonts/resutex/tex-gyre; \
    fi; \
    fc-cache -f -v; \
    # Fail the build immediately if any of the 6 curated font families is missing offline
    for family in "Inter" "Source Serif 4" "IBM Plex Sans" "JetBrains Mono" "Liberation Serif" "TeX Gyre Heros"; do \
      echo "Checking font family: ${family}"; \
      fc-list : family | grep -Fxq "${family}" || fc-list : family | grep -q "${family}"; \
    done

# Purge download utilities from the final runtime image
RUN apt-get purge -y --auto-remove curl unzip && rm -rf /var/lib/apt/lists/*

# Install hardened read-only texmf.cnf
COPY infrastructure/tex/texmf.cnf /etc/resutex/tex/texmf.cnf
RUN chmod 444 /etc/resutex/tex/texmf.cnf

# Create dedicated unprivileged user and artifact storage directory
RUN groupadd --gid 10001 renderer && useradd --uid 10001 --gid 10001 --create-home --shell /usr/sbin/nologin renderer \
    && mkdir -p /var/lib/resutex/artifacts \
    && chown -R renderer:renderer /var/lib/resutex/artifacts

WORKDIR /app
COPY shared /shared
COPY rendering/pyproject.toml rendering/uv.lock ./
COPY rendering/resutex_render ./resutex_render

FROM base AS runtime
RUN uv sync --frozen --no-dev && chown -R renderer:renderer /app /shared /var/lib/resutex/artifacts
USER renderer
ENV PATH="/app/.venv/bin:${PATH}"
ENTRYPOINT ["resutex-render"]
CMD ["info"]

FROM base AS test
COPY rendering/tests ./tests
RUN uv sync --frozen && chown -R renderer:renderer /app /shared /var/lib/resutex/artifacts
USER renderer
ENV PATH="/app/.venv/bin:${PATH}" \
    RUN_LATEX_TESTS=1
CMD ["pytest", "-v"]

FROM runtime AS worker
ENTRYPOINT ["arq"]
CMD ["resutex_render.worker.WorkerSettings"]
