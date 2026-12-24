import { useState } from 'react';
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
import { useCreateResume } from '@/features/resumes/hooks';
import type { ResumeDetail } from '@/features/resumes/api';
import type { TemplateId } from '@/schemas/resume';

const createSchema = z.object({
  title: z.string().trim().min(1, 'Enter a resume title.').max(160),
});

type CreateValues = z.infer<typeof createSchema>;

interface CreateResumeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTemplateId?: TemplateId;
  onCreated?: (resume: ResumeDetail) => void;
}

export function CreateResumeDialog({
  open,
  onOpenChange,
  defaultTemplateId = 'classic',
  onCreated,
}: CreateResumeDialogProps) {
  const createMutation = useCreateResume();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateValues>({
    resolver: zodResolver(createSchema),
    defaultValues: { title: '' },
  });

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      reset();
      setServerError(null);
    }
    onOpenChange(nextOpen);
  };

  const onSubmit = async (values: CreateValues) => {
    setServerError(null);
    try {
      const created = await createMutation.mutateAsync({
        title: values.title,
        status: 'draft',
        template_id: defaultTemplateId,
      });
      reset();
      onOpenChange(false);
      onCreated?.(created);
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Unable to create resume.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create new resume</DialogTitle>
          <DialogDescription>
            Give your resume a clear name. It starts with the canonical v1 structured schema.
          </DialogDescription>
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
            <Label htmlFor="create-resume-title">Resume title</Label>
            <Input
              id="create-resume-title"
              placeholder="e.g., Senior Backend Engineer"
              autoFocus
              {...register('title')}
            />
            {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              Create resume
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
