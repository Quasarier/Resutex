import { lazy, Suspense } from 'react';
import { FileCheck2, Loader2, Sparkles } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { ResumeDraftPreview } from '@/features/editor/components/ResumeDraftPreview';
import type { UseResumeRenderResult } from '@/features/preview/hooks/useResumeRender';
import type { ResumeContent, ResumeDesign } from '@/schemas/resume';

const LazyPdfPreviewViewer = lazy(() =>
  import('@/features/preview/components/PdfPreviewViewer').then((mod) => ({
    default: mod.PdfPreviewViewer,
  })),
);

export type PreviewMode = 'draft' | 'pdf';

interface PreviewWorkspacePaneProps {
  mode: PreviewMode;
  onModeChange: (mode: PreviewMode) => void;
  content: ResumeContent;
  design: ResumeDesign;
  currentRevision: number;
  renderState: UseResumeRenderResult;
}

export function PreviewWorkspacePane({
  mode,
  onModeChange,
  content,
  design,
  currentRevision,
  renderState,
}: PreviewWorkspacePaneProps) {
  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-2.5 py-1.5">
        <div className="flex gap-1" role="tablist" aria-label="Preview layer mode">
          <Button
            type="button"
            role="tab"
            aria-selected={mode === 'draft'}
            size="sm"
            variant={mode === 'draft' ? 'default' : 'ghost'}
            className="h-7 px-2.5 text-xs"
            onClick={() => onModeChange('draft')}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Draft Preview
          </Button>
          <Button
            type="button"
            role="tab"
            aria-selected={mode === 'pdf'}
            size="sm"
            variant={mode === 'pdf' ? 'default' : 'ghost'}
            className="h-7 px-2.5 text-xs"
            onClick={() => onModeChange('pdf')}
          >
            <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
            Compiled PDF
          </Button>
        </div>

        <span className="text-[11px] text-muted-foreground">
          {mode === 'draft'
            ? 'Instant editing approximation'
            : 'Authoritative XeLaTeX output'}
        </span>
      </div>

      <div className="min-h-0 flex-1">
        {mode === 'draft' ? (
          <ResumeDraftPreview content={content} design={design} />
        ) : (
          <Suspense
            fallback={
              <div className="flex min-h-[520px] items-center justify-center gap-2 rounded-lg border bg-slate-100/80 text-sm text-muted-foreground dark:bg-slate-900/70">
                <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
                Loading PDF viewer…
              </div>
            }
          >
            <LazyPdfPreviewViewer
              latestJob={renderState.latestJob}
              lastCompletedJob={renderState.lastCompletedJob}
              pdfData={renderState.pdfData}
              currentRevision={currentRevision}
              isStale={renderState.isStale}
              isLoadingLatest={renderState.isLoadingLatest}
              isLoadingPdf={renderState.isLoadingPdf}
              isRequesting={renderState.isRequesting}
              actionError={renderState.actionError}
              onRefresh={(force) => void renderState.refreshRender(force)}
              onCancel={() => void renderState.cancelActiveJob()}
              onRetry={() => void renderState.retryFailedJob()}
              onDownload={() => void renderState.downloadPdf()}
            />
          </Suspense>
        )}
      </div>
    </div>
  );
}
