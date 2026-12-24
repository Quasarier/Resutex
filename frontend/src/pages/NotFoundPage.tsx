import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <p className="text-sm font-medium text-primary">404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        The route you requested does not exist in the Phase 1 foundation shell.
      </p>
      <Button asChild className="mt-6" size="sm">
        <Link to="/">Return to Foundation Status</Link>
      </Button>
    </div>
  );
}
