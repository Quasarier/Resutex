import { useState } from 'react';
import {
  Archive,
  Clock,
  FilePlus2,
  FileText,
  FolderOpen,
  Plus,
  Search,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { CreateResumeDialog } from '@/features/dashboard/CreateResumeDialog';
import { DeleteResumeDialog } from '@/features/dashboard/DeleteResumeDialog';
import { formatRelativeDate } from '@/features/dashboard/format';
import { RenameResumeDialog } from '@/features/dashboard/RenameResumeDialog';
import { ResumeCard } from '@/features/dashboard/ResumeCard';
import type { ResumeSortOption, ResumeStatus, ResumeSummary } from '@/features/resumes/api';
import { useDuplicateResume, useResumes } from '@/features/resumes/hooks';
import { useAuthStore } from '@/stores/authStore';

const STATUS_FILTERS: Array<{ label: string; value: ResumeStatus | 'all' }> = [
  { label: 'All', value: 'all' },
  { label: 'Active', value: 'active' },
  { label: 'Draft', value: 'draft' },
  { label: 'Archived', value: 'archived' },
];

export function DashboardPage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ResumeStatus | 'all'>('all');
  const [sort, setSort] = useState<ResumeSortOption>('updated_desc');

  const [createOpen, setCreateOpen] = useState(false);
  const [editingResume, setEditingResume] = useState<ResumeSummary | null>(null);
  const [deletingResume, setDeletingResume] = useState<ResumeSummary | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const resumesQuery = useResumes({ search, status: statusFilter, sort, limit: 12 });
  const duplicateMutation = useDuplicateResume();

  const stats = resumesQuery.data?.stats;
  const items = resumesQuery.data?.items ?? [];

  const firstName = user?.full_name.trim().split(/\s+/)[0] || 'there';

  const handleDuplicate = async (resume: ResumeSummary) => {
    setActionError(null);
    try {
      await duplicateMutation.mutateAsync(resume.id);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to duplicate resume.');
    }
  };

  return (
    <div className="space-y-8">
      {/* Welcome header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-medium tracking-tight text-foreground">
            Welcome back, {firstName}
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage your resumes, track lifecycle status, and pick up where you left off.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create Resume
        </Button>
      </div>

      {/* Live backend overview stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Resumes
            </CardTitle>
            <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">
              {resumesQuery.isPending ? '—' : (stats?.total_resumes ?? 0)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active</CardTitle>
            <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">
              {resumesQuery.isPending ? '—' : (stats?.active_count ?? 0)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Drafts</CardTitle>
            <FolderOpen className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">
              {resumesQuery.isPending ? '—' : (stats?.draft_count ?? 0)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Last Modified
            </CardTitle>
            {stats?.archived_count ? (
              <Archive className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            ) : (
              <Clock className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            )}
          </CardHeader>
          <CardContent>
            <p className="text-lg font-semibold leading-8">
              {resumesQuery.isPending ? '—' : formatRelativeDate(stats?.last_modified_at ?? null)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters & Recent resumes */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold tracking-tight">Recent Resumes</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-56">
              <Search
                className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                placeholder="Search resumes…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="pl-8"
                aria-label="Search resumes"
              />
            </div>
            <select
              aria-label="Sort resumes"
              value={sort}
              onChange={(event) => setSort(event.target.value as ResumeSortOption)}
              className="h-9 rounded-md border border-input bg-card px-2.5 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="updated_desc">Recently updated</option>
              <option value="updated_asc">Oldest updated</option>
              <option value="created_desc">Recently created</option>
              <option value="title_asc">Title (A–Z)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
          {STATUS_FILTERS.map((filter) => (
            <Button
              key={filter.value}
              size="sm"
              variant={statusFilter === filter.value ? 'default' : 'outline'}
              onClick={() => setStatusFilter(filter.value)}
            >
              {filter.label}
            </Button>
          ))}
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

        {resumesQuery.isPending && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading resumes">
            {[1, 2, 3].map((slot) => (
              <Card key={slot} className="p-6">
                <div className="space-y-3">
                  <div className="h-5 w-3/4 animate-pulse rounded bg-muted" />
                  <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
                </div>
              </Card>
            ))}
          </div>
        )}

        {resumesQuery.isError && (
          <Card className="p-6">
            <div className="flex flex-col items-start gap-3">
              <div className="flex items-center gap-2 text-sm font-medium text-destructive">
                <XCircle className="h-4 w-4" aria-hidden="true" />
                <span>Failed to load resumes: {resumesQuery.error.message}</span>
              </div>
              <Button variant="outline" size="sm" onClick={() => void resumesQuery.refetch()}>
                Retry
              </Button>
            </div>
          </Card>
        )}

        {!resumesQuery.isPending && !resumesQuery.isError && items.length === 0 && (
          <Card className="border-dashed py-14 text-center">
            <div className="mx-auto flex max-w-sm flex-col items-center gap-3 px-4">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <FilePlus2 className="h-6 w-6" aria-hidden="true" />
              </span>
              <h3 className="text-base font-semibold">
                {search || statusFilter !== 'all' ? 'No matching resumes' : 'No resumes yet'}
              </h3>
              <p className="text-sm text-muted-foreground">
                {search || statusFilter !== 'all'
                  ? 'Try clearing your search or changing the status filter.'
                  : 'Create your first structured resume to get started in your workspace.'}
              </p>
              {!search && statusFilter === 'all' && (
                <Button className="mt-2" onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Create Resume
                </Button>
              )}
            </div>
          </Card>
        )}

        {!resumesQuery.isPending && !resumesQuery.isError && items.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((resume) => (
              <ResumeCard
                key={resume.id}
                resume={resume}
                onRename={setEditingResume}
                onDuplicate={(item) => void handleDuplicate(item)}
                onDelete={setDeletingResume}
                duplicatingId={duplicateMutation.isPending ? duplicateMutation.variables : null}
              />
            ))}
          </div>
        )}
      </section>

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
