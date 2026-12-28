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

import { Badge } from '@/components/ui/badge';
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
}

const MORPH_SPRING = { type: 'spring' as const, stiffness: 360, damping: 32, mass: 0.9 };

export function LivingPaperStage({
  selectedId,
  onSelect,
  activeTemplate,
}: LivingPaperStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [hovered, setHovered] = useState(false);

  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);

  const smoothX = useSpring(mouseX, { stiffness: 180, damping: 24 });
  const smoothY = useSpring(mouseY, { stiffness: 180, damping: 24 });

  const rotateY = useTransform(smoothX, [0, 1], [-6, 6]);
  const rotateX = useTransform(smoothY, [0, 1], [5, -5]);

  const sheenX = useTransform(smoothX, [0, 1], ['0%', '100%']);
  const sheenY = useTransform(smoothY, [0, 1], ['0%', '100%']);
  const sheenBackground = useMotionTemplate`radial-gradient(360px circle at ${sheenX} ${sheenY}, rgba(255,255,255,0.42), rgba(255,255,255,0) 68%)`;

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

  const isSidebar = activeTemplate.layoutHint === 'sidebar';
  const isCentered = activeTemplate.layoutHint === 'centered';
  const isRail = activeTemplate.layoutHint === 'rail';
  const isSkillsForward = activeTemplate.layoutHint === 'mono';
  const isDense = activeTemplate.layoutHint === 'dense';

  return (
    <motion.div
      initial={{ opacity: 0, y: 28, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.7, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className="rounded-xl border bg-card/85 p-4 shadow-2xl backdrop-blur-md sm:p-5"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/35" />
          <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/35" />
          <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/35" />
          <span className="ml-2 text-xs font-medium text-muted-foreground">
            Live Template Preview
          </span>
        </div>
        <motion.div
          key={activeTemplate.id}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
        >
          <Badge variant="outline" className="text-[11px]">
            {activeTemplate.name} · {activeTemplate.category}
          </Badge>
        </motion.div>
      </div>

      {/* Liquid-glass sliding template switcher */}
      <LayoutGroup id="landing-template-switcher">
        <div
          className="mb-3.5 flex flex-wrap gap-1.5"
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
                  'relative rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                  isActive
                    ? 'text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="landing-template-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-md bg-primary shadow-sm"
                  />
                )}
                {!isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 rounded-md border border-input/70 bg-background/60"
                  />
                )}
                <span className="relative z-10">{item.name}</span>
              </button>
            );
          })}
        </div>
      </LayoutGroup>

      {/* 3D floating paper desk */}
      <div
        ref={stageRef}
        onMouseEnter={() => setHovered(true)}
        onMouseMove={handlePointerMove}
        onMouseLeave={handlePointerLeave}
        style={{ perspective: 1100 }}
        className="rounded-lg border bg-slate-100/80 p-3 dark:bg-slate-900/80 sm:p-4"
      >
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
            data-testid="landing-paper-preview"
            data-template={activeTemplate.id}
            className="relative overflow-hidden rounded-md border border-slate-200 bg-white text-slate-800 shadow-[0_24px_60px_-20px_rgba(15,23,42,0.45)]"
          >
            {/* Dynamic cursor light sheen gliding across paper */}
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
                'relative z-10 px-5 py-4 transition-colors duration-300',
                isSidebar && 'text-white',
                isCentered && 'border-b border-slate-200 text-center',
                !isSidebar && !isCentered && 'border-b-2',
              )}
              style={{
                backgroundColor: isSidebar ? activeTemplate.accent : '#ffffff',
                borderColor: !isSidebar && !isCentered ? activeTemplate.accent : undefined,
              }}
            >
              <motion.div
                layout
                transition={MORPH_SPRING}
                className={cn(
                  'flex items-start justify-between gap-2',
                  isCentered && 'flex-col items-center',
                )}
              >
                <motion.div layout="position" transition={MORPH_SPRING}>
                  <p
                    className={cn(
                      'font-bold tracking-tight transition-all duration-300',
                      isDense ? 'text-base' : 'text-lg',
                      isCentered && 'font-serif',
                    )}
                  >
                    Alex Morgan
                  </p>
                  <p
                    className={cn(
                      'text-[11px] transition-colors duration-300',
                      isSidebar ? 'text-white/85' : 'text-slate-600',
                    )}
                  >
                    Product Manager · Austin, TX
                  </p>
                </motion.div>
                <AnimatePresence mode="popLayout" initial={false}>
                  {!isCentered && (
                    <motion.div
                      key="contact-right"
                      layout="position"
                      initial={{ opacity: 0, x: 8 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 8 }}
                      transition={{ duration: 0.2 }}
                      className={cn(
                        'text-right text-[9.5px] leading-tight',
                        isSidebar ? 'text-white/80' : 'text-slate-500',
                      )}
                    >
                      <p>alex@example.com</p>
                      <p>(512) 555-0194</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            </motion.div>

            {/* Morphing paper body */}
            <motion.div
              layout
              transition={MORPH_SPRING}
              className={cn(
                'relative z-10 p-5 text-[10.5px] leading-relaxed',
                isSidebar && 'grid grid-cols-[118px_1fr] gap-4',
                isDense && 'space-y-2.5 p-4 text-[10px]',
                !isSidebar && !isDense && 'space-y-3.5',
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
                    className="space-y-3 border-r border-slate-200 pr-3"
                  >
                    <div>
                      <p
                        className="mb-1 text-[9px] font-bold uppercase tracking-wider transition-colors duration-300"
                        style={{ color: activeTemplate.accent }}
                      >
                        Core Skills
                      </p>
                      <p className="text-[9.5px] text-slate-600">
                        Product Strategy · Roadmaps · User Research · Analytics
                      </p>
                    </div>
                    <div>
                      <p
                        className="mb-1 text-[9px] font-bold uppercase tracking-wider transition-colors duration-300"
                        style={{ color: activeTemplate.accent }}
                      >
                        Education
                      </p>
                      <p className="text-[9.5px] font-semibold text-slate-800">B.A. Economics</p>
                      <p className="text-[9px] text-slate-500">University of Texas</p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.div
                layout
                transition={MORPH_SPRING}
                className={cn(isDense ? 'space-y-2' : 'space-y-3')}
              >
                <motion.div
                  layout
                  transition={MORPH_SPRING}
                  className={cn(isRail && 'grid grid-cols-[64px_1fr] gap-2')}
                >
                  {isRail && (
                    <motion.span
                      layout="position"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="text-[9px] font-medium text-slate-500"
                    >
                      2022–Now
                    </motion.span>
                  )}
                  <motion.div layout transition={MORPH_SPRING}>
                    <p
                      className={cn(
                        'mb-1 text-[9px] font-bold uppercase tracking-wider transition-colors duration-300',
                        isCentered && 'border-b border-slate-200 pb-0.5 font-serif',
                      )}
                      style={{ color: activeTemplate.accent }}
                    >
                      Experience
                    </p>
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-semibold text-slate-900">Senior Product Manager</p>
                      {!isRail && (
                        <span className="text-[9px] text-slate-500">2022 – Present</span>
                      )}
                    </div>
                    <p className="text-[9.5px] text-slate-500">Northstar Health</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-3.5 text-[9.5px] text-slate-700">
                      <li>Cut new-member onboarding time by 40% across mobile and web.</li>
                      <li>Partnered with design and support teams serving 80,000 customers.</li>
                    </ul>
                  </motion.div>
                </motion.div>

                <motion.div
                  layout
                  transition={MORPH_SPRING}
                  className={cn(isRail && 'grid grid-cols-[64px_1fr] gap-2')}
                >
                  {isRail && (
                    <motion.span
                      layout="position"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="text-[9px] font-medium text-slate-500"
                    >
                      2023–2024
                    </motion.span>
                  )}
                  <motion.div layout transition={MORPH_SPRING}>
                    <p
                      className={cn(
                        'mb-1 text-[9px] font-bold uppercase tracking-wider transition-colors duration-300',
                        isCentered && 'border-b border-slate-200 pb-0.5 font-serif',
                      )}
                      style={{ color: activeTemplate.accent }}
                    >
                      Featured Highlight
                    </p>
                    <p className="font-semibold text-slate-900">Customer Onboarding Redesign</p>
                    {isSkillsForward ? (
                      <motion.div
                        key="skill-tags"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mt-1 flex flex-wrap gap-1"
                      >
                        {['Strategy', 'Roadmaps', 'Research', 'Leadership'].map((tag) => (
                          <span
                            key={tag}
                            className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[8.5px] font-medium text-slate-700"
                          >
                            {tag}
                          </span>
                        ))}
                      </motion.div>
                    ) : (
                      <p className="mt-0.5 text-[9.5px] text-slate-600">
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
                      className={cn(isRail && 'grid grid-cols-[64px_1fr] gap-2')}
                    >
                      {isRail && (
                        <span className="text-[9px] font-medium text-slate-500">Core</span>
                      )}
                      <div>
                        <p
                          className={cn(
                            'mb-1 text-[9px] font-bold uppercase tracking-wider transition-colors duration-300',
                            isCentered && 'border-b border-slate-200 pb-0.5 font-serif',
                          )}
                          style={{ color: activeTemplate.accent }}
                        >
                          Core Skills
                        </p>
                        <p className="text-[9.5px] text-slate-600">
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

      <p className="mt-3 text-center text-[11px] text-muted-foreground">
        Move your cursor over the page · switch styles anytime with zero retyping.
      </p>
    </motion.div>
  );
}
