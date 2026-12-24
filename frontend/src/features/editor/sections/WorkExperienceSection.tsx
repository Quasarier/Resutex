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
import { createEmptyWorkExperience } from '@/features/editor/sectionMeta';

export function WorkExperienceSection() {
  const { register, control, watch } = useFormContext<EditorContentValues>();
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: 'workExperience',
    keyName: 'rhfKey',
  });
  const entries = watch('workExperience') ?? [];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button type="button" size="sm" onClick={() => append(createEmptyWorkExperience())}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add experience
        </Button>
      </div>

      {fields.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          No work experience entries yet. Add your roles and measurable accomplishments.
        </p>
      ) : (
        <SortableListWrapper ids={fields.map((f) => f.id)} onReorder={(a, b) => move(a, b)}>
          {fields.map((field, index) => {
            const entry = entries[index];
            const heading =
              entry?.position?.trim() || entry?.company?.trim() || `Experience ${index + 1}`;

            return (
              <SortableEntryCard
                key={field.rhfKey}
                id={field.id}
                title={heading}
                subtitle={entry?.company || undefined}
                index={index}
                total={fields.length}
                onMoveUp={() => move(index, index - 1)}
                onMoveDown={() => move(index, index + 1)}
                onRemove={() => remove(index)}
              >
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor={`work-company-${index}`}>Company</Label>
                      <Input
                        id={`work-company-${index}`}
                        placeholder="Acme Corp"
                        {...register(`workExperience.${index}.company`)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`work-position-${index}`}>Position / Title</Label>
                      <Input
                        id={`work-position-${index}`}
                        placeholder="Senior Engineer"
                        {...register(`workExperience.${index}.position`)}
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor={`work-location-${index}`}>Location</Label>
                      <Input
                        id={`work-location-${index}`}
                        placeholder="Remote / New York, NY"
                        {...register(`workExperience.${index}.location`)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`work-start-${index}`}>Start date</Label>
                      <Input
                        id={`work-start-${index}`}
                        placeholder="2022-01"
                        {...register(`workExperience.${index}.startDate`)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`work-end-${index}`}>End date</Label>
                      <Input
                        id={`work-end-${index}`}
                        placeholder="2025-02"
                        disabled={Boolean(entry?.current)}
                        {...register(`workExperience.${index}.endDate`)}
                      />
                    </div>
                    <label className="flex items-center gap-2 text-sm text-foreground sm:col-span-2">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-input"
                        {...register(`workExperience.${index}.current`)}
                      />
                      I currently work here
                    </label>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor={`work-summary-${index}`}>Role summary</Label>
                      <Textarea
                        id={`work-summary-${index}`}
                        rows={3}
                        placeholder="Brief overview of team scope and responsibilities."
                        {...register(`workExperience.${index}.summary`)}
                      />
                    </div>
                  </div>

                  <Controller
                    control={control}
                    name={`workExperience.${index}.highlights`}
                    render={({ field: listField }) => (
                      <StringListEditor
                        label="Highlights"
                        idPrefix={`work-highlight-${index}`}
                        items={listField.value ?? []}
                        onChange={listField.onChange}
                        placeholder="Delivered measurable impact..."
                        addLabel="Add bullet"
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
