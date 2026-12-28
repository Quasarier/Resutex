import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus } from 'lucide-react';

import { cn } from '@/lib/utils';

const PROMISE_SPECS = [
  { label: 'Advertisements', value: 'None' },
  { label: 'Watermarks on PDFs', value: 'None' },
  { label: 'Paywalled layouts', value: 'None' },
  { label: 'Portable backup copy', value: 'Export & restore anytime' },
  { label: 'Cost to start', value: 'Free ($0)' },
] as const;

const FAQ_ITEMS = [
  {
    index: '01',
    question: 'Is Resutex really free to use?',
    answer:
      'Yes. Create an account, build multiple tailored resumes, switch across all six designs, run resume checks, and download watermark-free PDFs at no cost.',
  },
  {
    index: '02',
    question: 'Will I lose my writing when I switch layouts?',
    answer:
      'Never. Your content lives separately from your chosen design. Try Classic, Modern, Academic, Technical, Minimal, or Compact as often as you like with zero retyping.',
  },
  {
    index: '03',
    question: 'Will my downloaded PDF look sharp when printed or emailed?',
    answer:
      'Every resume is professionally typeset into a crisp, print-ready PDF with balanced margins, clear headings, and selectable text so both people and hiring systems can read it effortlessly.',
  },
  {
    index: '04',
    question: 'How does the job description check work?',
    answer:
      'Paste a job posting beside your resume to see which strengths already match, which terms are missing, and where clarity can improve. It never guesses hiring odds or asks you to stuff keywords.',
  },
  {
    index: '05',
    question: 'Do writing suggestions ever rewrite my resume automatically?',
    answer:
      'No. Suggestions are strictly side by side and stay faithful to the details you already wrote. You decide whether to accept, edit, or keep your original sentence.',
  },
  {
    index: '06',
    question: 'Can I keep backups or tailored versions for different roles?',
    answer:
      'Yes. Save as many resumes as you need inside your account, restore earlier versions whenever you want a redo, and download a portable backup file to keep or re-import anytime.',
  },
] as const;

export function TransparencyAndFaq() {
  const [openIndex, setOpenIndex] = useState<string | null>('01');

  const toggleItem = (idx: string) => {
    setOpenIndex((prev) => (prev === idx ? null : idx));
  };

  return (
    <section
      id="promise"
      className="relative scroll-mt-20 border-b border-[#14171F]/10 py-24 dark:border-white/10 sm:py-32"
    >
      <div className="mx-auto max-w-6xl space-y-24 px-4 sm:px-6">
        {/* Archival Print Colophon / Transparency Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55 }}
          className="grid items-center gap-10 rounded-2xl border border-[#14171F]/[0.12] bg-white/75 p-7 shadow-lg dark:border-white/10 dark:bg-[#10131B]/85 sm:p-10 lg:grid-cols-[1fr_0.9fr]"
        >
          <div className="space-y-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#B45309] dark:text-[#E09153]">
              05 — Our Promise
            </p>
            <h2 className="font-display text-4xl font-medium leading-[1.08] tracking-tight text-[#14171F] dark:text-[#F4F1EA] sm:text-[44px]">
              Built to serve your career,{' '}
              <span className="italic text-[#B45309] dark:text-[#E09153]">
                not trap your work.
              </span>
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-[#525660] dark:text-[#9CA3AF] sm:text-base">
              Job hunting is stressful enough without surprise download fees or locked layouts. Your
              resume stays yours, clean and ready whenever an opportunity appears.
            </p>
          </div>

          <dl className="divide-y divide-[#14171F]/10 border-y border-[#14171F]/10 dark:divide-white/10 dark:border-white/10">
            {PROMISE_SPECS.map((spec) => (
              <div key={spec.label} className="flex items-center justify-between gap-4 py-3.5">
                <dt className="text-sm text-[#525660] dark:text-[#9CA3AF]">{spec.label}</dt>
                <dd
                  className={cn(
                    'text-sm font-semibold',
                    spec.label === 'Cost to start'
                      ? 'font-display text-lg text-[#B45309] dark:text-[#E09153]'
                      : 'text-[#14171F] dark:text-[#F4F1EA]',
                  )}
                >
                  {spec.value}
                </dd>
              </div>
            ))}
          </dl>
        </motion.div>

        {/* Numbered Editorial FAQ */}
        <div className="grid gap-10 lg:grid-cols-[0.65fr_1.35fr]">
          <div className="space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#B45309] dark:text-[#E09153]">
              Questions
            </p>
            <h3 className="font-display text-3xl font-medium tracking-tight text-[#14171F] dark:text-[#F4F1EA] sm:text-4xl">
              Good things to know before you begin.
            </h3>
          </div>

          <div className="divide-y divide-[#14171F]/10 border-y border-[#14171F]/10 dark:divide-white/10 dark:border-white/10">
            {FAQ_ITEMS.map((item) => {
              const isOpen = openIndex === item.index;
              return (
                <div key={item.index} className="py-1">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleItem(item.index)}
                    className="flex w-full items-center gap-4 py-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D98245] sm:gap-6"
                  >
                    <span className="font-display w-8 shrink-0 text-lg text-[#B45309]/80 dark:text-[#E09153]/80">
                      {item.index}
                    </span>
                    <span className="flex-1 text-base font-medium text-[#14171F] dark:text-[#F4F1EA] sm:text-lg">
                      {item.question}
                    </span>
                    <motion.span
                      animate={{ rotate: isOpen ? 45 : 0 }}
                      transition={{ duration: 0.2 }}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#14171F]/15 text-[#525660] dark:border-white/15 dark:text-[#9CA3AF]"
                      aria-hidden="true"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </motion.span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="pb-6 pl-12 pr-6 text-sm leading-relaxed text-[#525660] dark:text-[#9CA3AF] sm:pl-14 sm:text-base">
                          {item.answer}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
