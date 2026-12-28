import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileDown,
  FileText,
  Layers,
  LayoutGrid,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ThemeToggleSlider } from '@/components/ui/ThemeToggleSlider';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/authStore';

type PreviewTemplateId = 'modern' | 'technical' | 'classic' | 'academic' | 'minimal' | 'compact';

interface TemplateShowcaseItem {
  id: PreviewTemplateId;
  name: string;
  category: string;
  summary: string;
  accent: string;
  layoutHint: 'sidebar' | 'mono' | 'centered' | 'rail' | 'minimal' | 'dense';
}

const TEMPLATE_SHOWCASE: readonly [TemplateShowcaseItem, ...TemplateShowcaseItem[]] = [
  {
    id: 'modern',
    name: 'Modern',
    category: 'Contemporary',
    summary: 'A clean two-column look with a bold side panel for your skills, contact info, and education.',
    accent: '#0f766e',
    layoutHint: 'sidebar',
  },
  {
    id: 'technical',
    name: 'Technical',
    category: 'Skills-Forward',
    summary: 'Organized skill badges and clear section dividers that make key strengths easy to scan.',
    accent: '#1d4ed8',
    layoutHint: 'mono',
  },
  {
    id: 'classic',
    name: 'Classic',
    category: 'Traditional',
    summary: 'Timeless centered heading with crisp dividing lines — a trusted fit for any industry.',
    accent: '#1e3a8a',
    layoutHint: 'centered',
  },
  {
    id: 'academic',
    name: 'Academic',
    category: 'Detailed CV',
    summary: 'Dates neatly aligned down the left side for education, research, teaching, and awards.',
    accent: '#7f1d1d',
    layoutHint: 'rail',
  },
  {
    id: 'minimal',
    name: 'Minimal',
    category: 'Clean & Airy',
    summary: 'Generous breathing room and calm, uncluttered styling that keeps the focus on your story.',
    accent: '#334155',
    layoutHint: 'minimal',
  },
  {
    id: 'compact',
    name: 'Compact',
    category: 'One-Page Fit',
    summary: 'Smart, balanced spacing built to fit rich career experience comfortably onto a single page.',
    accent: '#047857',
    layoutHint: 'dense',
  },
];

const FEATURES = [
  {
    title: 'Simple Section-by-Section Editor',
    description:
      'Fill in your work history, education, skills, and more. Drag sections into any order, auto-save as you type, and restore earlier versions anytime.',
    icon: Layers,
  },
  {
    title: '6 Distinct Resume Templates',
    description:
      'Choose from Classic, Academic, Modern, Minimal, Technical, and Compact. Adjust fonts, colors, spacing, and margins without ever retyping a word.',
    icon: LayoutGrid,
  },
  {
    title: 'Crisp, Print-Ready PDFs',
    description:
      'Preview every page exactly as recruiters will see it, zoom in to check alignment, and download a clean PDF ready for any application.',
    icon: Download,
  },
  {
    title: 'Built-In Resume & Job Check',
    description:
      'Catch missing contact details, vague phrasing, layout issues, and missing keywords from a job description — with clear tips you stay in control of.',
    icon: ShieldCheck,
  },
  {
    title: 'Optional Writing Assistant',
    description:
      'Compare clearer wording suggestions side by side. Accept, edit, or skip any idea — nothing changes without your approval.',
    icon: Sparkles,
  },
  {
    title: 'Easy Backup & Portability',
    description:
      'Save a copy of your resume to your computer anytime and reload it later in seconds whenever you want to make updates.',
    icon: FileDown,
  },
] as const;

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

