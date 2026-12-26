import { memo, useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { TemplateRenderer } from '@/features/templates/designs/TemplateRenderer';
import { findTemplateMeta, normalizeFullDesign } from '@/features/templates/designTokens';
import { hasAnyVisibleContent } from '@/features/templates/primitiveHelpers';
import type { ResumeContent, ResumeDesign } from '@/schemas/resume';

interface ResumeDraftPreviewProps {
  content: ResumeContent;
  design: ResumeDesign;
}

export const ResumeDraftPreview = memo(function ResumeDraftPreview({
  content,
  design,
}: ResumeDraftPreviewProps) {
  const [zoom, setZoom] = useState(100);
  const normalizedDesign = normalizeFullDesign(design);
  const templateMeta = findTemplateMeta(normalizedDesign.templateId);
  const empty = !hasAnyVisibleContent(content, normalizedDesign);

  return (
    <div className="flex h-full flex-col rounded-lg border bg-slate-100/80 dark:bg-slate-900/70">
      <div className="flex items-center justify-between border-b bg-card px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">Draft Preview</Badge>
          <Badge variant="outline">{templateMeta.name}</Badge>
          <span className="text-xs text-muted-foreground">{normalizedDesign.pageSize}</span>
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            disabled={zoom <= 75}
            onClick={() => setZoom((z) => Math.max(75, z - 25))}
            aria-label="Zoom out preview"
          >
            <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <span className="w-10 text-center text-xs font-medium text-muted-foreground">
            {zoom}%
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            disabled={zoom >= 125}
            onClick={() => setZoom((z) => Math.min(125, z + 25))}
            aria-label="Zoom in preview"
          >
            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4">
        <article
          aria-label="Resume draft preview"
          className="mx-auto w-full origin-top transition-transform"
          style={{ transform: `scale(${zoom / 100})` }}
        >
          {empty ? (
            <div className="mx-auto flex min-h-[520px] w-full max-w-[680px] flex-col items-center justify-center rounded-sm border bg-white p-8 text-center text-sm text-slate-400 shadow-sm">
              <p className="font-medium text-slate-500">Your resume preview will appear here</p>
              <p className="mt-1 max-w-xs text-xs">
                Start filling out Personal Info or adding entries in the left panel.
              </p>
            </div>
          ) : (
            <div className="rounded-sm border border-slate-200/80">
              <TemplateRenderer content={content} design={normalizedDesign} />
            </div>
          )}
        </article>
      </div>
    </div>
  );
});
