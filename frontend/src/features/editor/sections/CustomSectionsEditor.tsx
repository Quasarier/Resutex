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
import {
  createEmptyCustomSection,
  createEmptyCustomSectionItem,
} from '@/features/editor/sectionMeta';

function CustomSectionItemsEditor({ sectionIndex }: { sectionIndex: number }) {
  const {
    register,
    control,
    watch,
    formState: { errors },
  } = useFormContext<EditorContentValues>();
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: `customSections.${sectionIndex}.items`,
    keyName: 'rhfKey',
  });
  const items = watch(`customSections.${sectionIndex}.items`) ?? [];

  return (
    <div className="space-y-3 border-t pt-4">
      <div className="flex items-center justify-between">
        <Label>Items</Label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => append(createEmptyCustomSectionItem())}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add item
        </Button>
      </div>

      {fields.length === 0 ? (
        <p className="rounded-md border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">
          No items in this custom section yet.
        </p>
      ) : (
        <SortableListWrapper ids={fields.map((f) => f.id)} onReorder={(a, b) => move(a, b)}>
          {fields.map((field, itemIndex) => {
            const item = items[itemIndex];
            const itemError = errors.customSections?.[sectionIndex]?.items?.[itemIndex];
            return (
              <SortableEntryCard
                key={field.rhfKey}
                id={field.id}
                title={item?.title?.trim() || `Item ${itemIndex + 1}`}
                subtitle={item?.subtitle || undefined}
                index={itemIndex}
                total={fields.length}
                onMoveUp={() => move(itemIndex, itemIndex - 1)}
                onMoveDown={() => move(itemIndex, itemIndex + 1)}
                onRemove={() => remove(itemIndex)}
              >
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor={`csec-${sectionIndex}-item-${itemIndex}-title`}>Title</Label>
                      <Input
                        id={`csec-${sectionIndex}-item-${itemIndex}-title`}
                        placeholder="Mentor"
                        {...register(`customSections.${sectionIndex}.items.${itemIndex}.title`)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`csec-${sectionIndex}-item-${itemIndex}-subtitle`}>
                        Subtitle
                      </Label>
                      <Input
                        id={`csec-${sectionIndex}-item-${itemIndex}-subtitle`}
                        placeholder="Organization"
                        {...register(`customSections.${sectionIndex}.items.${itemIndex}.subtitle`)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`csec-${sectionIndex}-item-${itemIndex}-date`}>
                        Date range
                      </Label>
                      <Input
                        id={`csec-${sectionIndex}-item-${itemIndex}-date`}
                        placeholder="2023 — Present"
                        {...register(
                          `customSections.${sectionIndex}.items.${itemIndex}.dateRange`,
                        )}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`csec-${sectionIndex}-item-${itemIndex}-loc`}>Location</Label>
                      <Input
                        id={`csec-${sectionIndex}-item-${itemIndex}-loc`}
                        placeholder="Remote"
                        {...register(`customSections.${sectionIndex}.items.${itemIndex}.location`)}
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor={`csec-${sectionIndex}-item-${itemIndex}-url`}>URL</Label>
                      <Input
                        id={`csec-${sectionIndex}-item-${itemIndex}-url`}
                        type="url"
                        placeholder="https://example.com"
                        aria-invalid={Boolean(itemError?.url)}
                        {...register(`customSections.${sectionIndex}.items.${itemIndex}.url`)}
                      />
                      {itemError?.url?.message && (
                        <p className="text-xs text-destructive">{itemError.url.message}</p>
                      )}
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor={`csec-${sectionIndex}-item-${itemIndex}-desc`}>
                        Description
                      </Label>
                      <Textarea
                        id={`csec-${sectionIndex}-item-${itemIndex}-desc`}
                        rows={2}
                        {...register(
                          `customSections.${sectionIndex}.items.${itemIndex}.description`,
                        )}
                      />
                    </div>
                  </div>
                  <Controller
                    control={control}
                    name={`customSections.${sectionIndex}.items.${itemIndex}.highlights`}
                    render={({ field: listField }) => (
                      <StringListEditor
                        label="Highlights"
                        idPrefix={`csec-${sectionIndex}-item-${itemIndex}-hl`}
                        items={listField.value ?? []}
                        onChange={listField.onChange}
                        placeholder="Add detail..."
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

export function CustomSectionsEditor() {
  const { register, control, watch } = useFormContext<EditorContentValues>();
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: 'customSections',
    keyName: 'rhfKey',
  });
  const sections = watch('customSections') ?? [];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button type="button" size="sm" onClick={() => append(createEmptyCustomSection())}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add custom section
        </Button>
      </div>

      {fields.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          No custom sections yet. Create one for volunteering, speaking, or open-source roles.
        </p>
      ) : (
        <SortableListWrapper ids={fields.map((f) => f.id)} onReorder={(a, b) => move(a, b)}>
          {fields.map((field, index) => {
            const section = sections[index];
            return (
              <SortableEntryCard
                key={field.rhfKey}
                id={field.id}
                title={section?.title?.trim() || `Custom section ${index + 1}`}
                subtitle={`${section?.items?.length ?? 0} item(s)`}
                index={index}
                total={fields.length}
                onMoveUp={() => move(index, index - 1)}
                onMoveDown={() => move(index, index + 1)}
                onRemove={() => remove(index)}
              >
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor={`csec-title-${index}`}>Section title</Label>
                    <Input
                      id={`csec-title-${index}`}
                      placeholder="Volunteering"
                      {...register(`customSections.${index}.title`)}
                    />
                  </div>
                  <CustomSectionItemsEditor sectionIndex={index} />
                </div>
              </SortableEntryCard>
            );
          })}
        </SortableListWrapper>
      )}
    </div>
  );
}
