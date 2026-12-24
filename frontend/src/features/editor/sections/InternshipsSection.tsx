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
import { createEmptyInternship } from '@/features/editor/sectionMeta';

export function InternshipsSection() {
  const { register, control, watch } = useFormContext<EditorContentValues>();
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: 'internships',
    keyName: 'rhfKey',
  });
  const entries = watch('internships') ?? [];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button type="button" size="sm" onClick={() => append(createEmptyInternship())}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add internship
        </Button>
      </div>

      {fields.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          No internships added yet.
        </p>
      ) : (
        <SortableListWrapper ids={fields.map((f) => f.id)} onReorder={(a, b) => move(a, b)}>
          {fields.map((field, index) => {
            const entry = entries[index];
            const heading =
              entry?.role?.trim() || entry?.company?.trim() || `Internship ${index + 1}`;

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
                      <Label htmlFor={`intern-company-${index}`}>Company</Label>
                      <Input
                        id={`intern-company-${index}`}
                        placeholder="Helvetia Labs"
                        {...register(`internships.${index}.company`)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`intern-role-${index}`}>Role</Label>
                      <Input
                        id={`intern-role-${index}`}
                        placeholder="Software Engineering Intern"
                        {...register(`internships.${index}.role`)}
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor={`intern-location-${index}`}>Location</Label>
                      <Input
                        id={`intern-location-${index}`}
                        placeholder="Seattle, WA"
                        {...register(`internships.${index}.location`)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`intern-start-${index}`}>Start date</Label>
                      <Input
                        id={`intern-start-${index}`}
                        placeholder="2023-06"
                        {...register(`internships.${index}.startDate`)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`intern-end-${index}`}>End date</Label>
                      <Input
                        id={`intern-end-${index}`}
                        placeholder="2023-09"
                        disabled={Boolean(entry?.current)}
                        {...register(`internships.${index}.endDate`)}
                      />
                    </div>
                    <label className="flex items-center gap-2 text-sm text-foreground sm:col-span-2">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-input"
                        {...register(`internships.${index}.current`)}
                      />
                      Current internship
                    </label>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor={`intern-summary-${index}`}>Summary</Label>
                      <Textarea
                        id={`intern-summary-${index}`}
                        rows={3}
                        placeholder="Key projects and team collaboration."
                        {...register(`internships.${index}.summary`)}
                      />
                    </div>
                  </div>

                  <Controller
                    control={control}
                    name={`internships.${index}.highlights`}
                    render={({ field: listField }) => (
                      <StringListEditor
                        label="Highlights"
                        idPrefix={`intern-highlight-${index}`}
                        items={listField.value ?? []}
                        onChange={listField.onChange}
                        placeholder="Achievement or deliverable..."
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
