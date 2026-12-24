import { Plus } from 'lucide-react';
import { Controller, useFieldArray, useFormContext } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { SortableEntryCard } from '@/features/editor/components/SortableEntryCard';
import { SortableListWrapper } from '@/features/editor/components/SortableListWrapper';
import { StringListEditor } from '@/features/editor/components/StringListEditor';
import type { EditorContentValues } from '@/features/editor/editorSchema';
import { createEmptyProject } from '@/features/editor/sectionMeta';

export function ProjectsSection() {
  const {
    register,
    control,
    watch,
    formState: { errors },
  } = useFormContext<EditorContentValues>();
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: 'projects',
    keyName: 'rhfKey',
  });
  const entries = watch('projects') ?? [];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button type="button" size="sm" onClick={() => append(createEmptyProject())}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add project
        </Button>
      </div>

      {fields.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          No projects added yet. Showcase notable builds, open-source work, or research.
        </p>
      ) : (
        <SortableListWrapper ids={fields.map((f) => f.id)} onReorder={(a, b) => move(a, b)}>
          {fields.map((field, index) => {
            const entry = entries[index];
            const entryError = errors.projects?.[index];
            return (
              <SortableEntryCard
                key={field.rhfKey}
                id={field.id}
                title={entry?.name?.trim() || `Project ${index + 1}`}
                subtitle={entry?.role || undefined}
                index={index}
                total={fields.length}
                onMoveUp={() => move(index, index - 1)}
                onMoveDown={() => move(index, index + 1)}
                onRemove={() => remove(index)}
              >
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor={`proj-name-${index}`}>Project name</Label>
                      <Input
                        id={`proj-name-${index}`}
                        placeholder="DocForge"
                        {...register(`projects.${index}.name`)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`proj-role-${index}`}>Role</Label>
                      <Input
                        id={`proj-role-${index}`}
                        placeholder="Creator & Maintainer"
                        {...register(`projects.${index}.role`)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`proj-url-${index}`}>Live URL</Label>
                      <Input
                        id={`proj-url-${index}`}
                        type="url"
                        placeholder="https://example.com/project"
                        aria-invalid={Boolean(entryError?.url)}
                        {...register(`projects.${index}.url`)}
                      />
                      {entryError?.url?.message && (
                        <p className="text-xs text-destructive">{entryError.url.message}</p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`proj-repo-${index}`}>Repository URL</Label>
                      <Input
                        id={`proj-repo-${index}`}
                        type="url"
                        placeholder="https://github.com/user/repo"
                        aria-invalid={Boolean(entryError?.repositoryUrl)}
                        {...register(`projects.${index}.repositoryUrl`)}
                      />
                      {entryError?.repositoryUrl?.message && (
                        <p className="text-xs text-destructive">
                          {entryError.repositoryUrl.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`proj-start-${index}`}>Start date</Label>
                      <Input
                        id={`proj-start-${index}`}
                        placeholder="2024-01"
                        {...register(`projects.${index}.startDate`)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`proj-end-${index}`}>End date</Label>
                      <Input
                        id={`proj-end-${index}`}
                        placeholder="2024-08"
                        {...register(`projects.${index}.endDate`)}
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor={`proj-description-${index}`}>Description</Label>
                      <Textarea
                        id={`proj-description-${index}`}
                        rows={3}
                        placeholder="Problem solved and architectural overview."
                        {...register(`projects.${index}.description`)}
                      />
                    </div>
                  </div>

                  <Controller
                    control={control}
                    name={`projects.${index}.technologies`}
                    render={({ field: listField }) => (
                      <StringListEditor
                        label="Technologies"
                        idPrefix={`proj-tech-${index}`}
                        items={listField.value ?? []}
                        onChange={listField.onChange}
                        placeholder="TypeScript, FastAPI, PostgreSQL..."
                        addLabel="Add technology"
                      />
                    )}
                  />

                  <Controller
                    control={control}
                    name={`projects.${index}.highlights`}
                    render={({ field: listField }) => (
                      <StringListEditor
                        label="Highlights"
                        idPrefix={`proj-highlight-${index}`}
                        items={listField.value ?? []}
                        onChange={listField.onChange}
                        placeholder="Notable outcome or technical milestone..."
                        addLabel="Add highlight"
                      />
                    )}
                  />
                </div>
              </SortableEntryCard>
            );
          })}
        </SortableListWrapper>
      )}
    </div>
  );
}