function MiniPaperPreview({ template }: { template: TemplateShowcaseItem }) {
  const isSidebar = template.layoutHint === 'sidebar';
  const isCentered = template.layoutHint === 'centered';
  const isRail = template.layoutHint === 'rail';
  const isSkillsForward = template.layoutHint === 'mono';
  const isDense = template.layoutHint === 'dense';

  return (
    <div
      data-testid="landing-paper-preview"
      data-template={template.id}
      className="overflow-hidden rounded-md border border-slate-200 bg-white text-slate-800 shadow-xl"
    >
      {/* Paper Header */}
      <div
        className={cn(
          'px-5 py-4',
          isSidebar && 'text-white',
          isCentered && 'border-b border-slate-200 text-center',
          !isSidebar && !isCentered && 'border-b-2',
        )}
        style={{
          backgroundColor: isSidebar ? template.accent : undefined,
          borderColor: !isSidebar && !isCentered ? template.accent : undefined,
        }}
      >
        <div
          className={cn(
            'flex items-start justify-between gap-2',
            isCentered && 'flex-col items-center',
          )}
        >
          <div>
            <p
              className={cn(
                'font-bold tracking-tight',
                isDense ? 'text-base' : 'text-lg',
                isCentered && 'font-serif',
              )}
            >
              Alex Morgan
            </p>
            <p className={cn('text-[11px]', isSidebar ? 'text-white/85' : 'text-slate-600')}>
              Product Manager · Austin, TX
            </p>
          </div>
          {!isCentered && (
            <div
              className={cn(
                'text-right text-[9.5px] leading-tight',
                isSidebar ? 'text-white/80' : 'text-slate-500',
              )}
            >
              <p>alex@example.com</p>
              <p>(512) 555-0194</p>
            </div>
          )}
        </div>
      </div>

      {/* Paper Body */}
      <div
        className={cn(
          'p-5 text-[10.5px] leading-relaxed',
          isSidebar && 'grid grid-cols-[118px_1fr] gap-4',
          isDense && 'space-y-2.5 p-4 text-[10px]',
          !isSidebar && !isDense && 'space-y-3.5',
        )}
      >
        {isSidebar && (
          <div className="space-y-3 border-r border-slate-200 pr-3">
            <div>
              <p
                className="mb-1 text-[9px] font-bold uppercase tracking-wider"
                style={{ color: template.accent }}
              >
                Core Skills
              </p>
              <p className="text-[9.5px] text-slate-600">
                Product Strategy · Roadmaps · User Research · Analytics
              </p>
            </div>
            <div>
              <p
                className="mb-1 text-[9px] font-bold uppercase tracking-wider"
                style={{ color: template.accent }}
              >
                Education
              </p>
              <p className="text-[9.5px] font-semibold text-slate-800">B.A. Economics</p>
              <p className="text-[9px] text-slate-500">University of Texas</p>
            </div>
          </div>
        )}

        <div className={cn(isDense ? 'space-y-2' : 'space-y-3')}>
          <div className={cn(isRail && 'grid grid-cols-[64px_1fr] gap-2')}>
            {isRail && <span className="text-[9px] font-medium text-slate-500">2022–Now</span>}
            <div>
              <p
                className={cn(
                  'mb-1 text-[9px] font-bold uppercase tracking-wider',
                  isCentered && 'border-b border-slate-200 pb-0.5 font-serif',
                )}
                style={{ color: template.accent }}
              >
                Experience
              </p>
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-semibold text-slate-900">Senior Product Manager</p>
                {!isRail && <span className="text-[9px] text-slate-500">2022 – Present</span>}
              </div>
              <p className="text-[9.5px] text-slate-500">Northstar Health</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-3.5 text-[9.5px] text-slate-700">
                <li>Cut new-member onboarding time by 40% across mobile and web.</li>
                <li>Partnered with design and support teams serving 80,000 customers.</li>
              </ul>
            </div>
          </div>

          <div className={cn(isRail && 'grid grid-cols-[64px_1fr] gap-2')}>
            {isRail && <span className="text-[9px] font-medium text-slate-500">2023–2024</span>}
            <div>
              <p
                className={cn(
                  'mb-1 text-[9px] font-bold uppercase tracking-wider',
                  isCentered && 'border-b border-slate-200 pb-0.5 font-serif',
                )}
                style={{ color: template.accent }}
              >
                Featured Highlight
              </p>
              <p className="font-semibold text-slate-900">Customer Onboarding Redesign</p>
              {isSkillsForward ? (
                <div className="mt-1 flex flex-wrap gap-1">
                  {['Strategy', 'Roadmaps', 'Research', 'Leadership'].map((tag) => (
                    <span
                      key={tag}
                      className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[8.5px] font-medium text-slate-700"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-0.5 text-[9.5px] text-slate-600">
                  Simplified first-day setup from seven steps down to three guided screens.
                </p>
              )}
            </div>
          </div>

          {!isSidebar && (
            <div className={cn(isRail && 'grid grid-cols-[64px_1fr] gap-2')}>
              {isRail && <span className="text-[9px] font-medium text-slate-500">Core</span>}
              <div>
                <p
                  className={cn(
                    'mb-1 text-[9px] font-bold uppercase tracking-wider',
                    isCentered && 'border-b border-slate-200 pb-0.5 font-serif',
                  )}
                  style={{ color: template.accent }}
                >
                  Core Skills
                </p>
                <p className="text-[9.5px] text-slate-600">
                  Product Strategy, Roadmaps, User Research, Analytics, Team Leadership
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function LandingPage() {
  const user = useAuthStore((state) => state.user);
  const [selectedId, setSelectedId] = useState<PreviewTemplateId>('modern');

  const activeTemplate =
    TEMPLATE_SHOWCASE.find((item) => item.id === selectedId) ?? TEMPLATE_SHOWCASE[0];

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top Navbar — Log in button prominently in the top-left */}
      <header className="sticky top-0 z-30 border-b bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            {user ? (
              <Button asChild size="sm" variant="outline">
                <Link to="/dashboard">Dashboard</Link>
              </Button>
            ) : (
              <Button asChild size="sm" variant="outline">
                <Link to="/login">Log in</Link>
              </Button>
            )}

            <Link to="/" className="flex items-center gap-2 text-foreground">
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-sm">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-base font-semibold tracking-tight">Resutex</span>
            </Link>
          </div>

          <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex">
            <a
              href="#features"
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Features
            </a>
            <a
              href="#templates"
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Templates
            </a>
            <a
              href="#workflow"
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              How It Works
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <ThemeToggleSlider />
            <Button asChild size="sm">
              <Link to={user ? '/dashboard' : '/register'}>
                {user ? 'Open Workspace' : 'Get Started'}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -top-24 -z-10 mx-auto h-96 max-w-4xl rounded-full bg-primary/10 blur-3xl"
          />

          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:py-24">
            <div className="space-y-6">
              <Badge variant="secondary" className="gap-1.5 px-3 py-1 text-xs font-medium">
                <CheckCircle2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Clean Layouts · Instant PDF Export · Free to Start
              </Badge>

              <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:leading-[1.12]">
                Create a polished, job-ready resume in minutes.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Fill in your experience once, compare six distinct designs side by side, check how
                well your resume fits a job posting, and download a crisp print-ready PDF.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button asChild size="lg">
                  <Link to={user ? '/dashboard' : '/register'}>
                    {user ? 'Go to Dashboard' : 'Start Building Free'}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
                {!user && (
                  <Button asChild size="lg" variant="outline">
                    <Link to="/login">Log in</Link>
                  </Button>
                )}
                <Button asChild size="lg" variant="ghost">
                  <a href="#features">Explore Features</a>
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-muted-foreground">
                <span>12 guided resume sections</span>
                <span>·</span>
                <span>6 professional designs</span>
                <span>·</span>
                <span>Auto-saves as you type</span>
              </div>
            </div>

            {/* Interactive Preview Window */}
            <div className="rounded-xl border bg-card/90 p-4 shadow-lg sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/30" />
                  <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/30" />
                  <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/30" />
                  <span className="ml-2 text-xs font-medium text-muted-foreground">
                    Live Template Preview
                  </span>
                </div>
                <Badge variant="outline" className="text-[11px]">
                  {activeTemplate.name} · {activeTemplate.category}
                </Badge>
              </div>

              <div
                className="mb-3 flex flex-wrap gap-1.5"
                role="group"
                aria-label="Preview template styles"
              >
                {TEMPLATE_SHOWCASE.map((item) => {
                  const isActive = item.id === activeTemplate.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      aria-pressed={isActive}
                      className={cn(
                        'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                        isActive
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-input bg-background text-muted-foreground hover:bg-accent hover:text-foreground',
                      )}
                    >
                      {item.name}
                    </button>
                  );
                })}
              </div>

              <div className="rounded-lg border bg-slate-100/80 p-3 dark:bg-slate-900/80 sm:p-4">
                <MiniPaperPreview template={activeTemplate} />
              </div>

              <p className="mt-3 text-center text-[11px] text-muted-foreground">
                Switch styles anytime — your details always stay safely in place.
              </p>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Everything you need for a standout resume
            </h2>
            <p className="mt-3 text-muted-foreground">
              Simple to use, easy to tailor for every job, and designed to look sharp on every
              screen and printed page.
            </p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ title, description, icon: Icon }) => (
              <Card key={title} className="transition-colors hover:border-primary/40">
                <CardHeader className="space-y-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <CardTitle className="text-lg">{title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-sm leading-relaxed">
                    {description}
                  </CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Templates Showcase */}
        <section id="templates" className="border-y bg-muted/30">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-3xl font-bold tracking-tight text-foreground">
                  Six distinct layouts, zero retyping
                </h2>
                <p className="mt-2 max-w-xl text-muted-foreground">
                  Pick the style that fits your role and personality. Click any card to see how it
                  looks above.
                </p>
              </div>
              <Button asChild variant="outline">
                <Link to={user ? '/templates' : '/register'}>
                  Try all templates
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {TEMPLATE_SHOWCASE.map((tpl) => {
                const isSelected = tpl.id === activeTemplate.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(tpl.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={cn(
                      'flex flex-col items-start rounded-lg border bg-card p-5 text-left transition-all hover:border-primary/50 hover:shadow-md',
                      isSelected && 'ring-2 ring-primary',
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: tpl.accent }}
                        />
                        <h3 className="font-semibold text-foreground">{tpl.name}</h3>
                      </div>
                      <Badge variant="secondary" className="text-[11px]">
                        {tpl.category}
                      </Badge>
                    </div>
                    <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                      {tpl.summary}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 3-Step Workflow */}
        <section id="workflow" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-foreground">
              From blank page to ready-to-send PDF
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {WORKFLOW_STEPS.map(({ step, title, description }) => (
              <div key={step} className="rounded-xl border bg-card p-6">
                <span className="text-xs font-semibold tracking-wider text-primary">
                  STEP {step}
                </span>
                <h3 className="mt-2 text-lg font-semibold text-foreground">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <div className="flex flex-col items-center justify-between gap-6 rounded-2xl border bg-card px-6 py-12 text-center shadow-sm sm:px-12">
            <div className="max-w-xl space-y-2">
              <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Ready to build a resume you&apos;re proud to send?
              </h2>
              <p className="text-sm text-muted-foreground sm:text-base">
                Create a free account to keep multiple tailored resumes, save past versions, and
                download clean PDFs whenever you apply.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <Button asChild size="lg">
                <Link to={user ? '/dashboard' : '/register'}>
                  {user ? 'Open Dashboard' : 'Create Free Account'}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              {!user && (
                <Button asChild size="lg" variant="outline">
                  <Link to="/login">Log in</Link>
                </Button>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t bg-card/50">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Resutex — Modern Resume Builder</span>
          </div>
          <div className="flex items-center gap-4">
            <a href="#features" className="hover:text-foreground">
              Features
            </a>
            <a href="#templates" className="hover:text-foreground">
              Templates
            </a>
            <Link to="/login" className="hover:text-foreground">
              Log in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
