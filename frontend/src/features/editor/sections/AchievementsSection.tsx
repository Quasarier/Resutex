import { Plus } from 'lucide-react';
import { useFieldArray, useFormContext } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { SortableEntryCard } from '@/features/editor/components/SortableEntryCard';
import { SortableListWrapper } from '@/features/editor/components/SortableListWrapper';
import type { EditorContentValues } from '@/features/editor/editorSchema';
import { createEmptyAchievement } from '@/features/editor/sectionMeta';

export function AchievementsSection() {
  const { register, control, watch } = useFormContext<EditorContentValues>();
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: 'achievements',
    keyName: 'rhfKey',
  });
  const entries = watch('achievements') ?? [];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button type="button" size="sm" onClick={() => append(createEmptyAchievement())}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add achievement
        </Button>
      </div>

      {fields.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          No achievements added yet. Highlight awards, honors, or competitions.
        </p>
      ) : (
        <SortableListWrapper ids={fields.map((f) => f.id)} onReorder={(a, b) => move(a, b)}>
          {fields.map((field, index) => {
            const entry = entries[index];
            return (
              <SortableEntryCard
                key={field.rhfKey}
                id={field.id}
                title={entry?.title?.trim() || `Achievement ${index + 1}`}
                subtitle={entry?.issuer || undefined}
                index={index}
                total={fields.length}
                onMoveUp={() => move(index, index - 1)}
                onMoveDown={() => move(index, index + 1)}
                onRemove={() => remove(index)}
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor={`ach-title-${index}`}>Title</Label>
                    <Input
                      id={`ach-title-${index}`}
                      placeholder="Engineering Excellence Award"
                      {...register(`achievements.${index}.title`)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`ach-issuer-${index}`}>Issuer / Organization</Label>
                    <Input
                      id={`ach-issuer-${index}`}
                      placeholder="Alpine Systems AG"
                      {...register(`achievements.${index}.issuer`)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`ach-date-${index}`}>Date</Label>
                    <Input
                      id={`ach-date-${index}`}
                      placeholder="2024-12"
                      {...register(`achievements.${index}.date`)}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor={`ach-desc-${index}`}>Description</Label>
                    <Textarea
                      id={`ach-desc-${index}`}
                      rows={3}
                      placeholder="Context and reason for recognition."
                      {...register(`achievements.${index}.description`)}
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
