import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, XCircle } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { ResumeStatus, ResumeSummary } from '@/features/resumes/api';
import { useUpdateResume } from '@/features/resumes/hooks';

const editSchema = z.object({
  title: z.string().trim().min(1, 'Resume title cannot be empty.').max(160),
  status: z.enum(['draft', 'active', 'archived']),
});

type EditValues = z.infer<typeof editSchema>;

interface RenameResumeDialogProps {
  resume: ResumeSummary | null;
  onOpenChange: (open: boolean) => void;
}

export function RenameResumeDialog({ resume, onOpenChange }: RenameResumeDialogProps) {
  const updateMutation = useUpdateResume();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EditValues>({
    resolver: zodResolver(editSchema),
    defaultValues: { title: '', status: 'draft' },
  });

  useEffect(() => {
    if (resume) {
      reset({ title: resume.title, status: resume.status });
      setServerError(null);
    }
  }, [resume, reset]);

  const onSubmit = async (values: EditValues) => {
    if (!resume) return;
    setServerError(null);
    try {
      await updateMutation.mutateAsync({
        resumeId: resume.id,
        title: values.title,
        status: values.status as ResumeStatus,
      });
      onOpenChange(false);
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Unable to update resume.');
    }
  };

  return (
    <Dialog open={Boolean(resume)} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit resume details</DialogTitle>
          <DialogDescription>Update the title or lifecycle status of this resume.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="edit-resume-title">Title</Label>
            <Input id="edit-resume-title" {...register('title')} />
            {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-resume-status">Status</Label>
            <select
              id="edit-resume-status"
              className="flex h-9 w-full rounded-md border border-input bg-card px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              {...register('status')}
            >
              <option value="draft">Draft</option>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              Save changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
