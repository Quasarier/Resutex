import { useRef, useState, type MouseEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, ScanSearch } from 'lucide-react';

import { cn } from '@/lib/utils';

interface RequirementItem {
  id: 'strategy' | 'onboarding' | 'teams' | 'impact';
  label: string;
  jobLine: string;
  matchNote: string;
  loupeCheck: string;
  curveYStart: number;
  curveYEnd: number;
}

const REQUIREMENTS: readonly [RequirementItem, ...RequirementItem[]] = [
  {
    id: 'strategy',
    label: 'Product Strategy',
    jobLine: 'Shape clear quarterly roadmaps',
    matchNote: 'Matched cleanly in your Skills section and summary.',
    loupeCheck: '✓ Clear heading order',
    curveYStart: 170,
    curveYEnd: 300,
  },
  {
    id: 'onboarding',
    label: 'Onboarding Flows',
    jobLine: 'Improve new-customer activation',
    matchNote: 'Found directly in your Northstar Health highlight.',
    loupeCheck: '✓ Selectable PDF text',
    curveYStart: 244,
    curveYEnd: 196,
  },
  {
    id: 'teams',
    label: 'Cross-Functional Teams',
    jobLine: 'Partner across design & support',
    matchNote: 'Strong collaboration proof highlighted right under Experience.',
    loupeCheck: '✓ Plain readable phrasing',
    curveYStart: 318,
    curveYEnd: 236,
  },
  {
    id: 'impact',
    label: 'Measurable Impact',
    jobLine: 'Back decisions with concrete outcomes',
    matchNote: 'Clear numbers ("40%" and "80,000") stand out immediately.',
    loupeCheck: '✓ Quantified outcome',
    curveYStart: 392,
    curveYEnd: 196,
  },
];

