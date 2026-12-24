"""Standalone CLI entrypoint for fixture rendering, font checks, and smoke tests."""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path
from typing import cast

from resutex_render.engine import RenderingEngine
from resutex_render.registry import TemplateRegistry
from resutex_render.schemas import CompilerName, RenderError, RenderRequest, TemplateId


def _cmd_info() -> int:
    engine = RenderingEngine()
    payload = {
        "registry_version": engine.registry.registry_version,
        "templates": [t.id for t in engine.registry.list_templates()],
        "fonts": [
            {
                "id": f.id,
                "tex_family": f.tex_family,
                "fallback_family": f.fallback_family,
                "license_spdx": f.license_spdx,
            }
            for f in engine.registry.list_fonts()
        ],
        "compilers": {
            name: {
                "available": backend.is_available(),
                "version": backend.get_version(),
            }
            for name, backend in engine.compilers.items()
        },
    }
    print(json.dumps(payload, indent=2))
    return 0


def _cmd_check_fonts() -> int:
    registry = TemplateRegistry()
    try:
        proc = subprocess.run(
            ["fc-list", ":", "family"],
            capture_output=True,
            text=True,
            timeout=10,
            check=False,
        )
    except OSError:
        print(json.dumps({"error": "fc-list is not available on this host."}))
        return 2

    installed_raw = set()
    for line in proc.stdout.splitlines():
        for fam in line.split(","):
            cleaned = fam.strip()
            if cleaned:
                installed_raw.add(cleaned)

    results = {}
    missing = []
    for font in registry.list_fonts():
        found = font.tex_family in installed_raw
        results[font.id] = {
            "tex_family": font.tex_family,
            "installed": found,
            "fallback": font.fallback_family,
            "license_spdx": font.license_spdx,
        }
        if not found:
            missing.append(font.tex_family)

    print(json.dumps({"fonts": results, "missing": missing}, indent=2))
    return 1 if missing else 0


def _cmd_render(args: argparse.Namespace) -> int:
    input_path = Path(args.input)
    if not input_path.is_file():
        print(json.dumps({"error": f"Input file not found: {input_path}"}), file=sys.stderr)
        return 2

    raw = json.loads(input_path.read_text(encoding="utf-8"))
    template_id = cast(TemplateId | None, args.template)
    compiler = cast(CompilerName, args.compiler)

    try:
        request = RenderRequest.from_document_dict(
            raw,
            template_id=template_id,
            compiler=compiler,
            timeout_seconds=args.timeout,
            strict_fonts=args.strict_fonts,
            include_tex_source=bool(args.emit_tex),
        )
        engine = RenderingEngine()
        if args.tex_only:
            tex = engine.render_tex_only(request)
            if args.emit_tex:
                Path(args.emit_tex).write_text(tex, encoding="utf-8")
            else:
                print(tex)
            return 0

        result = engine.render(request)
        if args.output:
            out_path = Path(args.output)
            out_path.parent.mkdir(parents=True, exist_ok=True)
            out_path.write_bytes(result.pdf_bytes)
        if args.emit_tex and result.tex_source is not None:
            Path(args.emit_tex).write_text(result.tex_source, encoding="utf-8")

        if args.json_summary:
            print(json.dumps(result.to_summary_dict(), indent=2))
        else:
            print(
                f"Rendered {result.template_id} ({result.page_size}, "
                f"{result.page_count} page(s), {result.size_bytes} bytes, "
                f"{result.duration_ms} ms, sha256={result.sha256[:12]}...)"
            )
        return 0
    except RenderError as exc:
        print(json.dumps(exc.to_dict(), indent=2), file=sys.stderr)
        return 1


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="resutex-render",
        description="Resutex standalone LaTeX rendering CLI",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("info", help="Show registry templates, fonts, and compiler availability")
    sub.add_parser("check-fonts", help="Verify all curated font families via fc-list")

    render_p = sub.add_parser("render", help="Render a canonical resume.v1 JSON document")
    render_p.add_argument("--input", "-i", required=True, help="Path to resume.v1 JSON file")
    render_p.add_argument("--output", "-o", help="Path to write validated output PDF")
    render_p.add_argument("--template", "-t", help="Override templateId")
    render_p.add_argument(
        "--compiler",
        choices=("xelatex", "tectonic"),
        default="xelatex",
        help="Compiler backend (default: xelatex)",
    )
    render_p.add_argument("--timeout", type=float, default=20.0, help="Compile timeout in seconds")
    render_p.add_argument("--strict-fonts", action="store_true", help="Fail if font is missing")
    render_p.add_argument("--emit-tex", help="Write generated .tex source to path")
    render_p.add_argument("--tex-only", action="store_true", help="Skip PDF compilation")
    render_p.add_argument("--json-summary", action="store_true", help="Print JSON summary")

    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    if args.command == "info":
        return _cmd_info()
    if args.command == "check-fonts":
        return _cmd_check_fonts()
    if args.command == "render":
        return _cmd_render(args)
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
