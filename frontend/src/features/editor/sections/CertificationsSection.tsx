import { Plus } from 'lucide-react';
import { useFieldArray, useFormContext } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SortableEntryCard } from '@/features/editor/components/SortableEntryCard';
import { SortableListWrapper } from '@/features/editor/components/SortableListWrapper';
import type { EditorContentValues } from '@/features/editor/editorSchema';
import { createEmptyCertification } from '@/features/editor/sectionMeta';

export function CertificationsSection() {
  const {
    register,
    control,
    watch,
    formState: { errors },
  } = useFormContext<EditorContentValues>();
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: 'certifications',
    keyName: 'rhfKey',
  });
  const entries = watch('certifications') ?? [];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button type="button" size="sm" onClick={() => append(createEmptyCertification())}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add certification
        </Button>
      </div>

      {fields.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          No certifications added yet.
        </p>
      ) : (
        <SortableListWrapper ids={fields.map((f) => f.id)} onReorder={(a, b) => move(a, b)}>
          {fields.map((field, index) => {
            const entry = entries[index];
            const entryError = errors.certifications?.[index];
            return (
              <SortableEntryCard
                key={field.rhfKey}
                id={field.id}
                title={entry?.name?.trim() || `Certification ${index + 1}`}
                subtitle={entry?.issuer || undefined}
                index={index}
                total={fields.length}
                onMoveUp={() => move(index, index - 1)}
                onMoveDown={() => move(index, index + 1)}
                onRemove={() => remove(index)}
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor={`cert-name-${index}`}>Certification name</Label>
                    <Input
                      id={`cert-name-${index}`}
                      placeholder="AWS Solutions Architect — Associate"
                      {...register(`certifications.${index}.name`)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`cert-issuer-${index}`}>Issuer</Label>
                    <Input
                      id={`cert-issuer-${index}`}
                      placeholder="Amazon Web Services"
                      {...register(`certifications.${index}.issuer`)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`cert-cred-${index}`}>Credential ID</Label>
                    <Input
                      id={`cert-cred-${index}`}
                      placeholder="AWS-SAA-12345"
                      {...register(`certifications.${index}.credentialId`)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`cert-issue-${index}`}>Issue date</Label>
                    <Input
                      id={`cert-issue-${index}`}
                      placeholder="2024-05"
                      {...register(`certifications.${index}.issueDate`)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`cert-exp-${index}`}>Expiration date</Label>
                    <Input
                      id={`cert-exp-${index}`}
                      placeholder="2027-05"
                      {...register(`certifications.${index}.expirationDate`)}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor={`cert-url-${index}`}>Credential URL</Label>
                    <Input
                      id={`cert-url-${index}`}
                      type="url"
                      placeholder="https://example.com/credential"
                      aria-invalid={Boolean(entryError?.url)}
                      {...register(`certifications.${index}.url`)}
                    />
                    {entryError?.url?.message && (
                      <p className="text-xs text-destructive">{entryError.url.message}</p>
                    )}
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
