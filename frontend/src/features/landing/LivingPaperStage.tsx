import { useRef, useState, type MouseEvent } from 'react';
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
} from 'framer-motion';

import {
  TEMPLATE_SHOWCASE,
  type PreviewTemplateId,
  type TemplateShowcaseItem,
} from '@/features/landing/templateShowcaseData';
import { cn } from '@/lib/utils';

interface LivingPaperStageProps {
  selectedId: PreviewTemplateId;
  onSelect: (id: PreviewTemplateId) => void;
  activeTemplate: TemplateShowcaseItem;
  accentOverride?: string;
  headingStyle?: 'editorial' | 'clean';
  showSwitcher?: boolean;
  paperTestId?: string;
  frameLabel?: string;
}

const MORPH_SPRING = { type: 'spring' as const, stiffness: 360, damping: 32, mass: 0.9 };

export function LivingPaperStage({
  selectedId,
  onSelect,
  activeTemplate,
  accentOverride,
  headingStyle,
  showSwitcher = true,
  paperTestId = 'landing-paper-preview',
  frameLabel = 'LETTER · 8.5 × 11 IN',
}: LivingPaperStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [hovered, setHovered] = useState(false);

  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);

  const smoothX = useSpring(mouseX, { stiffness: 180, damping: 24 });
  const smoothY = useSpring(mouseY, { stiffness: 180, damping: 24 });

  const rotateY = useTransform(smoothX, [0, 1], [-5.5, 5.5]);
  const rotateX = useTransform(smoothY, [0, 1], [4.5, -4.5]);

  const sheenX = useTransform(smoothX, [0, 1], ['0%', '100%']);
  const sheenY = useTransform(smoothY, [0, 1], ['0%', '100%']);
  const sheenBackground = useMotionTemplate`radial-gradient(380px circle at ${sheenX} ${sheenY}, rgba(255,255,255,0.45), rgba(255,255,255,0) 68%)`;

  const handlePointerMove = (event: MouseEvent<HTMLDivElement>) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = (event.clientX - rect.left) / rect.width;
    const ny = (event.clientY - rect.top) / rect.height;
    mouseX.set(Math.max(0, Math.min(1, nx)));
    mouseY.set(Math.max(0, Math.min(1, ny)));
  };

  const handlePointerLeave = () => {
    setHovered(false);
    mouseX.set(0.5);
    mouseY.set(0.5);
  };

  const effectiveAccent = accentOverride ?? activeTemplate.accent;
  const isSidebar = activeTemplate.layoutHint === 'sidebar';
  const isCentered = activeTemplate.layoutHint === 'centered';
  const isRail = activeTemplate.layoutHint === 'rail';
  const isSkillsForward = activeTemplate.layoutHint === 'mono';
  const isDense = activeTemplate.layoutHint === 'dense';
  const useEditorialHeadings =
    headingStyle === 'editorial' || (headingStyle === undefined && (isCentered || isRail));

  const headingFontClass = useEditorialHeadings ? 'font-display' : 'font-sans';

  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.7, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
      className="relative"
    >
      {/* Top press proof metadata strip */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#6B6D75] dark:text-[#8E93A0]">
          {frameLabel}
        </span>
        <motion.span
          key={`${activeTemplate.id}-${effectiveAccent}`}
          initial={{ opacity: 0, y: -3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="inline-flex items-center gap-2 text-[11px] font-medium text-[#3F434C] dark:text-[#C5C8D1]"
        >
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: effectiveAccent }}
          />
          {activeTemplate.name} · {activeTemplate.category}
        </motion.span>
      </div>

      {/* Liquid-glass sliding template switcher */}
      {showSwitcher && (
        <LayoutGroup id={`landing-template-switcher-${paperTestId}`}>
          <div
            className="mb-4 flex flex-wrap gap-1.5"
            role="group"
            aria-label="Preview template styles"
          >
            {TEMPLATE_SHOWCASE.map((item) => {
              const isActive = item.id === selectedId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  aria-pressed={isActive}
                  className={cn(
                    'relative rounded-full px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D98245]',
                    isActive
                      ? 'text-[#FAF8F3] dark:text-[#0B0D12]'
                      : 'text-[#555963] hover:text-[#14171F] dark:text-[#9CA3AF] dark:hover:text-[#F4F1EA]',
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId={`landing-template-pill-${paperTestId}`}
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[#14171F] shadow-sm dark:bg-[#F4F1EA]"
                    />
                  )}
                  {!isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full border border-[#14171F]/15 bg-white/60 dark:border-white/15 dark:bg-white/[0.04]"
                    />
                  )}
                  <span className="relative z-10">{item.name}</span>
                </button>
              );
            })}
          </div>
        </LayoutGroup>
      )}

      {/* Architectural print frame with registration crop marks */}
      <div
        ref={stageRef}
        onMouseEnter={() => setHovered(true)}
        onMouseMove={handlePointerMove}
        onMouseLeave={handlePointerLeave}
        style={{ perspective: 1200 }}
        className="relative rounded-xl border border-[#14171F]/10 bg-[#ECE9E1]/75 p-5 dark:border-white/10 dark:bg-[#10131B]/80 sm:p-7"
      >
        {/* Corner crop marks */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-2 top-2 h-3.5 w-3.5 border-l border-t border-[#B45309]/55 dark:border-[#E09153]/55"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-2 top-2 h-3.5 w-3.5 border-r border-t border-[#B45309]/55 dark:border-[#E09153]/55"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 left-2 h-3.5 w-3.5 border-b border-l border-[#B45309]/55 dark:border-[#E09153]/55"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 right-2 h-3.5 w-3.5 border-b border-r border-[#B45309]/55 dark:border-[#E09153]/55"
        />

        {/* Subtle stacked rag-paper backing sheets */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 bottom-4 top-8 -rotate-2 rounded-[4px] border border-[#14171F]/10 bg-[#F3EFE6]/90 shadow-lg dark:border-white/10 dark:bg-[#EAE5D9]/90"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-7 bottom-5 top-7 rotate-[1.4deg] rounded-[4px] border border-[#14171F]/10 bg-[#F6F3EC] shadow-md dark:border-white/10 dark:bg-[#F2EEE4]"
        />

        <motion.div
          style={{
            rotateX,
            rotateY,
            transformStyle: 'preserve-3d',
          }}
          className="relative"
        >
          <motion.div
            layout
            transition={MORPH_SPRING}
            data-testid={paperTestId}
            data-template={activeTemplate.id}
            data-accent={effectiveAccent}
            className="atelier-paper-shadow relative overflow-hidden rounded-[4px] bg-[#FAF8F3] text-[#1A1D24]"
          >
            {/* Dynamic cursor specular sheen */}
            <motion.div
              aria-hidden="true"
              style={{ background: sheenBackground }}
              animate={{ opacity: hovered ? 1 : 0 }}
              transition={{ duration: 0.25 }}
              className="pointer-events-none absolute inset-0 z-20"
            />

            {/* Morphing paper header */}
            <motion.div
              layout
              transition={MORPH_SPRING}
              className={cn(
                'relative z-10 px-6 py-5 transition-colors duration-300',
                isSidebar && 'text-white',
                isCentered && 'border-b border-[#1A1D24]/15 text-center',
                !isSidebar && !isCentered && 'border-b-2',
              )}
              style={{
                backgroundColor: isSidebar ? effectiveAccent : '#FAF8F3',
                borderColor: !isSidebar && !isCentered ? effectiveAccent : undefined,
              }}
            >
              <motion.div
                layout
                transition={MORPH_SPRING}
                className={cn(
                  'flex items-start justify-between gap-3',
                  isCentered && 'flex-col items-center',
                )}
              >
                <motion.div layout="position" transition={MORPH_SPRING}>
                  <p
                    className={cn(
                      'font-semibold tracking-tight transition-all duration-300',
                      headingFontClass,
                      isDense ? 'text-[19px] leading-tight' : 'text-[23px] leading-tight',
                    )}
                  >
                    Alex Morgan
                  </p>
                  <p
                    className={cn(
                      'mt-0.5 text-[11px] font-medium transition-colors duration-300',
                      isSidebar ? 'text-white/85' : 'text-[#525660]',
                    )}
                  >
                    Senior Product Manager · Austin, TX
                  </p>
                </motion.div>
                <AnimatePresence mode="popLayout" initial={false}>
                  {!isCentered ? (
                    <motion.div
                      key="contact-right"
                      layout="position"
                      initial={{ opacity: 0, x: 8 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 8 }}
                      transition={{ duration: 0.2 }}
                      className={cn(
                        'text-right text-[9.5px] leading-relaxed',
                        isSidebar ? 'text-white/80' : 'text-[#5D616B]',
                      )}
                    >
                      <p>alex@example.com</p>
                      <p>(512) 555-0194</p>
                    </motion.div>
                  ) : (
                    <motion.p
                      key="contact-centered"
                      layout="position"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={{ duration: 0.2 }}
                      className="text-[9.5px] text-[#5D616B]"
                    >
                      alex@example.com · (512) 555-0194 · Austin, TX
                    </motion.p>
                  )}
                </AnimatePresence>
              </motion.div>
            </motion.div>

            {/* Morphing paper body */}
            <motion.div
              layout
              transition={MORPH_SPRING}
              className={cn(
                'relative z-10 p-6 text-[10.5px] leading-relaxed',
                isSidebar && 'grid grid-cols-[124px_1fr] gap-5',
                isDense && 'space-y-3 p-5 text-[10px]',
                !isSidebar && !isDense && 'space-y-4',
              )}
            >
              <AnimatePresence initial={false} mode="popLayout">
                {isSidebar && (
                  <motion.div
                    key="sidebar-col"
                    layout
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -16 }}
                    transition={MORPH_SPRING}
                    className="space-y-4 border-r border-[#1A1D24]/[0.12] pr-4"
                  >
                    <div>
                      <p
                        className={cn(
                          'mb-1.5 text-[9px] font-bold uppercase tracking-[0.14em] transition-colors duration-300',
                          headingFontClass,
                        )}
                        style={{ color: effectiveAccent }}
                      >
                        Core Skills
                      </p>
                      <p className="text-[9.5px] leading-relaxed text-[#4F545E]">
                        Product Strategy · Roadmaps · User Research · Analytics
                      </p>
                    </div>
                    <div>
                      <p
                        className={cn(
                          'mb-1.5 text-[9px] font-bold uppercase tracking-[0.14em] transition-colors duration-300',
                          headingFontClass,
                        )}
                        style={{ color: effectiveAccent }}
                      >
                        Education
                      </p>
                      <p className="text-[9.5px] font-semibold text-[#1A1D24]">B.A. Economics</p>
                      <p className="text-[9px] text-[#5D616B]">University of Texas</p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.div
                layout
                transition={MORPH_SPRING}
                className={cn(isDense ? 'space-y-2.5' : 'space-y-3.5')}
              >
                <motion.div
                  layout
                  transition={MORPH_SPRING}
                  className={cn(isRail && 'grid grid-cols-[64px_1fr] gap-3')}
                >
                  {isRail && (
                    <motion.span
                      layout="position"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="pt-0.5 text-[9px] font-medium text-[#6B6F79]"
                    >
                      2022–Now
                    </motion.span>
                  )}
                  <motion.div layout transition={MORPH_SPRING}>
                    <p
                      className={cn(
                        'mb-1.5 text-[9.5px] font-bold uppercase tracking-[0.14em] transition-colors duration-300',
                        headingFontClass,
                        isCentered && 'border-b border-[#1A1D24]/15 pb-0.5',
                      )}
                      style={{ color: effectiveAccent }}
                    >
                      Experience
                    </p>
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-semibold text-[#111318]">Senior Product Manager</p>
                      {!isRail && (
                        <span className="text-[9px] text-[#6B6F79]">2022 – Present</span>
                      )}
                    </div>
                    <p className="text-[9.5px] text-[#5D616B]">Northstar Health</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-3.5 text-[9.5px] text-[#353942]">
                      <li>Cut new-member onboarding time by 40% across mobile and web.</li>
                      <li>Partnered with design and support teams serving 80,000 customers.</li>
                    </ul>
                  </motion.div>
                </motion.div>

                <motion.div
                  layout
                  transition={MORPH_SPRING}
                  className={cn(isRail && 'grid grid-cols-[64px_1fr] gap-3')}
                >
                  {isRail && (
                    <motion.span
                      layout="position"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="pt-0.5 text-[9px] font-medium text-[#6B6F79]"
                    >
                      2023–2024
                    </motion.span>
                  )}
                  <motion.div layout transition={MORPH_SPRING}>
                    <p
                      className={cn(
                        'mb-1.5 text-[9.5px] font-bold uppercase tracking-[0.14em] transition-colors duration-300',
                        headingFontClass,
                        isCentered && 'border-b border-[#1A1D24]/15 pb-0.5',
                      )}
                      style={{ color: effectiveAccent }}
                    >
                      Featured Highlight
                    </p>
                    <p className="font-semibold text-[#111318]">Customer Onboarding Redesign</p>
                    {isSkillsForward ? (
                      <motion.div
                        key="skill-tags"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mt-1.5 flex flex-wrap gap-1.5"
                      >
                        {['Strategy', 'Roadmaps', 'Research', 'Leadership'].map((tag) => (
                          <span
                            key={tag}
                            className="rounded-[3px] border border-[#1A1D24]/15 bg-[#EFECE5] px-1.5 py-0.5 text-[8.5px] font-medium text-[#2A2E37]"
                          >
                            {tag}
                          </span>
                        ))}
                      </motion.div>
                    ) : (
                      <p className="mt-0.5 text-[9.5px] text-[#4A4E58]">
                        Simplified first-day setup from seven steps down to three guided screens.
                      </p>
                    )}
                  </motion.div>
                </motion.div>

                <AnimatePresence initial={false} mode="popLayout">
                  {!isSidebar && (
                    <motion.div
                      key="skills-bottom"
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      transition={MORPH_SPRING}
                      className={cn(isRail && 'grid grid-cols-[64px_1fr] gap-3')}
                    >
                      {isRail && (
                        <span className="pt-0.5 text-[9px] font-medium text-[#6B6F79]">Core</span>
                      )}
                      <div>
                        <p
                          className={cn(
                            'mb-1 text-[9.5px] font-bold uppercase tracking-[0.14em] transition-colors duration-300',
                            headingFontClass,
                            isCentered && 'border-b border-[#1A1D24]/15 pb-0.5',
                          )}
                          style={{ color: effectiveAccent }}
                        >
                          Core Skills
                        </p>
                        <p className="text-[9.5px] text-[#4A4E58]">
                          Product Strategy, Roadmaps, User Research, Analytics, Team Leadership
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            </motion.div>
          </motion.div>
        </motion.div>
      </div>

      <p className="mt-3 text-center text-[11px] text-[#6B6D75] dark:text-[#8E93A0]">
        Tilt the proof with your cursor · switch designs anytime with zero retyping.
      </p>
    </motion.div>
  );
}
