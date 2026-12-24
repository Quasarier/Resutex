import { Plus } from 'lucide-react';
import { useFieldArray, useFormContext } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SortableEntryCard } from '@/features/editor/components/SortableEntryCard';
import { SortableListWrapper } from '@/features/editor/components/SortableListWrapper';
import { createEmptyCustomLink } from '@/features/editor/sectionMeta';
import type { EditorContentValues } from '@/features/editor/editorSchema';

export function PersonalInfoSection() {
  const {
    register,
    control,
    watch,
    formState: { errors },
  } = useFormContext<EditorContentValues>();

  const { fields, append, remove, move } = useFieldArray({
    control,
    name: 'personalInfo.customLinks',
    keyName: 'rhfKey',
  });

  const watchedLinks = watch('personalInfo.customLinks') ?? [];
  const personalErrors = errors.personalInfo;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="pi-fullName">Full name</Label>
          <Input id="pi-fullName" placeholder="Jordan Patel" {...register('personalInfo.fullName')} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="pi-headline">Headline / Target role</Label>
          <Input
            id="pi-headline"
            placeholder="Senior Software Engineer"
            {...register('personalInfo.headline')}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="pi-email">Email</Label>
          <Input
            id="pi-email"
            type="email"
            placeholder="jordan@example.com"
            aria-invalid={Boolean(personalErrors?.email)}
            {...register('personalInfo.email')}
          />
          {personalErrors?.email?.message && (
            <p className="text-xs text-destructive">{personalErrors.email.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="pi-phone">Phone</Label>
          <Input id="pi-phone" placeholder="+1 (555) 010-9988" {...register('personalInfo.phone')} />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="pi-location">Location</Label>
          <Input
            id="pi-location"
            placeholder="San Francisco, CA"
            {...register('personalInfo.location')}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="pi-website">Website / Portfolio</Label>
          <Input
            id="pi-website"
            type="url"
            placeholder="https://example.com"
            aria-invalid={Boolean(personalErrors?.website)}
            {...register('personalInfo.website')}
          />
          {personalErrors?.website?.message && (
            <p className="text-xs text-destructive">{personalErrors.website.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="pi-linkedin">LinkedIn</Label>
          <Input
            id="pi-linkedin"
            type="url"
            placeholder="https://linkedin.com/in/username"
            aria-invalid={Boolean(personalErrors?.linkedin)}
            {...register('personalInfo.linkedin')}
          />
          {personalErrors?.linkedin?.message && (
            <p className="text-xs text-destructive">{personalErrors.linkedin.message}</p>
          )}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="pi-github">GitHub</Label>
          <Input
            id="pi-github"
            type="url"
            placeholder="https://github.com/username"
            aria-invalid={Boolean(personalErrors?.github)}
            {...register('personalInfo.github')}
          />
          {personalErrors?.github?.message && (
            <p className="text-xs text-destructive">{personalErrors.github.message}</p>
          )}
        </div>
      </div>

      <div className="space-y-3 border-t pt-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-medium text-foreground">Custom Links</h3>
            <p className="text-xs text-muted-foreground">
              Add Scholar profiles, publications pages, or additional links.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => append(createEmptyCustomLink())}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add link
          </Button>
        </div>

        {fields.length === 0 ? (
          <p className="rounded-md border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">
            No custom links added yet.
          </p>
        ) : (
          <SortableListWrapper
            ids={fields.map((field) => field.id)}
            onReorder={(from, to) => move(from, to)}
          >
            {fields.map((field, index) => {
              const linkValue = watchedLinks[index];
              const linkError = personalErrors?.customLinks?.[index];
              return (
                <SortableEntryCard
                  key={field.rhfKey}
                  id={field.id}
                  title={linkValue?.label?.trim() || `Link ${index + 1}`}
                  subtitle={linkValue?.url || undefined}
                  index={index}
                  total={fields.length}
                  onMoveUp={() => move(index, index - 1)}
                  onMoveDown={() => move(index, index + 1)}
                  onRemove={() => remove(index)}
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor={`custom-link-label-${index}`}>Label</Label>
                      <Input
                        id={`custom-link-label-${index}`}
                        placeholder="Google Scholar"
                        {...register(`personalInfo.customLinks.${index}.label`)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`custom-link-url-${index}`}>URL</Label>
                      <Input
                        id={`custom-link-url-${index}`}
                        type="url"
                        placeholder="https://scholar.google.com"
                        aria-invalid={Boolean(linkError?.url)}
                        {...register(`personalInfo.customLinks.${index}.url`)}
                      />
                      {linkError?.url?.message && (
                        <p className="text-xs text-destructive">{linkError.url.message}</p>
                      )}
                    </div>
                  </div>
                </SortableEntryCard>
              );
            })}
          </SortableListWrapper>
        )}
      </div>
    </div>
  );
}
