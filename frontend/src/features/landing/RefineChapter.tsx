import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, RotateCcw, Sparkles } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const ORIGINAL_BULLET =
  'Helped improve the new user signup process and worked with other teams so customers could get started faster.';
const SUGGESTED_BULLET =
  'Redesigned new-member onboarding across web and mobile, cutting setup time by 40% with design and support teams.';

export function RefineChapter() {
  const [decision, setDecision] = useState<'pending' | 'accepted' | 'kept'>('pending');

  const activeBullet = decision === 'accepted' ? SUGGESTED_BULLET : ORIGINAL_BULLET;

  return (
    <section
      id="refine"
      className="relative scroll-mt-20 border-b border-[#14171F]/10 bg-[#F1EEE7]/65 py-24 dark:border-white/10 dark:bg-[#0C0F16] sm:py-32"
    >
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[0.86fr_1.14fr] lg:gap-16">
        {/* Left editorial column */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55 }}
          className="space-y-6"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#B45309] dark:text-[#E09153]">
            04 — Refine
          </p>
          <h2 className="font-display text-4xl font-medium leading-[1.08] tracking-tight text-[#14171F] dark:text-[#F4F1EA] sm:text-5xl">
            Sharper phrasing. <br />
            <span className="italic text-[#B45309] dark:text-[#E09153]">
              Still 100% your truth.
            </span>
          </h2>
          <p className="max-w-md text-base leading-relaxed text-[#525660] dark:text-[#9CA3AF]">
            Get calm, clear writing suggestions built only from the facts you already entered.
            Compare side by side, tweak a word, or ignore it completely. Nothing changes unless you
            approve it.
          </p>

          <ul className="space-y-3 border-t border-[#14171F]/10 pt-6 text-sm text-[#3F434C] dark:border-white/10 dark:text-[#C5C8D1]">
            <li className="flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#B45309] dark:bg-[#E09153]" />
              Side-by-side comparison before anything updates
            </li>
            <li className="flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#B45309] dark:bg-[#E09153]" />
              Never invents numbers, titles, or skills
            </li>
            <li className="flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#B45309] dark:bg-[#E09153]" />
              Accept, edit, or keep your original anytime
            </li>
          </ul>
        </motion.div>

        {/* Right interactive suggestion workbench */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.6 }}
          className="space-y-4 rounded-2xl border border-[#14171F]/10 bg-white/80 p-5 shadow-xl backdrop-blur-sm dark:border-white/10 dark:bg-[#10131B]/90 sm:p-7"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {/* Original card */}
            <div className="rounded-xl border border-[#14171F]/10 bg-[#FAF8F3] p-4 dark:border-white/10 dark:bg-[#161A24]">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#6B6D75] dark:text-[#8E93A0]">
                Original
              </p>
              <p className="text-sm leading-relaxed text-[#525660] dark:text-[#9CA3AF]">
                {ORIGINAL_BULLET}
              </p>
            </div>

            {/* Suggested card */}
            <div className="rounded-xl border border-[#B45309]/40 bg-[#B45309]/[0.06] p-4 dark:border-[#E09153]/40 dark:bg-[#E09153]/[0.09]">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#B45309] dark:text-[#E09153]">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Suggested
                </p>
                {decision === 'accepted' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
                    <Check className="h-3 w-3" aria-hidden="true" />
                    Applied
                  </span>
                )}
              </div>
              <p className="text-sm leading-relaxed text-[#14171F] dark:text-[#F4F1EA]">
                {SUGGESTED_BULLET}
              </p>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-[#6B6D75] dark:text-[#8E93A0]">
            <strong className="font-semibold text-[#3F434C] dark:text-[#C5C8D1]">
              Why this helps:
            </strong>{' '}
            Leads with a clear action verb and puts the measurable outcome already in your notes
            front and center.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {decision !== 'accepted' ? (
              <Button
                type="button"
                onClick={() => setDecision('accepted')}
                className="rounded-full bg-[#14171F] text-[#FAF8F3] hover:bg-[#14171F]/90 dark:bg-[#F4F1EA] dark:text-[#0B0D12] dark:hover:bg-[#F4F1EA]/90"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                Accept suggestion
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => setDecision('pending')}
                className="rounded-full border-[#14171F]/20 dark:border-white/20"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Undo change
              </Button>
            )}

            {decision !== 'accepted' && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => setDecision('kept')}
                className="rounded-full text-[#525660] hover:text-[#14171F] dark:text-[#9CA3AF] dark:hover:text-[#F4F1EA]"
              >
                Keep original
              </Button>
            )}

            {decision === 'kept' && (
              <span className="text-xs text-[#6B6D75] dark:text-[#8E93A0]">
                Original kept — nothing changed.
              </span>
            )}
          </div>

          {/* Live applied resume snippet */}
          <div className="atelier-paper-shadow mt-2 rounded-[6px] bg-[#FAF8F3] p-4 text-[#1A1D24]">
            <p className="mb-1.5 text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#B45309]">
              Live preview · Northstar Health
            </p>
            <AnimatePresence mode="wait">
              <motion.p
                key={decision === 'accepted' ? 'applied' : 'original'}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.25 }}
                data-testid="refine-live-bullet"
                className={cn(
                  'rounded px-2 py-1 text-xs leading-relaxed transition-colors',
                  decision === 'accepted'
                    ? 'bg-emerald-600/10 font-medium text-[#111318]'
                    : 'text-[#353942]',
                )}
              >
                • {activeBullet}
              </motion.p>
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
