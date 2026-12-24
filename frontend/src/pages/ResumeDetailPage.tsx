import { useState } from 'react';
import { ArrowLeft, Copy, Info, Loader2, Pencil, Trash2, XCircle } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DeleteResumeDialog } from '@/features/dashboard/DeleteResumeDialog';
import {
  capitalize,
  formatDateTime,
  getStatusBadgeVariant,
} from '@/features/dashboard/format';
import { RenameResumeDialog } from '@/features/dashboard/RenameResumeDialog';
import { useDuplicateResume, useResume } from '@/features/resumes/hooks';

export function ResumeDetailPage() {
  const { resumeId } = useParams<{ resumeId: string }>();
  const navigate = useNavigate();
  const resumeQuery = useResume(resumeId);
  const duplicateMutation = useDuplicateResume();

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const resume = resumeQuery.data;

  const handleDuplicate = async () => {
    if (!resume) return;
    setActionError(null);
    try {
      const copy = await duplicateMutation.mutateAsync(resume.id);
      navigate(`/resumes/${copy.id}`);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to duplicate resume.');
    }
  };

  if (resumeQuery.isPending) {
    return (
      <div className="flex items-center gap-2 py-16 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
        Loading resume record…
      </div>
    );
  }

  if (resumeQuery.isError || !resume) {
    return (
      <Card className="p-8 text-center">
        <div className="mx-auto flex max-w-md flex-col items-center gap-3">
          <XCircle className="h-8 w-8 text-destructive" aria-hidden="true" />
          <h1 className="text-lg font-semibold">Resume unavailable</h1>
          <p className="text-sm text-muted-foreground">
            {resumeQuery.error?.message ?? 'This resume does not exist or you do not have access.'}
          </p>
          <Button asChild variant="outline" size="sm" className="mt-2">
            <Link to="/dashboard">Back to Dashboard</Link>
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Dashboard
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight">{resume.title}</h1>
            <Badge variant={getStatusBadgeVariant(resume.status)}>
              {capitalize(resume.status)}
            </Badge>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
            Rename / Status
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleDuplicate()}
            disabled={duplicateMutation.isPending}
          >
            <Copy className="h-4 w-4" aria-hidden="true" />
            Duplicate
          </Button>
          <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete
          </Button>
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Document Metadata</CardTitle>
            <CardDescription>Persisted in PostgreSQL with ownership enforcement</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-muted-foreground">Schema Version</dt>
                <dd className="font-medium">v{resume.schema_version}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Revision</dt>
                <dd className="font-medium">{resume.revision}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Template</dt>
                <dd className="font-medium">{capitalize(resume.template_id)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Page Size</dt>
                <dd className="font-medium">{resume.page_size}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Saved Versions</dt>
                <dd className="font-medium">{resume.version_count}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Last Updated</dt>
                <dd className="font-medium">{formatDateTime(resume.updated_at)}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card className="border-primary/20 bg-primary/[0.02]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Info className="h-4 w-4 text-primary" aria-hidden="true" />
              Structured Editor Coming in Phase 3
            </CardTitle>
            <CardDescription>
              This resume record is initialized with the canonical v1 JSON schema and initial
              version snapshot.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>
              Split-screen editing for all 12 resume sections, drag-and-drop entry reordering,
              debounced autosave, and version history listing/restore will be implemented in{' '}
              <strong className="text-foreground">Phase 3</strong>.
            </p>
            <p>
              Template switching arrives in <strong className="text-foreground">Phase 4</strong>,
              followed by isolated XeLaTeX PDF generation in Phases 5–6.
            </p>
          </CardContent>
        </Card>
      </div>

      <RenameResumeDialog
        resume={editOpen ? resume : null}
        onOpenChange={setEditOpen}
      />
      <DeleteResumeDialog
        resume={deleteOpen ? resume : null}
        onOpenChange={setDeleteOpen}
        onDeleted={() => navigate('/dashboard', { replace: true })}
      />
    </div>
  );
}