export function InspectChapter() {
  const [activeId, setActiveId] = useState<RequirementItem['id']>('impact');
  const [polishedView, setPolishedView] = useState<boolean>(true);
  const [loupePos, setLoupePos] = useState<{ x: number; y: number } | null>(null);
  const paperRef = useRef<HTMLDivElement | null>(null);

  const activeReq = REQUIREMENTS.find((req) => req.id === activeId) ?? REQUIREMENTS[0];

  const handlePaperMove = (event: MouseEvent<HTMLDivElement>) => {
    const rect = paperRef.current?.getBoundingClientRect();
    if (!rect) return;
    setLoupePos({
      x: Math.max(0, Math.min(rect.width, event.clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, event.clientY - rect.top)),
    });
  };

  return (
    <section
      id="inspect"
      className="relative scroll-mt-20 border-b border-[#14171F]/10 py-24 dark:border-white/10 sm:py-32"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55 }}
          className="mb-14 grid items-end gap-6 lg:grid-cols-[1.15fr_0.85fr]"
        >
          <div className="space-y-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#B45309] dark:text-[#E09153]">
              03 — Inspect
            </p>
            <h2 className="font-display text-4xl font-medium leading-[1.08] tracking-tight text-[#14171F] dark:text-[#F4F1EA] sm:text-5xl">
              See what recruiters{' '}
              <span className="italic text-[#B45309] dark:text-[#E09153]">
                and hiring systems see.
              </span>
            </h2>
          </div>
          <p className="text-base leading-relaxed text-[#525660] dark:text-[#9CA3AF]">
            Paste any job posting to compare requirements side by side, spot missing details, and
            verify that the text inside your finished PDF reads cleanly from top to bottom.
          </p>
        </motion.div>

        {/* Interactive three-column stage: Job Posting → Curved Connectors → Paper + Loupe */}
        <div className="grid items-center gap-6 lg:grid-cols-[0.85fr_88px_1.15fr] lg:gap-0">
          {/* Left: Readiness readout & job requirements */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#14171F]/10 bg-white/80 p-5 shadow-md dark:border-white/10 dark:bg-[#10131B]/90">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#6B6D75] dark:text-[#8E93A0]">
                    Sample check
                  </p>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <AnimatePresence mode="wait">
                      <motion.span
                        key={polishedView ? 'score-after' : 'score-before'}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.25 }}
                        className="font-display text-4xl font-medium text-[#14171F] dark:text-[#F4F1EA]"
                      >
                        {polishedView ? '94' : '64'}
                      </motion.span>
                    </AnimatePresence>
                    <span className="text-sm text-[#6B6D75] dark:text-[#8E93A0]">/ 100</span>
                  </div>
                </div>

                <div className="inline-flex rounded-full border border-[#14171F]/15 bg-[#EFECE5] p-0.5 text-[11px] dark:border-white/15 dark:bg-[#171C29]">
                  <button
                    type="button"
                    onClick={() => setPolishedView(false)}
                    aria-pressed={!polishedView}
                    className={cn(
                      'rounded-full px-2.5 py-1 font-medium transition-colors',
                      !polishedView
                        ? 'bg-white text-[#14171F] shadow-sm dark:bg-[#F4F1EA] dark:text-[#0B0D12]'
                        : 'text-[#525660] dark:text-[#9CA3AF]',
                    )}
                  >
                    Before
                  </button>
                  <button
                    type="button"
                    onClick={() => setPolishedView(true)}
                    aria-pressed={polishedView}
                    className={cn(
                      'rounded-full px-2.5 py-1 font-medium transition-colors',
                      polishedView
                        ? 'bg-white text-[#14171F] shadow-sm dark:bg-[#F4F1EA] dark:text-[#0B0D12]'
                        : 'text-[#525660] dark:text-[#9CA3AF]',
                    )}
                  >
                    After
                  </button>
                </div>
              </div>
              <p className="mt-2.5 text-[11px] leading-relaxed text-[#6B6D75] dark:text-[#8E93A0]">
                Checks structure, clarity, and job fit — never guesses hiring odds.
              </p>
            </div>

            <div className="space-y-2.5" role="group" aria-label="Sample job posting requirements">
              {REQUIREMENTS.map((req) => {
                const isActive = req.id === activeId;
                return (
                  <button
                    key={req.id}
                    type="button"
                    onMouseEnter={() => setActiveId(req.id)}
                    onFocus={() => setActiveId(req.id)}
                    onClick={() => setActiveId(req.id)}
                    aria-pressed={isActive}
                    className={cn(
                      'flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D98245]',
                      isActive
                        ? 'border-[#B45309]/60 bg-[#B45309]/[0.08] shadow-sm dark:border-[#E09153]/60 dark:bg-[#E09153]/[0.12]'
                        : 'border-[#14171F]/10 bg-white/60 hover:border-[#14171F]/25 dark:border-white/10 dark:bg-[#10131B]/60 dark:hover:border-white/25',
                    )}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#14171F] dark:text-[#F4F1EA]">
                        {req.label}
                      </p>
                      <p className="truncate text-[11px] text-[#6B6D75] dark:text-[#8E93A0]">
                        {req.jobLine}
                      </p>
                    </div>
                    <CheckCircle2
                      className={cn(
                        'h-4 w-4 shrink-0 transition-colors',
                        isActive
                          ? 'text-[#B45309] dark:text-[#E09153]'
                          : 'text-[#9CA3AF]/60 dark:text-[#6B7280]/70',
                      )}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Center: Curved SVG bezier connectors (desktop) */}
          <div className="hidden h-full min-h-[430px] items-stretch lg:flex" aria-hidden="true">
            <svg viewBox="0 0 88 430" className="h-full w-full overflow-visible" fill="none">
              {REQUIREMENTS.map((req) => {
                const isActive = req.id === activeId;
                const d = `M 0 ${req.curveYStart} C 44 ${req.curveYStart}, 44 ${req.curveYEnd}, 88 ${req.curveYEnd}`;
                return (
                  <g key={req.id}>
                    <path
                      d={d}
                      className={cn(
                        'transition-all duration-300',
                        isActive
                          ? 'stroke-[#B45309] dark:stroke-[#E09153]'
                          : 'stroke-[#14171F]/15 dark:stroke-white/15',
                      )}
                      strokeWidth={isActive ? 2.25 : 1.1}
                      strokeDasharray={isActive ? undefined : '3 4'}
                    />
                    {isActive && (
                      <>
                        <circle
                          cx={0}
                          cy={req.curveYStart}
                          r={3.5}
                          className="fill-[#B45309] dark:fill-[#E09153]"
                        />
                        <circle
                          cx={88}
                          cy={req.curveYEnd}
                          r={3.5}
                          className="fill-[#B45309] dark:fill-[#E09153]"
                        />
                      </>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Right: Resume sheet with cursor-following Print Inspection Loupe */}
          <div className="space-y-3">
            <div
              ref={paperRef}
              onMouseMove={handlePaperMove}
              onMouseLeave={() => setLoupePos(null)}
              className="atelier-paper-shadow relative cursor-crosshair overflow-hidden rounded-[6px] bg-[#FAF8F3] p-6 text-[#1A1D24] sm:p-8"
            >
              {/* Loupe hint pill */}
              <div className="mb-4 flex items-center justify-between border-b border-[#1A1D24]/[0.12] pb-3">
                <div>
                  <p className="font-display text-2xl font-medium leading-tight">Alex Morgan</p>
                  <p className="text-[11px] text-[#525660]">Senior Product Manager · Austin, TX</p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#1A1D24]/[0.06] px-2.5 py-1 text-[10px] font-medium text-[#525660]">
                  <ScanSearch className="h-3 w-3" aria-hidden="true" />
                  Hover to inspect
                </span>
              </div>

              <div className="space-y-4 text-[12px] leading-relaxed text-[#353942]">
                <div>
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#B45309]">
                    Experience
                  </p>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-semibold text-[#111318]">Senior Product Manager</p>
                    <span className="text-[10px] text-[#6B6F79]">2022 – Present</span>
                  </div>
                  <p className="text-[11px] text-[#5D616B]">Northstar Health</p>
                  <ul className="mt-2 space-y-2 pl-4">
                    <li
                      className={cn(
                        'list-disc rounded px-1.5 py-0.5 transition-colors duration-300',
                        activeId === 'impact' && 'bg-[#B45309]/[0.18] text-[#111318]',
                        activeId === 'onboarding' && 'bg-[#B45309]/[0.18] text-[#111318]',
                      )}
                    >
                      Cut new-member{' '}
                      <span className="font-semibold">onboarding time by 40%</span> across mobile
                      and web flows.
                    </li>
                    <li
                      className={cn(
                        'list-disc rounded px-1.5 py-0.5 transition-colors duration-300',
                        activeId === 'teams' && 'bg-[#B45309]/[0.18] text-[#111318]',
                      )}
                    >
                      Partnered with{' '}
                      <span className="font-semibold">design and support teams</span> serving 80,000
                      customers.
                    </li>
                  </ul>
                </div>

                <div>
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#B45309]">
                    Core Skills
                  </p>
                  <p
                    className={cn(
                      'inline-block rounded px-1.5 py-0.5 transition-colors duration-300',
                      activeId === 'strategy' && 'bg-[#B45309]/[0.18] font-medium text-[#111318]',
                    )}
                  >
                    Product Strategy · Roadmaps · User Research · Analytics · Team Leadership
                  </p>
                </div>

                <div className="border-t border-[#1A1D24]/10 pt-3 text-[10px] text-[#6B6F79]">
                  Readable text verified · Clean heading order · Fits smoothly on 1 page
                </div>
              </div>

              {/* Cursor-following Print Inspection Loupe */}
              {loupePos && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2"
                  style={{ left: loupePos.x, top: loupePos.y }}
                >
                  <div className="flex h-[126px] w-[126px] items-end justify-center rounded-full border-2 border-[#B45309] bg-[#E09153]/[0.08] pb-2.5 shadow-[0_14px_34px_-10px_rgba(180,83,9,0.45)] ring-4 ring-white/45">
                    <span className="whitespace-nowrap rounded-full bg-[#14171F] px-2.5 py-0.5 text-[9.5px] font-medium text-[#FAF8F3] shadow-sm">
                      {activeReq.loupeCheck}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Accessible active match readout */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#14171F]/10 bg-white/60 px-4 py-2.5 text-xs dark:border-white/10 dark:bg-[#10131B]/70"
              aria-live="polite"
            >
              <span className="font-medium text-[#14171F] dark:text-[#F4F1EA]">
                {activeReq.label}:
              </span>
              <span className="text-[#525660] dark:text-[#9CA3AF]">{activeReq.matchNote}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
