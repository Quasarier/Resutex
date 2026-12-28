import { useEffect, useState } from 'react';
import { MotionConfig, motion, useScroll, useSpring } from 'framer-motion';
import { ArrowRight, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { ThemeToggleSlider } from '@/components/ui/ThemeToggleSlider';
import { InspectChapter } from '@/features/landing/InspectChapter';
import { LivingPaperStage } from '@/features/landing/LivingPaperStage';
import { RefineChapter } from '@/features/landing/RefineChapter';
import { StyleChapter } from '@/features/landing/StyleChapter';
import {
  TEMPLATE_SHOWCASE,
  type PreviewTemplateId,
} from '@/features/landing/templateShowcaseData';
import { TransparencyAndFaq } from '@/features/landing/TransparencyAndFaq';
import { WriteChapter } from '@/features/landing/WriteChapter';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/authStore';

const CHAPTERS = [
  { id: 'write', num: '01', label: 'Write' },
  { id: 'style', num: '02', label: 'Style' },
  { id: 'inspect', num: '03', label: 'Inspect' },
  { id: 'refine', num: '04', label: 'Refine' },
  { id: 'promise', num: '05', label: 'Promise' },
] as const;

type ChapterId = (typeof CHAPTERS)[number]['id'];

export function LandingPage() {
  const user = useAuthStore((state) => state.user);
  const [selectedId, setSelectedId] = useState<PreviewTemplateId>('modern');
  const [activeChapter, setActiveChapter] = useState<ChapterId>('write');

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 200,
    damping: 32,
    restDelta: 0.001,
  });

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;

    const elements = CHAPTERS.map((chapter) => document.getElementById(chapter.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        const firstVisible = visible[0];
        if (firstVisible) {
          const match = CHAPTERS.find((c) => c.id === firstVisible.target.id);
          if (match) setActiveChapter(match.id);
        }
      },
      { rootMargin: '-25% 0px -45% 0px', threshold: [0.1, 0.35, 0.6] },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const activeTemplate =
    TEMPLATE_SHOWCASE.find((item) => item.id === selectedId) ?? TEMPLATE_SHOWCASE[0];

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#F7F5F0] text-[#14171F] transition-colors duration-300 dark:bg-[#090B10] dark:text-[#F4F1EA]">
        {/* Sticky Chapter Header — Log in button prominently in the top-left */}
        <header className="sticky top-0 z-40 border-b border-[#14171F]/10 bg-[#F7F5F0]/85 backdrop-blur-md dark:border-white/10 dark:bg-[#090B10]/85">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
            <div className="flex items-center gap-3">
              {user ? (
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className="rounded-full border-[#14171F]/20 bg-transparent text-[#14171F] hover:border-[#B45309]/50 hover:text-[#B45309] dark:border-white/20 dark:text-[#F4F1EA] dark:hover:border-[#E09153]/50 dark:hover:text-[#E09153]"
                >
                  <Link to="/dashboard">Dashboard</Link>
                </Button>
              ) : (
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className="rounded-full border-[#14171F]/20 bg-transparent text-[#14171F] hover:border-[#B45309]/50 hover:text-[#B45309] dark:border-white/20 dark:text-[#F4F1EA] dark:hover:border-[#E09153]/50 dark:hover:text-[#E09153]"
                >
                  <Link to="/login">Log in</Link>
                </Button>
              )}

              <Link to="/" className="flex items-center gap-2.5 text-[#14171F] dark:text-[#F4F1EA]">
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#14171F] text-[#FAF8F3] shadow-sm dark:bg-[#F4F1EA] dark:text-[#0B0D12]">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="font-display text-lg font-medium tracking-tight">Resutex</span>
              </Link>
            </div>

            <nav aria-label="Chapter navigation" className="hidden items-center gap-1 lg:flex">
              {CHAPTERS.map((chapter) => {
                const isActive = activeChapter === chapter.id;
                return (
                  <a
                    key={chapter.id}
                    href={`#${chapter.id}`}
                    className={cn(
                      'relative inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
                      isActive
                        ? 'text-[#14171F] dark:text-[#F4F1EA]'
                        : 'text-[#6B6D75] hover:text-[#14171F] dark:text-[#8E93A0] dark:hover:text-[#F4F1EA]',
                    )}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="active-chapter-dot"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="h-1.5 w-1.5 rounded-full bg-[#B45309] dark:bg-[#E09153]"
                      />
                    )}
                    <span className="opacity-55">{chapter.num}</span>
                    <span>{chapter.label}</span>
                  </a>
                );
              })}
            </nav>

            <div className="flex items-center gap-3">
              <ThemeToggleSlider />
              <Button
                asChild
                size="sm"
                className="rounded-full bg-[#14171F] text-[#FAF8F3] hover:bg-[#14171F]/90 dark:bg-[#F4F1EA] dark:text-[#0B0D12] dark:hover:bg-[#F4F1EA]/90"
              >
                <Link to={user ? '/dashboard' : '/register'}>
                  {user ? 'Open Workspace' : 'Get Started'}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>

          {/* Scroll-linked hairline progress indicator */}
          <motion.div
            aria-hidden="true"
            style={{ scaleX: smoothProgress, transformOrigin: '0% 50%' }}
            className="h-[2px] w-full bg-gradient-to-r from-[#B45309] via-[#E09153] to-[#2563EB]"
          />
        </header>

        <main>
          {/* Editorial Hero — Fine Print Atelier */}
          <section className="relative overflow-hidden border-b border-[#14171F]/10 dark:border-white/10">
            <div
              aria-hidden="true"
              className="atelier-grid pointer-events-none absolute inset-0 -z-20 opacity-80 dark:opacity-70"
            />
            <div
              aria-hidden="true"
              className="animate-aurora-a pointer-events-none absolute -top-28 left-[14%] -z-10 h-[26rem] w-[26rem] rounded-full bg-[#D98245]/[0.18] blur-[120px] dark:bg-[#E09153]/[0.16]"
            />
            <div
              aria-hidden="true"
              className="animate-aurora-b pointer-events-none absolute -bottom-28 right-[8%] -z-10 h-[26rem] w-[26rem] rounded-full bg-[#2563EB]/[0.14] blur-[125px] dark:bg-[#3B82F6]/[0.16]"
            />

            <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14 lg:py-24">
              <div className="space-y-7">
                <motion.p
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="inline-flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#B45309] dark:text-[#E09153]"
                >
                  <span className="h-px w-6 bg-current" aria-hidden="true" />
                  Print-Ready Resume Atelier
                </motion.p>

                <motion.h1
                  initial={{ opacity: 0, y: 18, filter: 'blur(6px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ duration: 0.65, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
                  className="font-display text-5xl font-medium leading-[1.04] tracking-tight text-[#14171F] dark:text-[#F4F1EA] sm:text-6xl lg:text-[66px]"
                >
                  Your career,{' '}
                  <span className="italic text-[#B45309] dark:text-[#E09153]">
                    beautifully set
                  </span>{' '}
                  on paper.
                </motion.h1>

                <motion.p
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
                  className="max-w-xl text-base leading-relaxed text-[#525660] dark:text-[#9CA3AF] sm:text-lg"
                >
                  Write your story once, move between six refined designs without retyping, see how
                  your resume reads beside any job posting, and download a crisp print-ready PDF.
                </motion.p>

                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-wrap items-center gap-3 pt-1"
                >
                  <Button
                    asChild
                    size="lg"
                    className="group relative overflow-hidden rounded-full bg-[#14171F] text-[#FAF8F3] hover:bg-[#14171F]/90 dark:bg-[#F4F1EA] dark:text-[#0B0D12] dark:hover:bg-[#F4F1EA]/90"
                  >
                    <Link to={user ? '/dashboard' : '/register'}>
                      <span
                        aria-hidden="true"
                        className="cta-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/3 -translate-x-[140%] bg-gradient-to-r from-transparent via-white/30 to-transparent opacity-0 group-hover:opacity-100"
                      />
                      <span className="relative z-10 inline-flex items-center gap-2">
                        {user ? 'Go to Dashboard' : 'Start Building Free'}
                        <ArrowRight
                          className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </Link>
                  </Button>
                  {!user && (
                    <Button
                      asChild
                      size="lg"
                      variant="outline"
                      className="rounded-full border-[#14171F]/20 bg-transparent text-[#14171F] hover:border-[#B45309]/50 hover:text-[#B45309] dark:border-white/20 dark:text-[#F4F1EA] dark:hover:border-[#E09153]/50 dark:hover:text-[#E09153]"
                    >
                      <Link to="/login">Log in</Link>
                    </Button>
                  )}
                  <Button
                    asChild
                    size="lg"
                    variant="ghost"
                    className="rounded-full text-[#525660] hover:text-[#14171F] dark:text-[#9CA3AF] dark:hover:text-[#F4F1EA]"
                  >
                    <a href="#write">Explore chapters</a>
                  </Button>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.5, delay: 0.32 }}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#14171F]/10 pt-5 text-xs text-[#6B6D75] dark:border-white/10 dark:text-[#8E93A0]"
                >
                  <span>12 guided sections</span>
                  <span aria-hidden="true">·</span>
                  <span>6 distinct layouts</span>
                  <span aria-hidden="true">·</span>
                  <span>Print-ready PDF export</span>
                  <span aria-hidden="true">·</span>
                  <span>Auto-saved</span>
                </motion.div>
              </div>

              {/* Hero 3D Interactive Proof Stage */}
              <LivingPaperStage
                selectedId={selectedId}
                onSelect={setSelectedId}
                activeTemplate={activeTemplate}
              />
            </div>
          </section>

          {/* Five Interactive Editorial Chapters */}
          <WriteChapter />
          <StyleChapter
            selectedId={selectedId}
            onSelect={setSelectedId}
            activeTemplate={activeTemplate}
            isAuthenticated={Boolean(user)}
          />
          <InspectChapter />
          <RefineChapter />
          <TransparencyAndFaq />

          {/* Closing Editorial CTA */}
          <section className="relative overflow-hidden py-24 sm:py-32">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto h-72 max-w-2xl rounded-full bg-[#D98245]/[0.14] blur-[120px] dark:bg-[#E09153]/[0.12]"
            />
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.55 }}
              className="relative z-10 mx-auto max-w-3xl space-y-6 px-4 text-center sm:px-6"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#B45309] dark:text-[#E09153]">
                Begin Today
              </p>
              <h2 className="font-display text-4xl font-medium leading-[1.06] tracking-tight text-[#14171F] dark:text-[#F4F1EA] sm:text-6xl">
                Ready to put your best work{' '}
                <span className="italic text-[#B45309] dark:text-[#E09153]">on paper?</span>
              </h2>
              <p className="mx-auto max-w-xl text-base leading-relaxed text-[#525660] dark:text-[#9CA3AF]">
                Create a free account to build tailored resumes, revisit earlier versions, and
                download clean watermark-free PDFs whenever you apply.
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <Button
                  asChild
                  size="lg"
                  className="group relative overflow-hidden rounded-full bg-[#14171F] text-[#FAF8F3] hover:bg-[#14171F]/90 dark:bg-[#F4F1EA] dark:text-[#0B0D12] dark:hover:bg-[#F4F1EA]/90"
                >
                  <Link to={user ? '/dashboard' : '/register'}>
                    <span
                      aria-hidden="true"
                      className="cta-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/3 -translate-x-[140%] bg-gradient-to-r from-transparent via-white/30 to-transparent opacity-0 group-hover:opacity-100"
                    />
                    <span className="relative z-10 inline-flex items-center gap-2">
                      {user ? 'Open Dashboard' : 'Create Free Account'}
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                </Button>
                {!user && (
                  <Button
                    asChild
                    size="lg"
                    variant="outline"
                    className="rounded-full border-[#14171F]/20 bg-transparent text-[#14171F] hover:border-[#B45309]/50 hover:text-[#B45309] dark:border-white/20 dark:text-[#F4F1EA] dark:hover:border-[#E09153]/50 dark:hover:text-[#E09153]"
                  >
                    <Link to="/login">Log in</Link>
                  </Button>
                )}
              </div>
            </motion.div>
          </section>
        </main>

        {/* Architectural Footer */}
        <footer className="border-t border-[#14171F]/10 bg-[#F1EEE7]/60 dark:border-white/10 dark:bg-[#0B0D13]">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-[#6B6D75] dark:text-[#8E93A0] sm:flex-row sm:px-6">
            <div className="flex items-center gap-2.5">
              <FileText className="h-4 w-4 text-[#B45309] dark:text-[#E09153]" aria-hidden="true" />
              <span className="font-display text-sm font-medium text-[#14171F] dark:text-[#F4F1EA]">
                Resutex
              </span>
              <span aria-hidden="true">—</span>
              <span>Calm, print-ready resumes.</span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-5">
              {CHAPTERS.map((chapter) => (
                <a
                  key={chapter.id}
                  href={`#${chapter.id}`}
                  className="transition-colors hover:text-[#14171F] dark:hover:text-[#F4F1EA]"
                >
                  {chapter.label}
                </a>
              ))}
              <Link
                to="/login"
                className="font-medium text-[#14171F] transition-colors hover:text-[#B45309] dark:text-[#F4F1EA] dark:hover:text-[#E09153]"
              >
                Log in
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
