import { useState } from 'react';
import { Copy, MoreHorizontal, Pencil, Plus, Search, Trash2, XCircle } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { CreateResumeDialog } from '@/features/dashboard/CreateResumeDialog';
import { DeleteResumeDialog } from '@/features/dashboard/DeleteResumeDialog';
import {
  capitalize,
  formatRelativeDate,
  getStatusBadgeVariant,
} from '@/features/dashboard/format';
import { RenameResumeDialog } from '@/features/dashboard/RenameResumeDialog';
import type { ResumeStatus, ResumeSummary } from '@/features/resumes/api';
import { useDuplicateResume, useResumes } from '@/features/resumes/hooks';

export function ResumesPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ResumeStatus | 'all'>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [editingResume, setEditingResume] = useState<ResumeSummary | null>(null);
  const [deletingResume, setDeletingResume] = useState<ResumeSummary | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const resumesQuery = useResumes({ search, status: statusFilter, sort: 'updated_desc', limit: 100 });
  const duplicateMutation = useDuplicateResume();
  const items = resumesQuery.data?.items ?? [];

  const handleDuplicate = async (resume: ResumeSummary) => {
    setActionError(null);
    try {
      await duplicateMutation.mutateAsync(resume.id);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to duplicate resume.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-medium tracking-tight">All Resumes</h1>
          <p className="text-sm text-muted-foreground">
            Create, organize, duplicate, and manage every resume in your account.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          New Resume
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            placeholder="Filter by title…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="pl-8"
          />
        </div>
        <select
          aria-label="Filter status"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as ResumeStatus | 'all')}
          className="h-9 rounded-md border border-input bg-card px-3 text-sm shadow-sm"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted/40 text-xs font-medium uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Template</th>
                <th className="px-4 py-3">Revision</th>
                <th className="px-4 py-3">Last Modified</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {resumesQuery.isPending && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                    Loading resumes…
                  </td>
                </tr>
              )}
              {resumesQuery.isError && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-destructive">
                    {resumesQuery.error.message}
                  </td>
                </tr>
              )}
              {!resumesQuery.isPending && !resumesQuery.isError && items.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                    No resumes found. Create one to get started.
                  </td>
                </tr>
              )}
              {items.map((resume) => (
                <tr key={resume.id} className="hover:bg-muted/20">
                  <td className="px-4 py-3 font-medium">
                    <Link to={`/resumes/${resume.id}`} className="hover:text-primary hover:underline">
                      {resume.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={getStatusBadgeVariant(resume.status)}>
                      {capitalize(resume.status)}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {capitalize(resume.template_id)} ({resume.page_size})
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">v{resume.revision}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {formatRelativeDate(resume.updated_at)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0"
                          aria-label={`Actions for ${resume.title}`}
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => setEditingResume(resume)}>
                          <Pencil className="h-4 w-4" />
                          Rename / Status
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => void handleDuplicate(resume)}>
                          <Copy className="h-4 w-4" />
                          Duplicate
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onSelect={() => setDeletingResume(resume)}
                          className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <CreateResumeDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={(resume) => navigate(`/resumes/${resume.id}`)}
      />
      <RenameResumeDialog
        resume={editingResume}
        onOpenChange={(open) => {
          if (!open) setEditingResume(null);
        }}
      />
      <DeleteResumeDialog
        resume={deletingResume}
        onOpenChange={(open) => {
          if (!open) setDeletingResume(null);
        }}
      />
    </div>
  );
}
