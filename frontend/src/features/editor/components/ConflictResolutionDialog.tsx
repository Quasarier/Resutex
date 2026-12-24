import { AlertTriangle, Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { ConflictInfo } from '@/features/editor/hooks/useResumeAutosave';

interface ConflictResolutionDialogProps {
  conflict: ConflictInfo | null;
  busy: boolean;
  onReloadLatest: () => void;
  onKeepMyEdits: () => void;
}

export function ConflictResolutionDialog({
  conflict,
  busy,
  onReloadLatest,
  onKeepMyEdits,
}: ConflictResolutionDialogProps) {
  return (
    <Dialog open={Boolean(conflict)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden="true" />
            Editing conflict detected
          </DialogTitle>
          <DialogDescription>
            This resume was updated in another tab or session (server revision{' '}
            <strong className="text-foreground">v{conflict?.currentRevision}</strong>, your editor
            was at <strong className="text-foreground">v{conflict?.expectedRevision}</strong>). Your
            local edits have been preserved so nothing is silently overwritten.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onReloadLatest} disabled={busy}>
            Reload latest version
          </Button>
          <Button type="button" onClick={onKeepMyEdits} disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Keep my edits &amp; save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
