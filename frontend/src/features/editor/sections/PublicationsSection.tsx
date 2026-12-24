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
import { createEmptyPublication } from '@/features/editor/sectionMeta';

export function PublicationsSection() {
  const {
    register,
    control,
    watch,
    formState: { errors },
  } = useFormContext<EditorContentValues>();
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: 'publications',
    keyName: 'rhfKey',
  });
  const entries = watch('publications') ?? [];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button type="button" size="sm" onClick={() => append(createEmptyPublication())}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add publication
        </Button>
      </div>

      {fields.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          No publications added yet.
        </p>
      ) : (
        <SortableListWrapper ids={fields.map((f) => f.id)} onReorder={(a, b) => move(a, b)}>
          {fields.map((field, index) => {
            const entry = entries[index];
            const entryError = errors.publications?.[index];
            return (
              <SortableEntryCard
                key={field.rhfKey}
                id={field.id}
                title={entry?.title?.trim() || `Publication ${index + 1}`}
                subtitle={entry?.publisher || undefined}
                index={index}
                total={fields.length}
                onMoveUp={() => move(index, index - 1)}
                onMoveDown={() => move(index, index + 1)}
                onRemove={() => remove(index)}
              >
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor={`pub-title-${index}`}>Title</Label>
                      <Input
                        id={`pub-title-${index}`}
                        placeholder="Safe Typesetting Pipelines for Structured Documents"
                        {...register(`publications.${index}.title`)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`pub-publisher-${index}`}>Publisher / Venue</Label>
                      <Input
                        id={`pub-publisher-${index}`}
                        placeholder="Journal of Software Engineering"
                        {...register(`publications.${index}.publisher`)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`pub-date-${index}`}>Release date</Label>
                      <Input
                        id={`pub-date-${index}`}
                        placeholder="2024-03"
                        {...register(`publications.${index}.releaseDate`)}
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor={`pub-url-${index}`}>URL / DOI link</Label>
                      <Input
                        id={`pub-url-${index}`}
                        type="url"
                        placeholder="https://example.com/paper"
                        aria-invalid={Boolean(entryError?.url)}
                        {...register(`publications.${index}.url`)}
                      />
                      {entryError?.url?.message && (
                        <p className="text-xs text-destructive">{entryError.url.message}</p>
                      )}
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor={`pub-summary-${index}`}>Summary</Label>
                      <Textarea
                        id={`pub-summary-${index}`}
                        rows={3}
                        placeholder="Brief abstract or contribution note."
                        {...register(`publications.${index}.summary`)}
                      />
                    </div>
                  </div>
                  <Controller
                    control={control}
                    name={`publications.${index}.authors`}
                    render={({ field: listField }) => (
                      <StringListEditor
                        label="Authors"
                        idPrefix={`pub-author-${index}`}
                        items={listField.value ?? []}
                        onChange={listField.onChange}
                        placeholder="Author name"
                        addLabel="Add author"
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
