import { useState } from 'react';
import { ArrowLeft, Check, Eye } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { TemplateMetadata } from '@/features/templates/api';
import { TemplatePreviewThumbnail } from '@/features/templates/components/TemplatePreviewThumbnail';
import { TemplateRenderer } from '@/features/templates/designs/TemplateRenderer';
import {
  FALLBACK_TEMPLATES,
  SAMPLE_PREVIEW_CONTENT,
  applyTemplateSelection,
} from '@/features/templates/designTokens';
import { useTemplateRegistry } from '@/features/templates/hooks';
import { hasAnyVisibleContent } from '@/features/templates/primitiveHelpers';
import type { ResumeContent, ResumeDesign, TemplateId } from '@/schemas/resume';

interface TemplateGalleryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentDesign: ResumeDesign;
  content: ResumeContent;
  onSelectTemplate: (template: TemplateMetadata) => void;
}

export function TemplateGalleryDialog({
  open,
  onOpenChange,
  currentDesign,
  content,
  onSelectTemplate,
}: TemplateGalleryDialogProps) {
  const registryQuery = useTemplateRegistry(undefined, open);
  const templates = registryQuery.data?.templates ?? FALLBACK_TEMPLATES;

  const [category, setCategory] = useState('All');
  const [previewing, setPreviewing] = useState<TemplateMetadata | null>(null);

  const categories = ['All', ...Array.from(new Set(templates.map((t) => t.category)))];
  const filtered =
    category === 'All' ? templates : templates.filter((item) => item.category === category);

  const usesSample = !hasAnyVisibleContent(content, currentDesign);
  const previewContent = usesSample ? SAMPLE_PREVIEW_CONTENT : content;

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen) {
      setPreviewing(null);
    }
    onOpenChange(nextOpen);
  };

  const handleApply = (template: TemplateMetadata) => {
    onSelectTemplate(template);
    setPreviewing(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-h-[90vh] max-w-5xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {previewing ? `Preview — ${previewing.name}` : 'Template Gallery'}
          </DialogTitle>
          <DialogDescription>
            {previewing
              ? usesSample
                ? 'Showing sample resume content. Switching templates never deletes your data.'
                : 'Previewing with your current resume content. Switching preserves every section entry.'
              : 'Choose a distinct resume layout. Your resume content stays completely separate and preserved.'}
          </DialogDescription>
        </DialogHeader>

        {previewing ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button variant="outline" size="sm" onClick={() => setPreviewing(null)}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to Gallery
              </Button>
              <div className="flex items-center gap-2">
                <Badge variant="outline">{previewing.category}</Badge>
                <Button size="sm" onClick={() => handleApply(previewing)}>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Apply {previewing.name}
                </Button>
              </div>
            </div>
            <div className="max-h-[60vh] overflow-auto rounded-lg border bg-slate-100 p-4 dark:bg-slate-900/80">
              <TemplateRenderer
                content={previewContent}
                design={applyTemplateSelection(currentDesign, previewing)}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter templates by category">
              {categories.map((cat) => (
                <Button
                  key={cat}
                  type="button"
                  size="sm"
                  variant={category === cat ? 'default' : 'outline'}
                  onClick={() => setCategory(cat)}
                >
                  {cat}
                </Button>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((template) => {
                const isActive = currentDesign.templateId === (template.id as TemplateId);
                return (
                  <div
                    key={template.id}
                    className={`flex flex-col justify-between rounded-lg border bg-card p-3 transition-shadow hover:shadow-md ${
                      isActive ? 'ring-2 ring-primary' : ''
                    }`}
                  >
                    <div className="space-y-2.5">
                      <TemplatePreviewThumbnail
                        content={previewContent}
                        design={applyTemplateSelection(currentDesign, template)}
                      />
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-foreground">{template.name}</h3>
                          <Badge variant={isActive ? 'default' : 'secondary'}>
                            {isActive ? 'Selected' : template.category}
                          </Badge>
                        </div>
                        <p className="text-xs font-medium text-primary/90">{template.tagline}</p>
                        <p className="line-clamp-2 text-xs text-muted-foreground">
                          {template.description}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => setPreviewing(template)}
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Preview
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        className="flex-1"
                        variant={isActive ? 'secondary' : 'default'}
                        onClick={() => handleApply(template)}
                      >
                        {isActive ? 'Active' : 'Select'}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
