import { useEffect, useState } from 'react';
import { LayoutGrid, RotateCcw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  ACCENT_PRESETS,
  FALLBACK_TEMPLATES,
  FONT_OPTIONS,
  findTemplateMeta,
  normalizeFullDesign,
} from '@/features/templates/designTokens';
import { useTemplateRegistry } from '@/features/templates/hooks';
import type {
  ContentDensity,
  DateFormat,
  FontFamilyId,
  HeadingStyle,
  LocationFormat,
  ResumeDesign,
} from '@/schemas/resume';

interface DesignCustomizationPanelProps {
  design: ResumeDesign;
  onChange: (nextDesign: ResumeDesign) => void;
  onOpenGallery: () => void;
  onResetDefaults: () => void;
}

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;

function ColorField({
  id,
  label,
  value,
  onValidChange,
}: {
  id: string;
  label: string;
  value: string;
  onValidChange: (hex: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setDraft(value);
    setInvalid(false);
  }, [value]);

  const handleTextChange = (raw: string) => {
    setDraft(raw);
    if (HEX_RE.test(raw)) {
      setInvalid(false);
      onValidChange(raw.toUpperCase());
    } else {
      setInvalid(true);
    }
  };

  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} picker`}
          value={HEX_RE.test(value) ? value : '#1E3A8A'}
          onChange={(event) => handleTextChange(event.target.value)}
          className="h-8 w-10 shrink-0 cursor-pointer rounded border border-input bg-card p-0.5"
        />
        <Input
          id={id}
          value={draft}
          onChange={(event) => handleTextChange(event.target.value)}
          aria-invalid={invalid}
          className="h-8 font-mono text-xs uppercase"
          placeholder="#1E3A8A"
        />
      </div>
      {invalid && (
        <p className="text-[11px] text-destructive">Use a 6-digit hex color (e.g., #1E3A8A).</p>
      )}
    </div>
  );
}

function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function DesignCustomizationPanel({
  design,
  onChange,
  onOpenGallery,
  onResetDefaults,
}: DesignCustomizationPanelProps) {
  const registryQuery = useTemplateRegistry();
  const catalog = registryQuery.data?.templates ?? FALLBACK_TEMPLATES;
  const fonts = registryQuery.data?.fonts ?? FONT_OPTIONS;
  const normalized = normalizeFullDesign(design, catalog);
  const activeTemplate = findTemplateMeta(normalized.templateId, catalog);

  const patch = (partial: Partial<ResumeDesign>) => {
    onChange({ ...normalized, ...partial });
  };

  const patchMargin = (side: 'top' | 'right' | 'bottom' | 'left', raw: number) => {
    const val = clamp(raw, 10, 25);
    patch({ marginsMm: { ...normalized.marginsMm, [side]: val } });
  };

  const applyMarginPreset = (mm: number) => {
    patch({ marginsMm: { top: mm, right: mm, bottom: mm, left: mm } });
  };

  return (
    <div className="space-y-6">
      {/* Active Template Card */}
      <div className="space-y-3 rounded-lg border bg-muted/30 p-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Active Template
            </p>
            <h2 className="text-base font-semibold text-foreground">{activeTemplate.name}</h2>
            <p className="text-xs text-muted-foreground">{activeTemplate.tagline}</p>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={onOpenGallery}>
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            Browse Templates
          </Button>
        </div>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-7 px-2 text-xs text-muted-foreground"
          onClick={onResetDefaults}
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset to template defaults
        </Button>
      </div>

      {/* Typography */}
      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Typography
        </h3>

        <div className="space-y-1.5">
          <Label htmlFor="design-font-family" className="text-xs">
            Font family
          </Label>
          <select
            id="design-font-family"
            value={normalized.fontFamily}
            onChange={(event) => patch({ fontFamily: event.target.value as FontFamilyId })}
            className="flex h-9 w-full rounded-md border border-input bg-card px-2.5 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {fonts.map((font) => (
              <option key={font.id} value={font.id}>
                {font.label} ({font.category})
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <Label htmlFor="design-font-size">Font size</Label>
              <span className="font-mono text-muted-foreground">{normalized.fontSizePt} pt</span>
            </div>
            <input
              id="design-font-size"
              type="range"
              min={8.5}
              max={12}
              step={0.1}
              value={normalized.fontSizePt}
              onChange={(event) =>
                patch({ fontSizePt: clamp(Number(event.target.value), 8.5, 12) })
              }
              className="w-full accent-primary"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <Label htmlFor="design-heading-scale">Heading scale</Label>
              <span className="font-mono text-muted-foreground">
                {normalized.headingScale.toFixed(2)}×
              </span>
            </div>
            <input
              id="design-heading-scale"
              type="range"
              min={1.0}
              max={1.6}
              step={0.05}
              value={normalized.headingScale}
              onChange={(event) =>
                patch({ headingScale: clamp(Number(event.target.value), 1.0, 1.6) })
              }
              className="w-full accent-primary"
            />
          </div>

          <div className="space-y-1 sm:col-span-2">
            <div className="flex justify-between text-xs">
              <Label htmlFor="design-line-spacing">Line spacing</Label>
              <span className="font-mono text-muted-foreground">
                {normalized.lineSpacing.toFixed(2)}
              </span>
            </div>
            <input
              id="design-line-spacing"
              type="range"
              min={1.0}
              max={1.6}
              step={0.02}
              value={normalized.lineSpacing}
              onChange={(event) =>
                patch({ lineSpacing: clamp(Number(event.target.value), 1.0, 1.6) })
              }
              className="w-full accent-primary"
            />
          </div>
        </div>
      </section>

      {/* Colors */}
      <section className="space-y-3 border-t pt-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Colors
        </h3>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Accent color presets">
          {ACCENT_PRESETS.map((swatch) => (
            <button
              key={swatch.value}
              type="button"
              title={swatch.label}
              aria-label={`Set accent color to ${swatch.label}`}
              onClick={() => patch({ accentColor: swatch.value })}
              className={`h-6 w-6 rounded-full border-2 transition-transform hover:scale-110 ${
                normalized.accentColor.toUpperCase() === swatch.value
                  ? 'border-foreground ring-1 ring-primary'
                  : 'border-white shadow-sm'
              }`}
              style={{ backgroundColor: swatch.value }}
            />
          ))}
        </div>

        <div className="grid gap-3">
          <ColorField
            id="design-accent-color"
            label="Accent color"
            value={normalized.accentColor}
            onValidChange={(hex) => patch({ accentColor: hex })}
          />
          <ColorField
            id="design-primary-color"
            label="Primary / heading color"
            value={normalized.primaryColor}
            onValidChange={(hex) => patch({ primaryColor: hex })}
          />
          <ColorField
            id="design-text-color"
            label="Body text color"
            value={normalized.textColor}
            onValidChange={(hex) => patch({ textColor: hex })}
          />
        </div>
      </section>

      {/* Layout & Spacing */}
      <section className="space-y-3 border-t pt-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Layout &amp; Spacing
        </h3>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="design-page-size" className="text-xs">
              Page size
            </Label>
            <select
              id="design-page-size"
              value={normalized.pageSize}
              onChange={(event) => patch({ pageSize: event.target.value as 'A4' | 'Letter' })}
              className="flex h-9 w-full rounded-md border border-input bg-card px-2.5 text-sm shadow-sm"
            >
              <option value="A4">A4 (210 × 297 mm)</option>
              <option value="Letter">US Letter (8.5 × 11 in)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="design-density" className="text-xs">
              Content density
            </Label>
            <select
              id="design-density"
              value={normalized.density}
              onChange={(event) => patch({ density: event.target.value as ContentDensity })}
              className="flex h-9 w-full rounded-md border border-input bg-card px-2.5 text-sm shadow-sm"
            >
              <option value="comfortable">Comfortable</option>
              <option value="balanced">Balanced</option>
              <option value="compact">Compact</option>
            </select>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="design-heading-style" className="text-xs">
              Section heading style
            </Label>
            <select
              id="design-heading-style"
              value={normalized.headingStyle}
              onChange={(event) => patch({ headingStyle: event.target.value as HeadingStyle })}
              className="flex h-9 w-full rounded-md border border-input bg-card px-2.5 text-sm shadow-sm"
            >
              <option value="underline">Underline</option>
              <option value="uppercase_rule">Uppercase Rule</option>
              <option value="left_bar">Left Accent Bar</option>
              <option value="clean">Clean Minimal</option>
              <option value="pill">Pill Badge</option>
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <Label htmlFor="design-section-spacing">Section spacing</Label>
            <span className="font-mono text-muted-foreground">
              {normalized.sectionSpacingPt} pt
            </span>
          </div>
          <input
            id="design-section-spacing"
            type="range"
            min={6}
            max={24}
            step={1}
            value={normalized.sectionSpacingPt}
            onChange={(event) =>
              patch({ sectionSpacingPt: clamp(Number(event.target.value), 6, 24) })
            }
            className="w-full accent-primary"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs">Page margins (mm)</Label>
            <div className="flex gap-1">
              {[
                { label: 'Narrow', mm: 11 },
                { label: 'Standard', mm: 15 },
                { label: 'Wide', mm: 20 },
              ].map((preset) => (
                <Button
                  key={preset.label}
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-6 px-2 text-[11px]"
                  onClick={() => applyMarginPreset(preset.mm)}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
              <div key={side} className="space-y-1">
                <Label htmlFor={`design-margin-${side}`} className="text-[11px] capitalize">
                  {side}
                </Label>
                <Input
                  id={`design-margin-${side}`}
                  type="number"
                  min={10}
                  max={25}
                  value={normalized.marginsMm[side]}
                  onChange={(event) => patchMargin(side, Number(event.target.value))}
                  className="h-8 text-xs"
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Formatting */}
      <section className="space-y-3 border-t pt-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Formatting
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="design-date-format" className="text-xs">
              Date format
            </Label>
            <select
              id="design-date-format"
              value={normalized.dateFormat}
              onChange={(event) => patch({ dateFormat: event.target.value as DateFormat })}
              className="flex h-9 w-full rounded-md border border-input bg-card px-2.5 text-sm shadow-sm"
            >
              <option value="month_year">Month Year (Mar 2024)</option>
              <option value="iso">ISO (2024-03)</option>
              <option value="year_only">Year only (2024)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="design-location-format" className="text-xs">
              Location format
            </Label>
            <select
              id="design-location-format"
              value={normalized.locationFormat}
              onChange={(event) => patch({ locationFormat: event.target.value as LocationFormat })}
              className="flex h-9 w-full rounded-md border border-input bg-card px-2.5 text-sm shadow-sm"
            >
              <option value="right_aligned">Right-aligned</option>
              <option value="inline">Inline with subtitle</option>
              <option value="below">Below subtitle</option>
            </select>
          </div>
        </div>
      </section>
    </div>
  );
}
