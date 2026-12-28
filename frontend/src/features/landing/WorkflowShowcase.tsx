import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Download, Sparkles } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Add Your Experience',
    description:
      'Enter your roles, education, skills, and highlights in one guided place. Everything saves automatically as you go.',
  },
  {
    step: '02',
    title: 'Pick Your Style',
    description:
      'Try all six templates, adjust fonts and colors, and reorder sections with a click — your details stay intact every time.',
  },
  {
    step: '03',
    title: 'Review & Download',
    description:
      'Check how your resume reads against a job posting, polish the final pages, and download your ready-to-send PDF.',
  },
] as const;

export function WorkflowShowcase() {
  const [activeStep, setActiveStep] = useState<0 | 1 | 2>(0);
  const stepRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observers: IntersectionObserver[] = [];

    stepRefs.current.forEach((el, idx) => {
      if (!el) return;
      const obs = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry && entry.isIntersecting && entry.intersectionRatio >= 0.65) {
            setActiveStep(idx as 0 | 1 | 2);
          }
        },
        { threshold: [0.65], rootMargin: '-20% 0px -30% 0px' },
      );
      obs.observe(el);
      observers.push(obs);
    });

    return () => {
      observers.forEach((o) => o.disconnect());
    };
  }, []);

  return (
    <section id="workflow" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.5 }}
        className="mx-auto max-w-2xl text-center"
      >
        <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          From blank page to ready-to-send PDF
        </h2>
        <p className="mt-3 text-muted-foreground">
          Scroll or click each step to watch a draft transform into a finished resume.
        </p>
      </motion.div>

      <div className="mt-12 grid items-center gap-8 lg:grid-cols-[0.95fr_1.05fr]">
        {/* Interactive Steps */}
        <div className="space-y-4">
          {WORKFLOW_STEPS.map((item, idx) => {
            const isActive = activeStep === idx;
            return (
              <button
                key={item.step}
                ref={(node) => {
                  stepRefs.current[idx] = node;
                }}
                type="button"
                onClick={() => setActiveStep(idx as 0 | 1 | 2)}
                className={cn(
                  'relative w-full overflow-hidden rounded-xl border p-6 text-left transition-all duration-300',
                  isActive
                    ? 'border-primary/50 bg-card shadow-lg'
                    : 'border-border/70 bg-card/40 hover:border-border hover:bg-card/70',
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="workflow-active-bar"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute inset-y-0 left-0 w-1 bg-primary"
                  />
                )}
                <span className="text-xs font-semibold tracking-wider text-primary">
                  STEP {item.step}
                </span>
                <h3 className="mt-1.5 text-lg font-semibold text-foreground">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {item.description}
                </p>
              </button>
            );
          })}
        </div>

        {/* Animated Stage */}
        <div className="relative overflow-hidden rounded-2xl border bg-slate-100/80 p-6 shadow-inner dark:bg-slate-900/80 sm:p-8">
          <div className="mb-4 flex items-center justify-between gap-2">
            <Badge variant="secondary" className="text-[11px]">
              {activeStep === 0 && 'Drafting · Auto-saved'}
              {activeStep === 1 && 'Styling · Color & Layout Applied'}
              {activeStep === 2 && 'Final Check · Ready to Download'}
            </Badge>
            <AnimatePresence mode="wait">
              {activeStep === 2 && (
                <motion.span
                  key="ready-dl"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400"
                >
                  <Download className="h-3 w-3" aria-hidden="true" />
                  Print-Ready
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          <motion.div
            animate={{
              y: activeStep === 2 ? -6 : 0,
              scale: activeStep === 2 ? 1.015 : 1,
            }}
            transition={{ type: 'spring', stiffness: 260, damping: 26 }}
            className="relative mx-auto max-w-md overflow-hidden rounded-lg border border-slate-200 bg-white text-slate-800 shadow-2xl"
          >
            {/* Header band morphs on Step 2 */}
            <motion.div
              animate={{
                backgroundColor: activeStep === 0 ? '#ffffff' : activeStep === 1 ? '#1d4ed8' : '#0f766e',
              }}
              transition={{ duration: 0.45 }}
              className={cn(
                'border-b border-slate-200 px-5 py-4 transition-colors duration-300',
                activeStep > 0 ? 'text-white' : 'text-slate-900',
              )}
            >
              <p className="text-base font-bold">Alex Morgan</p>
              <p className={cn('text-[11px]', activeStep > 0 ? 'text-white/85' : 'text-slate-500')}>
                Product Manager · Austin, TX
              </p>
            </motion.div>

            {/* Body lines animate in sequentially */}
            <div
              className={cn(
                'relative p-5',
                activeStep > 0 ? 'grid grid-cols-[96px_1fr] gap-4' : 'space-y-4',
              )}
            >
              {activeStep > 0 && (
                <motion.div
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="space-y-2 border-r border-slate-200 pr-3"
                >
                  <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                    Skills
                  </p>
                  <div className="h-1.5 w-full rounded bg-slate-200" />
                  <div className="h-1.5 w-4/5 rounded bg-slate-200" />
                  <div className="h-1.5 w-3/4 rounded bg-slate-200" />
                </motion.div>
              )}

              <div className="space-y-3">
                {[100, 88, 94, 72].map((widthPct, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{
                      duration: 0.45,
                      delay: idx * 0.08,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    style={{ width: `${widthPct}%`, transformOrigin: 'left center' }}
                    className={cn(
                      'rounded-full',
                      idx === 0 ? 'h-2.5 bg-slate-700/80' : 'h-2 bg-slate-200',
                    )}
                  />
                ))}

                <div className="pt-2">
                  {[92, 78, 86].map((widthPct, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0.35 }}
                      animate={{ opacity: activeStep >= 0 ? 1 : 0.35 }}
                      transition={{ duration: 0.4, delay: idx * 0.1 }}
                      style={{ width: `${widthPct}%` }}
                      className="mb-2 h-1.5 rounded-full bg-slate-200"
                    />
                  ))}
                </div>
              </div>

              {/* Scanning light beam on Step 3 */}
              {activeStep === 2 && (
                <div
                  aria-hidden="true"
                  className="animate-scan-sweep pointer-events-none absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-transparent via-emerald-400/35 to-emerald-400/5"
                >
                  <div className="h-0.5 w-full bg-emerald-500/80 shadow-[0_0_12px_rgba(16,185,129,0.75)]" />
                </div>
              )}
            </div>
          </motion.div>

          {/* Animated verification pills */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {activeStep === 0 && (
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Every edit is saved automatically as you type.
              </span>
            )}
            {activeStep === 1 && (
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Your content reorganizes instantly across any layout.
              </span>
            )}
            {activeStep === 2 &&
              ['Layout', 'Clarity', 'Print-Ready'].map((check, idx) => (
                <motion.span
                  key={check}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.12 }}
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400"
                >
                  <Check className="h-3 w-3" aria-hidden="true" />
                  {check}
                </motion.span>
              ))}
          </div>
        </div>
      </div>
    </section>
  );
}
