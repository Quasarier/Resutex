import { useEffect, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

import { refreshAuthSession } from '@/features/auth/api';
import { getCookieValue } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';

interface AuthBootstrapProps {
  children: ReactNode;
}

export function AuthBootstrap({ children }: AuthBootstrapProps) {
  const isInitialized = useAuthStore((state) => state.isInitialized);
  const setSession = useAuthStore((state) => state.setSession);
  const clearSession = useAuthStore((state) => state.clearSession);

  useEffect(() => {
    if (isInitialized) {
      return;
    }

    const csrfToken = getCookieValue('resutex_csrf_token');
    if (!csrfToken) {
      clearSession();
      return;
    }

    let cancelled = false;
    void refreshAuthSession()
      .then((session) => {
        if (!cancelled) {
          setSession(session.access_token, session.user);
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearSession();
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isInitialized, setSession, clearSession]);

  if (!isInitialized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
          <span>Restoring session…</span>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
