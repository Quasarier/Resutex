import { useState } from 'react';
import { ArrowLeft, Eye, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { CreateResumeDialog } from '@/features/dashboard/CreateResumeDialog';
import type { TemplateMetadata } from '@/features/templates/api';
import { TemplatePreviewThumbnail } from '@/features/templates/components/TemplatePreviewThumbnail';
import { TemplateRenderer } from '@/features/templates/designs/TemplateRenderer';
import { FALLBACK_TEMPLATES, SAMPLE_PREVIEW_CONTENT } from '@/features/templates/designTokens';
import { useTemplateRegistry } from '@/features/templates/hooks';
import type { TemplateId } from '@/schemas/resume';

export function TemplatesPage() {
  const navigate = useNavigate();
  const registryQuery = useTemplateRegistry();
  const templates = registryQuery.data?.templates ?? FALLBACK_TEMPLATES;

  const [category, setCategory] = useState('All');
  const [previewing, setPreviewing] = useState<TemplateMetadata | null>(null);
  const [createTemplateId, setCreateTemplateId] = useState<TemplateId | null>(null);

  const categories = ['All', ...Array.from(new Set(templates.map((t) => t.category)))];
  const filtered =
    category === 'All' ? templates : templates.filter((item) => item.category === category);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-3xl font-medium tracking-tight text-foreground">
          Resume Templates
        </h1>
        <p className="text-sm text-muted-foreground">
          Browse six distinct, content-independent layouts. Every template preserves your complete
          structured resume data.
        </p>
      </div>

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

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((template) => (
          <div
            key={template.id}
            className="flex flex-col justify-between rounded-lg border bg-card p-4 transition-shadow hover:shadow-md"
          >
            <div className="space-y-3">
              <TemplatePreviewThumbnail
                content={SAMPLE_PREVIEW_CONTENT}
                design={template.defaultDesign}
                heightClass="h-64"
              />
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-foreground">{template.name}</h2>
                  <Badge variant="secondary">{template.category}</Badge>
                </div>
                <p className="text-xs font-medium text-primary">{template.tagline}</p>
                <p className="text-xs text-muted-foreground">{template.description}</p>
                <div className="flex flex-wrap gap-1 pt-1">
                  {template.recommendedFor.map((tag) => (
                    <Badge key={tag} variant="outline" className="text-[11px]">
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-4 flex gap-2">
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
                onClick={() => setCreateTemplateId(template.id)}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Use Template
              </Button>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={Boolean(previewing)} onOpenChange={(open) => !open && setPreviewing(null)}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{previewing?.name} Template Preview</DialogTitle>
            <DialogDescription>
              Previewing with synthetic sample data. Content and design remain cleanly separated.
            </DialogDescription>
          </DialogHeader>
          {previewing && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Button variant="outline" size="sm" onClick={() => setPreviewing(null)}>
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Close Preview
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    const target = previewing.id;
                    setPreviewing(null);
                    setCreateTemplateId(target);
                  }}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Use {previewing.name}
                </Button>
              </div>
              <div className="max-h-[60vh] overflow-auto rounded-lg border bg-muted/70 p-4">
                <TemplateRenderer
                  content={SAMPLE_PREVIEW_CONTENT}
                  design={previewing.defaultDesign}
                />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <CreateResumeDialog
        open={Boolean(createTemplateId)}
        defaultTemplateId={createTemplateId ?? 'classic'}
        onOpenChange={(open) => !open && setCreateTemplateId(null)}
        onCreated={(resume) => navigate(`/resumes/${resume.id}`)}
      />
    </div>
  );
}
