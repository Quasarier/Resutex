import { useState } from 'react';
import { CheckCircle2, History, Loader2, RotateCcw, Save, XCircle } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatDateTime } from '@/features/dashboard/format';
import type { ResumeDetail } from '@/features/resumes/api';
import {
  useCreateResumeVersion,
  useRestoreResumeVersion,
  useResumeVersions,
} from '@/features/resumes/hooks';

interface VersionHistoryDialogProps {
  resumeId: string;
  currentRevision: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  flushPendingChanges: () => Promise<boolean>;
  onRestored: (detail: ResumeDetail, restoredVersionNumber: number) => void;
}

export function VersionHistoryDialog({
  resumeId,
  currentRevision,
  open,
  onOpenChange,
  flushPendingChanges,
  onRestored,
}: VersionHistoryDialogProps) {
  const versionsQuery = useResumeVersions(resumeId, open);
  const createVersionMutation = useCreateResumeVersion(resumeId);
  const restoreVersionMutation = useRestoreResumeVersion(resumeId);

  const [label, setLabel] = useState('');
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSaveSnapshot = async () => {
    setError(null);
    setFeedback(null);
    const flushed = await flushPendingChanges();
    if (!flushed) {
      setError('Save current changes before creating a version snapshot.');
      return;
    }
    try {
      const created = await createVersionMutation.mutateAsync(label || undefined);
      setLabel('');
      setFeedback(`Saved snapshot v${created.version_number}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save version snapshot.');
    }
  };

  const handleRestore = async (versionId: string, versionNumber: number) => {
    setError(null);
    setFeedback(null);
    try {
      const restored = await restoreVersionMutation.mutateAsync({
        versionId,
        expectedRevision: currentRevision,
      });
      setConfirmRestoreId(null);
      setFeedback(
        `Restored v${versionNumber}. An automatic safety backup of your previous state was saved.`,
      );
      onRestored(restored, versionNumber);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to restore version.');
    }
  };

  const versions = versionsQuery.data?.items ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="h-5 w-5 text-primary" aria-hidden="true" />
            Version History
          </DialogTitle>
          <DialogDescription>
            Save named snapshots or restore an earlier version. Restoring always creates a safety
            backup first.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-col gap-2 rounded-md border bg-muted/30 p-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="version-label">Snapshot label (optional)</Label>
              <Input
                id="version-label"
                placeholder="e.g., Tailored for backend roles"
                value={label}
                onChange={(event) => setLabel(event.target.value)}
              />
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => void handleSaveSnapshot()}
              disabled={createVersionMutation.isPending}
            >
              {createVersionMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              Save snapshot
            </Button>
          </div>

          {feedback && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{feedback}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {versionsQuery.isPending && (
              <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Loading versions…
              </div>
            )}

            {versionsQuery.isError && (
              <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                {versionsQuery.error.message}
              </div>
            )}

            {!versionsQuery.isPending && !versionsQuery.isError && versions.length === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No saved versions yet.
              </p>
            )}

            {versions.map((version) => (
              <div
                key={version.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-card px-3 py-2.5"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">v{version.version_number}</Badge>
                    <span className="truncate text-sm font-medium text-foreground">
                      {version.label ?? `Version ${version.version_number}`}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(version.created_at)}
                  </p>
                </div>

                {confirmRestoreId === version.id ? (
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setConfirmRestoreId(null)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void handleRestore(version.id, version.version_number)}
                      disabled={restoreVersionMutation.isPending}
                    >
                      {restoreVersionMutation.isPending && (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      )}
                      Confirm restore
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setConfirmRestoreId(version.id)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Restore
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
