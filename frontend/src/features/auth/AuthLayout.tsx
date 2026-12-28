import type { ReactNode } from 'react';
import { FileText } from 'lucide-react';
import { Link } from 'react-router-dom';

import { ThemeToggleSlider } from '@/components/ui/ThemeToggleSlider';

interface AuthLayoutProps {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthLayout({ title, description, children, footer }: AuthLayoutProps) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background px-4 py-12">
      <div aria-hidden="true" className="atelier-grid pointer-events-none absolute inset-0 opacity-75" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/4 h-96 w-96 -translate-x-1/2 rounded-full bg-primary/10 blur-[120px]"
      />
      <div className="fixed right-4 top-4 z-10">
        <ThemeToggleSlider />
      </div>
      <div className="relative z-10 w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <Link to="/" className="flex items-center gap-2.5 text-foreground">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-foreground text-background shadow-sm">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="font-display text-2xl font-medium tracking-tight">Resutex</span>
          </Link>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
            Print-Ready Resume Atelier
          </p>
        </div>

        <div className="rounded-2xl border bg-card/90 p-6 shadow-xl backdrop-blur-sm sm:p-8">
          <div className="mb-6 space-y-1.5">
            <h1 className="font-display text-2xl font-medium tracking-tight text-foreground">
              {title}
            </h1>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
          {children}
        </div>

        {footer && <div className="text-center text-sm text-muted-foreground">{footer}</div>}
      </div>
    </div>
  );
}
