import { Moon, Sun } from 'lucide-react';

import { cn } from '@/lib/utils';
import { useUiStore } from '@/stores/uiStore';

interface ThemeToggleSliderProps {
  className?: string;
}

export function ThemeToggleSlider({ className }: ThemeToggleSliderProps) {
  const theme = useUiStore((state) => state.theme);
  const toggleTheme = useUiStore((state) => state.toggleTheme);
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label="Toggle dark mode"
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={toggleTheme}
      className={cn(
        'relative inline-flex h-7 w-14 shrink-0 cursor-pointer items-center rounded-full border border-input bg-muted p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        className,
      )}
    >
      <Sun
        className="pointer-events-none absolute left-1.5 h-3.5 w-3.5 text-amber-500/70"
        aria-hidden="true"
      />
      <Moon
        className="pointer-events-none absolute right-1.5 h-3.5 w-3.5 text-slate-400"
        aria-hidden="true"
      />
      <span
        className={cn(
          'relative z-10 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-transform duration-200',
          isDark ? 'translate-x-7' : 'translate-x-0',
        )}
      >
        {isDark ? (
          <Moon className="h-3 w-3" aria-hidden="true" />
        ) : (
          <Sun className="h-3 w-3" aria-hidden="true" />
        )}
      </span>
    </button>
  );
}
