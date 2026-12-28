import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { LivingPaperStage } from '@/features/landing/LivingPaperStage';
import {
  INK_SWATCHES,
  TEMPLATE_SHOWCASE,
  type PreviewTemplateId,
  type TemplateShowcaseItem,
} from '@/features/landing/templateShowcaseData';
import { cn } from '@/lib/utils';

interface StyleChapterProps {
  selectedId: PreviewTemplateId;
  onSelect: (id: PreviewTemplateId) => void;
  activeTemplate: TemplateShowcaseItem;
  isAuthenticated: boolean;
}

export function StyleChapter({
  selectedId,
  onSelect,
  activeTemplate,
  isAuthenticated,
}: StyleChapterProps) {
  const [accentOverride, setAccentOverride] = useState<string | undefined>(undefined);
  const [headingStyle, setHeadingStyle] = useState<'editorial' | 'clean'>('editorial');

  const currentAccent = accentOverride ?? activeTemplate.accent;

  return (
    <section
      id="style"
      className="relative scroll-mt-20 border-b border-[#14171F]/10 bg-[#F1EEE7]/65 py-24 dark:border-white/10 dark:bg-[#0C0F16] sm:py-32"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55 }}
          className="mb-14 flex flex-wrap items-end justify-between gap-6"
        >
          <div className="space-y-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#B45309] dark:text-[#E09153]">
              02 — Style
            </p>
            <h2 className="font-display text-4xl font-medium leading-[1.08] tracking-tight text-[#14171F] dark:text-[#F4F1EA] sm:text-5xl">
              Six distinct layouts.{' '}
              <span className="italic text-[#B45309] dark:text-[#E09153]">Zero retyping.</span>
            </h2>
            <p className="max-w-xl text-base leading-relaxed text-[#525660] dark:text-[#9CA3AF]">
              Each layout has its own structure, rhythm, and hierarchy. Switch designs, pick an ink
              color, and fine-tune the headings without touching a single sentence.
            </p>
          </div>
          <Button asChild variant="outline" className="rounded-full border-[#14171F]/15 dark:border-white/15">
            <Link to={isAuthenticated ? '/templates' : '/register'}>
              Explore all templates
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </motion.div>

        <div className="grid items-start gap-10 lg:grid-cols-[0.82fr_1.18fr] lg:gap-12">
          {/* Left architectural selector rail */}
          <div className="space-y-8">
            <div
              className="divide-y divide-[#14171F]/10 border-y border-[#14171F]/10 dark:divide-white/10 dark:border-white/10"
              role="group"
              aria-label="Choose a layout in the style studio"
            >
              {TEMPLATE_SHOWCASE.map((tpl) => {
                const isSelected = tpl.id === selectedId;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onSelect(tpl.id)}
                    className={cn(
                      'group relative flex w-full items-start justify-between gap-4 py-4 pl-4 pr-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D98245]',
                      isSelected
                        ? 'text-[#14171F] dark:text-[#F4F1EA]'
                        : 'text-[#6B6D75] hover:text-[#14171F] dark:text-[#8E93A0] dark:hover:text-[#F4F1EA]',
                    )}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="style-chapter-active"
                        transition={{ type: 'spring', stiffness: 400, damping: 34 }}
                        className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-[#B45309] dark:bg-[#E09153]"
                      />
                    )}
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: tpl.accent }}
                        />
                        <span className="font-display text-xl font-medium leading-none">
                          {tpl.name}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#525660] dark:text-[#9CA3AF]">
                        {tpl.summary}
                      </p>
                    </div>
                    <span className="shrink-0 pt-1 text-[10px] font-semibold uppercase tracking-[0.16em] opacity-75">
                      {tpl.category}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Live Ink & Heading Controls */}
            <div className="space-y-5 rounded-2xl border border-[#14171F]/10 bg-white/70 p-5 dark:border-white/10 dark:bg-[#111520]/80">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#525660] dark:text-[#9CA3AF]">
                  Accent ink
                </span>
                {accentOverride && (
                  <button
                    type="button"
                    onClick={() => setAccentOverride(undefined)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#B45309] hover:underline dark:text-[#E09153]"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Reset
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5" role="group" aria-label="Choose accent ink color">
                {INK_SWATCHES.map((swatch) => {
                  const isActive = currentAccent.toLowerCase() === swatch.hex.toLowerCase();
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      onClick={() => setAccentOverride(swatch.hex)}
                      aria-label={`${swatch.name} ink`}
                      aria-pressed={isActive}
                      className={cn(
                        'flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D98245]',
                        isActive
                          ? 'border-[#14171F] bg-[#14171F] text-[#FAF8F3] dark:border-[#F4F1EA] dark:bg-[#F4F1EA] dark:text-[#0B0D12]'
                          : 'border-[#14171F]/15 bg-transparent text-[#3F434C] hover:border-[#14171F]/35 dark:border-white/15 dark:text-[#C5C8D1] dark:hover:border-white/35',
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className="h-3 w-3 rounded-full ring-1 ring-black/15"
                        style={{ backgroundColor: swatch.hex }}
                      />
                      {swatch.name}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-[#14171F]/10 pt-4 dark:border-white/10">
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#525660] dark:text-[#9CA3AF]">
                  Headings
                </span>
                <div className="inline-flex rounded-full border border-[#14171F]/15 bg-[#EFECE5] p-0.5 dark:border-white/15 dark:bg-[#181D2B]">
                  {(['editorial', 'clean'] as const).map((style) => {
                    const active = headingStyle === style;
                    return (
                      <button
                        key={style}
                        type="button"
                        onClick={() => setHeadingStyle(style)}
                        aria-pressed={active}
                        className={cn(
                          'rounded-full px-3 py-1 text-xs font-medium transition-colors',
                          active
                            ? 'bg-white text-[#14171F] shadow-sm dark:bg-[#F4F1EA] dark:text-[#0B0D12]'
                            : 'text-[#525660] hover:text-[#14171F] dark:text-[#9CA3AF] dark:hover:text-[#F4F1EA]',
                        )}
                      >
                        {style === 'editorial' ? 'Editorial Serif' : 'Clean Modern'}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Right press proof stage */}
          <div className="lg:sticky lg:top-24">
            <LivingPaperStage
              selectedId={selectedId}
              onSelect={onSelect}
              activeTemplate={activeTemplate}
              accentOverride={accentOverride}
              headingStyle={headingStyle}
              showSwitcher={false}
              paperTestId="style-paper-preview"
              frameLabel="LIVE PRESS PROOF · LETTER 8.5 × 11 IN"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
