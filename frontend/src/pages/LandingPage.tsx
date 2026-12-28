import { useState } from 'react';
import { MotionConfig, motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ThemeToggleSlider } from '@/components/ui/ThemeToggleSlider';
import { LivingPaperStage } from '@/features/landing/LivingPaperStage';
import { SpotlightBentoGrid } from '@/features/landing/SpotlightBentoGrid';
import {
  TEMPLATE_SHOWCASE,
  type PreviewTemplateId,
} from '@/features/landing/templateShowcaseData';
import { WorkflowShowcase } from '@/features/landing/WorkflowShowcase';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/authStore';

export function LandingPage() {
  const user = useAuthStore((state) => state.user);
  const [selectedId, setSelectedId] = useState<PreviewTemplateId>('modern');

  const activeTemplate =
    TEMPLATE_SHOWCASE.find((item) => item.id === selectedId) ?? TEMPLATE_SHOWCASE[0];

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-background text-foreground">
        {/* Top Navbar — Log in button prominently in the top-left */}
        <header className="sticky top-0 z-30 border-b bg-card/80 backdrop-blur-md">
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
          {/* Hero Section — Breathing Aurora + Studio Dot Grid + Living Paper */}
          <section className="relative overflow-hidden border-b">
            {/* Ambient studio backdrop */}
            <div
              aria-hidden="true"
              className="bg-studio-grid pointer-events-none absolute inset-0 -z-20 opacity-60 dark:opacity-50"
            />
            <div
              aria-hidden="true"
              className="animate-aurora-a pointer-events-none absolute -top-24 left-[12%] -z-10 h-96 w-96 rounded-full bg-blue-500/20 blur-[110px] dark:bg-blue-500/25"
            />
            <div
              aria-hidden="true"
              className="animate-aurora-b pointer-events-none absolute -bottom-24 right-[10%] -z-10 h-96 w-96 rounded-full bg-teal-400/20 blur-[110px] dark:bg-teal-400/20"
            />

            <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.02fr_0.98fr] lg:py-24">
              <div className="space-y-6">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Badge variant="secondary" className="gap-1.5 px-3 py-1 text-xs font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    Clean Layouts · Instant PDF Export · Free to Start
                  </Badge>
                </motion.div>

                {/* Focus-lock blur-to-sharp headline reveal */}
                <motion.h1
                  initial={{ opacity: 0, y: 18, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ duration: 0.65, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
                  className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:leading-[1.12]"
                >
                  Create a polished, job-ready resume in minutes.
                </motion.h1>

                <motion.p
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
                  className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg"
                >
                  Fill in your experience once, compare six distinct designs side by side, check how
                  well your resume fits a job posting, and download a crisp print-ready PDF.
                </motion.p>

                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-wrap items-center gap-3 pt-1"
                >
                  <Button asChild size="lg" className="group relative overflow-hidden">
                    <Link to={user ? '/dashboard' : '/register'}>
                      <span
                        aria-hidden="true"
                        className="cta-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                      />
                      <span className="relative z-10 inline-flex items-center gap-2">
                        {user ? 'Go to Dashboard' : 'Start Building Free'}
                        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                      </span>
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
                </motion.div>

                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.5, delay: 0.32 }}
                  className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-muted-foreground"
                >
                  <span>12 guided resume sections</span>
                  <span>·</span>
                  <span>6 professional designs</span>
                  <span>·</span>
                  <span>Auto-saves as you type</span>
                </motion.div>
              </div>

              {/* 3D Magnetic Living Paper Stage */}
              <LivingPaperStage
                selectedId={selectedId}
                onSelect={setSelectedId}
                activeTemplate={activeTemplate}
              />
            </div>
          </section>

          {/* Cursor-Lit Glass Bento Feature Grid */}
          <SpotlightBentoGrid />

          {/* Templates Showcase */}
          <section id="templates" className="border-y bg-muted/30">
            <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.5 }}
                className="flex flex-wrap items-end justify-between gap-4"
              >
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
              </motion.div>

              <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {TEMPLATE_SHOWCASE.map((tpl, idx) => {
                  const isSelected = tpl.id === activeTemplate.id;
                  return (
                    <motion.button
                      key={tpl.id}
                      type="button"
                      initial={{ opacity: 0, y: 18 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      whileHover={{ y: -4 }}
                      viewport={{ once: true, amount: 0.15 }}
                      transition={{ duration: 0.4, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                      onClick={() => {
                        setSelectedId(tpl.id);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={cn(
                        'flex flex-col items-start rounded-xl border bg-card p-5 text-left transition-shadow hover:border-primary/50 hover:shadow-lg',
                        isSelected && 'ring-2 ring-primary',
                      )}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="h-3 w-3 rounded-full shadow-sm"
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
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Scroll-Linked Workflow Showcase */}
          <WorkflowShowcase />

          {/* Bottom CTA */}
          <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.55 }}
              className="relative flex flex-col items-center justify-between gap-6 overflow-hidden rounded-2xl border bg-card px-6 py-12 text-center shadow-lg sm:px-12"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 -top-20 mx-auto h-40 max-w-md rounded-full bg-primary/15 blur-3xl"
              />
              <div className="relative z-10 max-w-xl space-y-2">
                <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  Ready to build a resume you&apos;re proud to send?
                </h2>
                <p className="text-sm text-muted-foreground sm:text-base">
                  Create a free account to keep multiple tailored resumes, save past versions, and
                  download clean PDFs whenever you apply.
                </p>
              </div>
              <div className="relative z-10 flex flex-wrap justify-center gap-3">
                <Button asChild size="lg" className="group relative overflow-hidden">
                  <Link to={user ? '/dashboard' : '/register'}>
                    <span
                      aria-hidden="true"
                      className="cta-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                    />
                    <span className="relative z-10 inline-flex items-center gap-2">
                      {user ? 'Open Dashboard' : 'Create Free Account'}
                      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                  </Link>
                </Button>
                {!user && (
                  <Button asChild size="lg" variant="outline">
                    <Link to="/login">Log in</Link>
                  </Button>
                )}
              </div>
            </motion.div>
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
    </MotionConfig>
  );
}
