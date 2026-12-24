import { Plus } from 'lucide-react';
import { useFieldArray, useFormContext } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SortableEntryCard } from '@/features/editor/components/SortableEntryCard';
import { SortableListWrapper } from '@/features/editor/components/SortableListWrapper';
import type { EditorContentValues } from '@/features/editor/editorSchema';
import { createEmptyLanguage } from '@/features/editor/sectionMeta';

export function LanguagesSection() {
  const { register, control, watch } = useFormContext<EditorContentValues>();
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: 'languages',
    keyName: 'rhfKey',
  });
  const entries = watch('languages') ?? [];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button type="button" size="sm" onClick={() => append(createEmptyLanguage())}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add language
        </Button>
      </div>

      {fields.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          No languages added yet.
        </p>
      ) : (
        <SortableListWrapper ids={fields.map((f) => f.id)} onReorder={(a, b) => move(a, b)}>
          {fields.map((field, index) => {
            const entry = entries[index];
            return (
              <SortableEntryCard
                key={field.rhfKey}
                id={field.id}
                title={entry?.language?.trim() || `Language ${index + 1}`}
                subtitle={entry?.proficiency || undefined}
                index={index}
                total={fields.length}
                onMoveUp={() => move(index, index - 1)}
                onMoveDown={() => move(index, index + 1)}
                onRemove={() => remove(index)}
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor={`lang-name-${index}`}>Language</Label>
                    <Input
                      id={`lang-name-${index}`}
                      placeholder="English"
                      {...register(`languages.${index}.language`)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`lang-prof-${index}`}>Proficiency</Label>
                    <Input
                      id={`lang-prof-${index}`}
                      placeholder="Native / Fluent / C1"
                      {...register(`languages.${index}.proficiency`)}
                    />
                  </div>
                </div>
              </SortableEntryCard>
            );
          })}
        </SortableListWrapper>
      )}
    </div>
  );
}
