import { Plus } from 'lucide-react';
import { Controller, useFieldArray, useFormContext } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SortableEntryCard } from '@/features/editor/components/SortableEntryCard';
import { SortableListWrapper } from '@/features/editor/components/SortableListWrapper';
import { StringListEditor } from '@/features/editor/components/StringListEditor';
import type { EditorContentValues } from '@/features/editor/editorSchema';
import { createEmptySkillGroup } from '@/features/editor/sectionMeta';

export function SkillsSection() {
  const { register, control, watch } = useFormContext<EditorContentValues>();
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: 'skills',
    keyName: 'rhfKey',
  });
  const entries = watch('skills') ?? [];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button type="button" size="sm" onClick={() => append(createEmptySkillGroup())}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add skill group
        </Button>
      </div>

      {fields.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          No skill groups yet. Group skills by category (e.g., Languages, Frameworks, Cloud).
        </p>
      ) : (
        <SortableListWrapper ids={fields.map((f) => f.id)} onReorder={(a, b) => move(a, b)}>
          {fields.map((field, index) => {
            const entry = entries[index];
            return (
              <SortableEntryCard
                key={field.rhfKey}
                id={field.id}
                title={entry?.category?.trim() || `Skill group ${index + 1}`}
                subtitle={`${entry?.items?.length ?? 0} skill(s)`}
                index={index}
                total={fields.length}
                onMoveUp={() => move(index, index - 1)}
                onMoveDown={() => move(index, index + 1)}
                onRemove={() => remove(index)}
              >
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor={`skill-category-${index}`}>Category</Label>
                    <Input
                      id={`skill-category-${index}`}
                      placeholder="Languages"
                      {...register(`skills.${index}.category`)}
                    />
                  </div>
                  <Controller
                    control={control}
                    name={`skills.${index}.items`}
                    render={({ field: listField }) => (
                      <StringListEditor
                        label="Skills"
                        idPrefix={`skill-item-${index}`}
                        items={listField.value ?? []}
                        onChange={listField.onChange}
                        placeholder="Python, TypeScript, SQL..."
                        addLabel="Add skill"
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
