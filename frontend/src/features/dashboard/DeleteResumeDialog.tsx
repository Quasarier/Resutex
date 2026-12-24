import { useState } from 'react';
import { Loader2, XCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { ResumeSummary } from '@/features/resumes/api';
import { useDeleteResume } from '@/features/resumes/hooks';

interface DeleteResumeDialogProps {
  resume: ResumeSummary | null;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}

export function DeleteResumeDialog({ resume, onOpenChange, onDeleted }: DeleteResumeDialogProps) {
  const deleteMutation = useDeleteResume();
  const [serverError, setServerError] = useState<string | null>(null);

  const handleConfirm = async () => {
    if (!resume) return;
    setServerError(null);
    try {
      await deleteMutation.mutateAsync(resume.id);
      onOpenChange(false);
      onDeleted?.();
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Unable to delete resume.');
    }
  };

  return (
    <Dialog open={Boolean(resume)} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete resume?</DialogTitle>
          <DialogDescription>
            This permanently deletes <strong className="text-foreground">{resume?.title}</strong>{' '}
            and all of its saved versions. This action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800"
          >
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirm}
            disabled={deleteMutation.isPending}
          >
            {deleteMutation.isPending && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            Delete permanently
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
