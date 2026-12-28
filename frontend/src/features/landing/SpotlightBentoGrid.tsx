import { useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  Download,
  FileDown,
  GripVertical,
  Layers,
  LayoutGrid,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

import { cn } from '@/lib/utils';

interface BentoFeature {
  title: string;
  description: string;
  icon: typeof Layers;
  visual: ReactNode;
}

const FEATURES: BentoFeature[] = [
  {
    title: 'Simple Section-by-Section Editor',
    description:
      'Fill in your work history, education, skills, and more. Drag sections into any order, auto-save as you type, and restore earlier versions anytime.',
    icon: Layers,
    visual: (
      <div className="flex flex-col gap-1.5" aria-hidden="true">
        {['Experience', 'Education', 'Skills'].map((label, idx) => (
          <motion.div
            key={label}
            animate={{ y: [0, idx === 1 ? -2 : 0, 0] }}
            transition={{ duration: 3.2, delay: idx * 0.35, repeat: Infinity, ease: 'easeInOut' }}
            className="flex items-center gap-2 rounded-md border border-border/80 bg-background/70 px-2.5 py-1 text-[11px] text-muted-foreground"
          >
            <GripVertical className="h-3 w-3 text-primary/70" />
            <span>{label}</span>
            <span className="ml-auto h-1.5 w-8 rounded-full bg-primary/25" />
          </motion.div>
        ))}
      </div>
    ),
  },
  {
    title: '6 Distinct Resume Templates',
    description:
      'Choose from Classic, Academic, Modern, Minimal, Technical, and Compact. Adjust fonts, colors, spacing, and margins without ever retyping a word.',
    icon: LayoutGrid,
    visual: (
      <div className="flex items-center gap-2" aria-hidden="true">
        {['#0f766e', '#1d4ed8', '#1e3a8a', '#7f1d1d', '#334155', '#047857'].map((color, idx) => (
          <motion.div
            key={color}
            animate={{ y: [0, -4, 0] }}
            transition={{ duration: 2.8, delay: idx * 0.18, repeat: Infinity, ease: 'easeInOut' }}
            className="flex h-12 flex-1 flex-col overflow-hidden rounded border border-slate-200 bg-white shadow-sm"
          >
            <span className="h-2.5 w-full" style={{ backgroundColor: color }} />
            <div className="space-y-1 p-1.5">
              <span className="block h-1 w-3/4 rounded bg-slate-300" />
              <span className="block h-1 w-full rounded bg-slate-200" />
              <span className="block h-1 w-2/3 rounded bg-slate-200" />
            </div>
          </motion.div>
        ))}
      </div>
    ),
  },
  {
    title: 'Crisp, Print-Ready PDFs',
    description:
      'Preview every page exactly as recruiters will see it, zoom in to check alignment, and download a clean PDF ready for any application.',
    icon: Download,
    visual: (
      <div className="flex items-center justify-between rounded-md border border-border/80 bg-background/70 px-3 py-2" aria-hidden="true">
        <div className="space-y-1">
          <div className="h-1.5 w-20 rounded-full bg-foreground/25" />
          <div className="h-1.5 w-14 rounded-full bg-muted-foreground/25" />
        </div>
        <motion.span
          animate={{ y: [0, 3, 0] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          className="flex items-center gap-1 rounded bg-primary px-2 py-1 text-[10px] font-semibold text-primary-foreground shadow-sm"
        >
          <Download className="h-3 w-3" />
          PDF
        </motion.span>
      </div>
    ),
  },
  {
    title: 'Built-In Resume & Job Check',
    description:
      'Catch missing contact details, vague phrasing, layout issues, and missing keywords from a job description — with clear tips you stay in control of.',
    icon: ShieldCheck,
    visual: (
      <div className="flex flex-wrap gap-1.5" aria-hidden="true">
        {['Layout', 'Clarity', 'Keywords', 'Fonts'].map((item, idx) => (
          <motion.span
            key={item}
            animate={{ opacity: [0.65, 1, 0.65] }}
            transition={{ duration: 2.6, delay: idx * 0.3, repeat: Infinity, ease: 'easeInOut' }}
            className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400"
          >
            <Check className="h-2.5 w-2.5" />
            {item}
          </motion.span>
        ))}
      </div>
    ),
  },
  {
    title: 'Optional Writing Assistant',
    description:
      'Compare clearer wording suggestions side by side. Accept, edit, or skip any idea — nothing changes without your approval.',
    icon: Sparkles,
    visual: (
      <div className="grid grid-cols-2 gap-2 text-[10px]" aria-hidden="true">
        <div className="rounded border border-border/70 bg-muted/50 p-2 text-muted-foreground">
          <p className="mb-1 text-[9px] font-semibold uppercase">Before</p>
          <div className="h-1.5 w-full rounded bg-muted-foreground/25" />
          <div className="mt-1 h-1.5 w-2/3 rounded bg-muted-foreground/20" />
        </div>
        <motion.div
          animate={{ borderColor: ['hsl(var(--border))', 'hsl(var(--primary))', 'hsl(var(--border))'] }}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
          className="rounded border bg-primary/5 p-2 text-primary"
        >
          <p className="mb-1 text-[9px] font-semibold uppercase">Improved</p>
          <div className="h-1.5 w-full rounded bg-primary/40" />
          <div className="mt-1 h-1.5 w-4/5 rounded bg-primary/30" />
        </motion.div>
      </div>
    ),
  },
  {
    title: 'Easy Backup & Portability',
    description:
      'Save a copy of your resume to your computer anytime and reload it later in seconds whenever you want to make updates.',
    icon: FileDown,
    visual: (
      <div className="flex items-center justify-center gap-3 rounded-md border border-border/80 bg-background/70 px-3 py-2 text-[10px] font-medium text-muted-foreground" aria-hidden="true">
        <span className="rounded border border-border px-2 py-0.5">Save copy</span>
        <motion.span
          animate={{ x: [0, 4, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          className="text-primary"
        >
          ⇄
        </motion.span>
        <span className="rounded border border-border px-2 py-0.5">Restore</span>
      </div>
    ),
  },
];

function SpotlightCard({ feature, index }: { feature: BentoFeature; index: number }) {
  const [coords, setCoords] = useState({ x: 50, y: 50 });
  const [active, setActive] = useState(false);
  const Icon = feature.icon;

  const handleMove = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setCoords({
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    });
  };

  const spotlightStyle = {
    background: active
      ? `radial-gradient(280px circle at ${coords.x}px ${coords.y}px, hsl(var(--primary) / 0.14), transparent 72%)`
      : undefined,
  } as CSSProperties;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.45, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }}
      onMouseEnter={() => setActive(true)}
      onMouseMove={handleMove}
      onMouseLeave={() => setActive(false)}
      className={cn(
        'group relative overflow-hidden rounded-xl border bg-card/85 p-5 shadow-sm transition-colors duration-300',
        active && 'border-primary/45',
      )}
    >
      <div
        aria-hidden="true"
        style={spotlightStyle}
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
      />

      <div className="relative z-10 flex h-full flex-col gap-4">
        <div className="flex h-16 flex-col justify-center">{feature.visual}</div>

        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <h3 className="text-base font-semibold tracking-tight text-foreground">
            {feature.title}
          </h3>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">{feature.description}</p>
      </div>
    </motion.div>
  );
}

export function SpotlightBentoGrid() {
  return (
    <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.5 }}
        className="mx-auto max-w-2xl text-center"
      >
        <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Everything you need for a standout resume
        </h2>
        <p className="mt-3 text-muted-foreground">
          Simple to use, easy to tailor for every job, and designed to look sharp on every screen
          and printed page.
        </p>
      </motion.div>

      <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((feature, index) => (
          <SpotlightCard key={feature.title} feature={feature} index={index} />
        ))}
      </div>
    </section>
  );
}
