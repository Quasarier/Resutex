import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDown, ArrowUp, Check, GripVertical, History, RotateCcw } from 'lucide-react';

import { cn } from '@/lib/utils';

interface OutlineSection {
  id: string;
  label: string;
  detail: string;
  lines: number;
}

const INITIAL_SECTIONS: OutlineSection[] = [
  { id: 'experience', label: 'Work Experience', detail: '2 roles · measurable results', lines: 3 },
  { id: 'projects', label: 'Key Projects', detail: '1 featured highlight', lines: 2 },
  { id: 'education', label: 'Education', detail: 'B.A. Economics · UT Austin', lines: 2 },
  { id: 'skills', label: 'Core Skills', detail: 'Strategy, Roadmaps, Research', lines: 1 },
];

const LATEST_SUMMARY =
  'Product leader focused on onboarding clarity, customer research, and calm cross-team execution.';
const EARLIER_SUMMARY =
  'Experienced product manager who worked on web and mobile features for healthcare customers.';

const REORDER_SPRING = { type: 'spring' as const, stiffness: 380, damping: 32 };

export function WriteChapter() {
  const [sections, setSections] = useState<OutlineSection[]>(INITIAL_SECTIONS);
  const [version, setVersion] = useState<number>(4);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [restoredEarlier, setRestoredEarlier] = useState<boolean>(false);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const triggerSave = (nextVersion?: number) => {
    setSaveState('saving');
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      setVersion((prev) => nextVersion ?? prev + 1);
      setSaveState('saved');
    }, 360);
  };

  const moveSection = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    setSections((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      if (!moved) return prev;
      next.splice(target, 0, moved);
      return next;
    });
    triggerSave();
  };

  const handleToggleSnapshot = () => {
    setRestoredEarlier((prev) => {
      const goingEarlier = !prev;
      triggerSave(goingEarlier ? 2 : 5);
      return goingEarlier;
    });
  };

  return (
    <section
      id="write"
      className="relative scroll-mt-20 border-b border-[#14171F]/10 py-24 dark:border-white/10 sm:py-32"
    >
      <div className="mx-auto grid max-w-6xl items-start gap-12 px-4 sm:px-6 lg:grid-cols-[0.88fr_1.12fr] lg:gap-16">
        {/* Left editorial narrative */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-6 lg:sticky lg:top-28"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#B45309] dark:text-[#E09153]">
            01 — Write
          </p>
          <h2 className="font-display text-4xl font-medium leading-[1.08] tracking-tight text-[#14171F] dark:text-[#F4F1EA] sm:text-5xl">
            Write once. <br />
            <span className="italic text-[#B45309] dark:text-[#E09153]">Reorder anything.</span>
          </h2>
          <p className="max-w-md text-base leading-relaxed text-[#525660] dark:text-[#9CA3AF]">
            Organize your career across twelve guided sections — from work history and projects to
            awards and languages. Every change saves quietly in the background, and past versions
            are always one click away.
          </p>

          <dl className="grid grid-cols-2 gap-6 border-t border-[#14171F]/10 pt-6 dark:border-white/10">
            <div>
              <dt className="text-xs font-medium text-[#6B6D75] dark:text-[#8E93A0]">
                Guided sections
              </dt>
              <dd className="font-display mt-1 text-3xl text-[#14171F] dark:text-[#F4F1EA]">12</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-[#6B6D75] dark:text-[#8E93A0]">
                Saved history
              </dt>
              <dd className="font-display mt-1 text-3xl text-[#14171F] dark:text-[#F4F1EA]">
                Always
              </dd>
            </div>
          </dl>
        </motion.div>

        {/* Right interactive reorder + snapshot panel */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-2xl border border-[#14171F]/10 bg-white/75 p-5 shadow-xl backdrop-blur-sm dark:border-white/10 dark:bg-[#10131B]/85 sm:p-7"
        >
          {/* Top toolbar with live save status */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#14171F]/10 pb-4 dark:border-white/10">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors',
                  saveState === 'saving'
                    ? 'bg-[#B45309]/[0.12] text-[#B45309] dark:bg-[#E09153]/15 dark:text-[#E09153]'
                    : 'bg-emerald-600/10 text-emerald-700 dark:bg-emerald-400/12 dark:text-emerald-300',
                )}
                aria-live="polite"
              >
                {saveState === 'saving' ? (
                  <>
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
                    Saving…
                  </>
                ) : (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Saved · Version {version}
                  </>
                )}
              </span>
            </div>

            <button
              type="button"
              onClick={handleToggleSnapshot}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#14171F]/15 bg-transparent px-3 py-1 text-xs font-medium text-[#3F434C] transition-colors hover:border-[#B45309]/50 hover:text-[#B45309] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D98245] dark:border-white/15 dark:text-[#C5C8D1] dark:hover:border-[#E09153]/50 dark:hover:text-[#E09153]"
            >
              {restoredEarlier ? (
                <>
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Back to latest
                </>
              ) : (
                <>
                  <History className="h-3.5 w-3.5" aria-hidden="true" />
                  Restore earlier draft
                </>
              )}
            </button>
          </div>

          <div className="grid gap-6 md:grid-cols-[1.05fr_0.95fr]">
            {/* Reorderable section list */}
            <div className="space-y-2.5">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#6B6D75] dark:text-[#8E93A0]">
                Try reordering sections
              </p>
              {sections.map((section, index) => (
                <motion.div
                  key={section.id}
                  layout
                  transition={REORDER_SPRING}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#14171F]/10 bg-[#FAF8F3] px-3.5 py-3 shadow-sm dark:border-white/10 dark:bg-[#161A24]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <GripVertical
                      className="h-4 w-4 shrink-0 text-[#9CA3AF]"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#14171F] dark:text-[#F4F1EA]">
                        {section.label}
                      </p>
                      <p className="truncate text-[11px] text-[#6B6D75] dark:text-[#8E93A0]">
                        {section.detail}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveSection(index, -1)}
                      disabled={index === 0}
                      aria-label={`Move ${section.label} up`}
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-[#14171F]/10 text-[#525660] transition-colors hover:border-[#B45309]/50 hover:text-[#B45309] disabled:opacity-30 dark:border-white/10 dark:text-[#9CA3AF] dark:hover:border-[#E09153]/50 dark:hover:text-[#E09153]"
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSection(index, 1)}
                      disabled={index === sections.length - 1}
                      aria-label={`Move ${section.label} down`}
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-[#14171F]/10 text-[#525660] transition-colors hover:border-[#B45309]/50 hover:text-[#B45309] disabled:opacity-30 dark:border-white/10 dark:text-[#9CA3AF] dark:hover:border-[#E09153]/50 dark:hover:text-[#E09153]"
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Companion live mini-outline sheet */}
            <div className="atelier-paper-shadow flex flex-col rounded-[6px] bg-[#FAF8F3] p-5 text-[#1A1D24]">
              <div className="border-b border-[#1A1D24]/15 pb-3">
                <p className="font-display text-lg font-medium leading-tight">Alex Morgan</p>
                <div className="mt-1.5 min-h-[42px]">
                  <AnimatePresence mode="wait">
                    <motion.p
                      key={restoredEarlier ? 'earlier' : 'latest'}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2 }}
                      className={cn(
                        'text-[10px] leading-relaxed',
                        restoredEarlier ? 'text-[#B45309]' : 'text-[#525660]',
                      )}
                    >
                      {restoredEarlier ? EARLIER_SUMMARY : LATEST_SUMMARY}
                    </motion.p>
                  </AnimatePresence>
                </div>
              </div>

              <div className="mt-3.5 flex-1 space-y-3">
                {sections.map((section, idx) => (
                  <motion.div
                    key={section.id}
                    layout
                    transition={REORDER_SPRING}
                    className="space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#B45309]">
                        {section.label}
                      </span>
                      <span className="text-[9px] text-[#8E93A0]">0{idx + 1}</span>
                    </div>
                    <div className="space-y-1">
                      {Array.from({ length: section.lines }).map((_, lineIdx) => (
                        <div
                          key={lineIdx}
                          className={cn(
                            'h-1.5 rounded-full bg-[#1A1D24]/[0.14]',
                            lineIdx === section.lines - 1 ? 'w-3/4' : 'w-full',
                          )}
                        />
                      ))}
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
