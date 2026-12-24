import { Plus } from 'lucide-react';
import { Controller, useFieldArray, useFormContext } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SortableEntryCard } from '@/features/editor/components/SortableEntryCard';
import { SortableListWrapper } from '@/features/editor/components/SortableListWrapper';
import { StringListEditor } from '@/features/editor/components/StringListEditor';
import type { EditorContentValues } from '@/features/editor/editorSchema';
import { createEmptyEducation } from '@/features/editor/sectionMeta';

export function EducationSection() {
  const { register, control, watch } = useFormContext<EditorContentValues>();
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: 'education',
    keyName: 'rhfKey',
  });
  const entries = watch('education') ?? [];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button type="button" size="sm" onClick={() => append(createEmptyEducation())}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add education
        </Button>
      </div>

      {fields.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          No education entries yet. Add your degree, university, or relevant coursework.
        </p>
      ) : (
        <SortableListWrapper ids={fields.map((f) => f.id)} onReorder={(a, b) => move(a, b)}>
          {fields.map((field, index) => {
            const entry = entries[index];
            const heading =
              entry?.institution?.trim() || entry?.degree?.trim() || `Education ${index + 1}`;
            const sub = [entry?.degree, entry?.fieldOfStudy].filter(Boolean).join(' · ');

            return (
              <SortableEntryCard
                key={field.rhfKey}
                id={field.id}
                title={heading}
                subtitle={sub || undefined}
                index={index}
                total={fields.length}
                onMoveUp={() => move(index, index - 1)}
                onMoveDown={() => move(index, index + 1)}
                onRemove={() => remove(index)}
              >
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor={`edu-institution-${index}`}>Institution</Label>
                      <Input
                        id={`edu-institution-${index}`}
                        placeholder="State University"
                        {...register(`education.${index}.institution`)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`edu-degree-${index}`}>Degree</Label>
                      <Input
                        id={`edu-degree-${index}`}
                        placeholder="B.Sc."
                        {...register(`education.${index}.degree`)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`edu-field-${index}`}>Field of study</Label>
                      <Input
                        id={`edu-field-${index}`}
                        placeholder="Computer Science"
                        {...register(`education.${index}.fieldOfStudy`)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`edu-location-${index}`}>Location</Label>
                      <Input
                        id={`edu-location-${index}`}
                        placeholder="Boston, MA"
                        {...register(`education.${index}.location`)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`edu-gpa-${index}`}>GPA / Grade</Label>
                      <Input
                        id={`edu-gpa-${index}`}
                        placeholder="3.9/4.0"
                        {...register(`education.${index}.gpa`)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`edu-start-${index}`}>Start date</Label>
                      <Input
                        id={`edu-start-${index}`}
                        placeholder="2020-09"
                        {...register(`education.${index}.startDate`)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`edu-end-${index}`}>End date</Label>
                      <Input
                        id={`edu-end-${index}`}
                        placeholder="2024-05"
                        disabled={Boolean(entry?.current)}
                        {...register(`education.${index}.endDate`)}
                      />
                    </div>
                    <label className="flex items-center gap-2 text-sm text-foreground sm:col-span-2">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-input"
                        {...register(`education.${index}.current`)}
                      />
                      Currently studying here
                    </label>
                  </div>

                  <Controller
                    control={control}
                    name={`education.${index}.highlights`}
                    render={({ field: listField }) => (
                      <StringListEditor
                        label="Highlights"
                        idPrefix={`edu-highlight-${index}`}
                        items={listField.value ?? []}
                        onChange={listField.onChange}
                        placeholder="Honors, thesis, or relevant coursework"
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
