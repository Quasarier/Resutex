import { useEffect, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

import { getCookieValue, tryRefreshAccessToken } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';

interface AuthBootstrapProps {
  children: ReactNode;
}

export function AuthBootstrap({ children }: AuthBootstrapProps) {
  const isInitialized = useAuthStore((state) => state.isInitialized);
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

    // Use the shared single-flight refresh helper so React.StrictMode double-mounts
    // cannot send the same rotating refresh token twice and trigger reuse revocation.
    void tryRefreshAccessToken();
  }, [isInitialized, clearSession]);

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
