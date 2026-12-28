import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileCode2,
  FileJson,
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
    summary: 'Asymmetric sidebar with a crisp accent band for skills, contact, and credentials.',
    accent: '#0f766e',
    layoutHint: 'sidebar',
  },
  {
    id: 'technical',
    name: 'Technical',
    category: 'Engineering',
    summary: 'Structured skill matrix and clean monospace tags tailored for software roles.',
    accent: '#1d4ed8',
    layoutHint: 'mono',
  },
  {
    id: 'classic',
    name: 'Classic',
    category: 'Traditional',
    summary: 'Centered single-column serif hierarchy with crisp horizontal section rules.',
    accent: '#1e3a8a',
    layoutHint: 'centered',
  },
  {
    id: 'academic',
    name: 'Academic',
    category: 'Research & CV',
    summary: 'Left date-rail layout built for publications, research, teaching, and grants.',
    accent: '#7f1d1d',
    layoutHint: 'rail',
  },
  {
    id: 'minimal',
    name: 'Minimal',
    category: 'Editorial',
    summary: 'Swiss-inspired whitespace and restrained typography that lets substance lead.',
    accent: '#334155',
    layoutHint: 'minimal',
  },
  {
    id: 'compact',
    name: 'Compact',
    category: 'High Density',
    summary: 'Split header and disciplined spacing for fitting dense experience on one page.',
    accent: '#047857',
    layoutHint: 'dense',
  },
];

const FEATURES = [
  {
    title: '12-Section Structured Editor',
    description:
      'Drag-and-drop entry and section ordering, live Zod validation, debounced autosave, HTTP 409 conflict recovery, and version history restore.',
    icon: Layers,
  },
  {
    title: '6 Distinct Resume Templates',
    description:
      'Switch between Classic, Academic, Modern, Minimal, Technical, and Compact with full font, margin, color, and spacing controls without losing content.',
    icon: LayoutGrid,
  },
  {
    title: 'Isolated XeLaTeX PDF Engine',
    description:
      'Real LaTeX typesetting compiled inside a hardened sandbox with 6 curated fonts, SHA-256 caching, and an embedded PDF.js live viewer.',
    icon: FileCode2,
  },
  {
    title: 'Deterministic ATS Validation',
    description:
      'Read-only structural checks, bullet quality review, job-description keyword comparison, and compiled PDF text and font inspection.',
    icon: ShieldCheck,
  },
  {
    title: 'Human-Controlled AI Assistant',
    description:
      'Optional side-by-side writing and tailoring suggestions with factual-preservation warnings. Never overwrites your resume automatically.',
    icon: Sparkles,
  },
  {
    title: 'Portable Open JSON (resume.v1)',
    description:
      'Content and styling stay cleanly separated. Export and import schema-validated JSON anytime with preview before replacing.',
    icon: FileJson,
  },
] as const;

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Structure Your Content',
    description:
      'Add experience, projects, education, skills, publications, and custom sections once in a validated, autosaving workspace.',
  },
  {
    step: '02',
    title: 'Customize Any Template',
    description:
      'Preview all six layouts instantly, reorder sections, tune typography and margins, and keep every bullet completely intact.',
  },
  {
    step: '03',
    title: 'Compile PDF & Run ATS Check',
    description:
      'Render an authoritative XeLaTeX PDF, inspect extracted text and JD keyword alignment, then download your ready-to-send file.',
  },
] as const;

function MiniPaperPreview({ template }: { template: TemplateShowcaseItem }) {
  const isSidebar = template.layoutHint === 'sidebar';
  const isCentered = template.layoutHint === 'centered';
  const isRail = template.layoutHint === 'rail';
  const isMono = template.layoutHint === 'mono';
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
            <p
              className={cn(
                'text-[11px]',
                isSidebar ? 'text-white/85' : 'text-slate-600',
                isMono && 'font-mono',
              )}
            >
              Senior Backend Engineer · Zürich
            </p>
          </div>
          {!isCentered && (
            <div
              className={cn(
                'text-right text-[9.5px] leading-tight',
                isSidebar ? 'text-white/80' : 'text-slate-500',
                isMono && 'font-mono',
              )}
            >
              <p>alex@example.com</p>
              <p>github.com/alexm</p>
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
                Skills
              </p>
              <p className="text-[9.5px] text-slate-600">Python · FastAPI · TypeScript · Docker</p>
            </div>
            <div>
              <p
                className="mb-1 text-[9px] font-bold uppercase tracking-wider"
                style={{ color: template.accent }}
              >
                Education
              </p>
              <p className="text-[9.5px] font-semibold text-slate-800">M.Sc. Computer Science</p>
              <p className="text-[9px] text-slate-500">ETH Zürich</p>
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
                <p className="font-semibold text-slate-900">Staff Software Engineer</p>
                {!isRail && <span className="text-[9px] text-slate-500">2022 – Present</span>}
              </div>
              <p className="text-[9.5px] text-slate-500">Alpine Systems AG</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-3.5 text-[9.5px] text-slate-700">
                <li>Cut PDF render p99 latency from 4.8s to 1.2s with SHA-256 caching.</li>
                <li>Led migration of 12 API services to strict TypeScript &amp; OpenAPI.</li>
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
                Selected Project
              </p>
              <p className="font-semibold text-slate-900">DocForge Schema Validator</p>
              {isMono ? (
                <div className="mt-1 flex flex-wrap gap-1">
                  {['Python', 'FastAPI', 'PostgreSQL', 'XeLaTeX'].map((tag) => (
                    <span
                      key={tag}
                      className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[8.5px] text-slate-700"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-0.5 text-[9.5px] text-slate-600">
                  Cross-language Draft 2020-12 JSON schema verification pipeline.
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
                  Technical Skills
                </p>
                <p className="text-[9.5px] text-slate-600">
                  Python, TypeScript, React, FastAPI, PostgreSQL, Redis, Docker, XeLaTeX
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
                XeLaTeX Typesetting · Structured JSON · ATS Check
              </Badge>

              <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:leading-[1.12]">
                Build publication-grade resumes without fighting LaTeX.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Write your career history once in a structured 12-section editor, switch across six
                distinct templates instantly, compile real XeLaTeX PDFs in an isolated engine, and
                validate ATS readiness with transparent, read-only feedback.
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
                <span>12 canonical sections</span>
                <span>·</span>
                <span>6 curated font families</span>
                <span>·</span>
                <span>Schema-validated JSON export</span>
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
                Switching templates keeps every section entry completely untouched.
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
              Engineered like a serious document platform — zero lock-in, zero silent overwrites,
              and crisp PDF typography every time.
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
                  Six distinct layouts, one source of truth
                </h2>
                <p className="mt-2 max-w-xl text-muted-foreground">
                  Each template has a dedicated React draft view and a matching offline XeLaTeX
                  stylesheet. Click any card to preview it above.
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
              From blank draft to print-ready PDF in minutes
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {WORKFLOW_STEPS.map(({ step, title, description }) => (
              <div key={step} className="rounded-xl border bg-card p-6">
                <span className="font-mono text-xs font-semibold text-primary">STEP {step}</span>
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
                Ready to build your next resume?
              </h2>
              <p className="text-sm text-muted-foreground sm:text-base">
                Create a free account to organize multiple resumes, track version snapshots, and
                export real XeLaTeX PDFs anytime.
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
            <span>Resutex — Structured Career Document Platform</span>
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
