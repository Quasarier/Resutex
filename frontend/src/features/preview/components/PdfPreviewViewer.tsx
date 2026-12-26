import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Loader2,
  Maximize2,
  RefreshCw,
  RotateCcw,
  X,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatRelativeDate } from '@/features/dashboard/format';
import type { RenderJobResponse } from '@/features/preview/api';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

type FitMode = 'custom' | 'width' | 'page';

interface PdfPreviewViewerProps {
  latestJob: RenderJobResponse | null;
  lastCompletedJob: RenderJobResponse | null;
  pdfData: ArrayBuffer | null;
  currentRevision: number;
  isStale: boolean;
  isLoadingLatest: boolean;
  isLoadingPdf: boolean;
  isRequesting: boolean;
  actionError: string | null;
  onRefresh: (forceRefresh?: boolean) => void;
  onCancel: () => void;
  onRetry: () => void;
  onDownload: () => void;
}

export function PdfPreviewViewer({
  latestJob,
  lastCompletedJob,
  pdfData,
  currentRevision,
  isStale,
  isLoadingLatest,
  isLoadingPdf,
  isRequesting,
  actionError,
  onRefresh,
  onCancel,
  onRetry,
  onDownload,
}: PdfPreviewViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fullscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [fitMode, setFitMode] = useState<FitMode>('width');
  const [viewerError, setViewerError] = useState<string | null>(null);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);

  // Load PDF.js document from authenticated ArrayBuffer.
  useEffect(() => {
    if (!pdfData) {
      setPdfDoc(null);
      setNumPages(0);
      setPageNumber(1);
      return;
    }

    let cancelled = false;
    setViewerError(null);
    const task = pdfjsLib.getDocument({ data: pdfData.slice(0) });
    task.promise
      .then((doc) => {
        if (cancelled) {
          return;
        }
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setPageNumber((prev) => Math.min(Math.max(1, prev), doc.numPages));
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setViewerError(err instanceof Error ? err.message : 'Unable to parse PDF document.');
      });

    return () => {
      cancelled = true;
      void task.destroy().catch(() => {
        // Ignore teardown errors when switching tabs or signing out.
      });
    };
  }, [pdfData]);

  const renderPageToCanvas = useCallback(
    async (
      doc: pdfjsLib.PDFDocumentProxy,
      pageNum: number,
      targetCanvas: HTMLCanvasElement,
      targetFit: FitMode,
      targetZoom: number,
    ) => {
      const page = await doc.getPage(pageNum);
      const baseViewport = page.getViewport({ scale: 1 });
      let computedScale = targetZoom;

      const container = containerRef.current;
      if (container && targetFit !== 'custom') {
        const availW = Math.max(240, container.clientWidth - 32);
        const availH = Math.max(320, container.clientHeight - 32);
        if (targetFit === 'width') {
          computedScale = availW / baseViewport.width;
        } else {
          computedScale = Math.min(availW / baseViewport.width, availH / baseViewport.height);
        }
        computedScale = Math.min(2.2, Math.max(0.45, computedScale));
      }

      const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      const viewport = page.getViewport({ scale: computedScale });
      targetCanvas.width = Math.floor(viewport.width * dpr);
      targetCanvas.height = Math.floor(viewport.height * dpr);
      targetCanvas.style.width = `${Math.floor(viewport.width)}px`;
      targetCanvas.style.height = `${Math.floor(viewport.height)}px`;

      const ctx = targetCanvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      await page.render({ canvas: targetCanvas, canvasContext: ctx, viewport }).promise;
    },
    [],
  );

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    void renderPageToCanvas(pdfDoc, pageNumber, canvasRef.current, fitMode, zoom).catch(
      (err: unknown) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : '';
        if (
          message.includes('Transport destroyed') ||
          message.includes('Rendering cancelled')
        ) {
          return;
        }
        setViewerError(message || 'Unable to render PDF page.');
      },
    );
    return () => {
      cancelled = true;
    };
  }, [fitMode, pageNumber, pdfDoc, renderPageToCanvas, zoom]);

  useEffect(() => {
    if (!fullscreenOpen || !pdfDoc || !fullscreenCanvasRef.current) return;
    let cancelled = false;
    void renderPageToCanvas(
      pdfDoc,
      pageNumber,
      fullscreenCanvasRef.current,
      'custom',
      1.35,
    ).catch((err: unknown) => {
      if (cancelled) return;
      const message = err instanceof Error ? err.message : '';
      if (message.includes('Transport destroyed') || message.includes('Rendering cancelled')) {
        return;
      }
      setViewerError(message || 'Unable to render PDF page.');
    });
    return () => {
      cancelled = true;
    };
  }, [fullscreenOpen, pageNumber, pdfDoc, renderPageToCanvas]);

  const isCompiling = latestJob?.status === 'queued' || latestJob?.status === 'processing';
  const isFailed = latestJob?.status === 'failed';
  const isQueued = latestJob?.status === 'queued';

  const handleZoomOut = () => {
    setFitMode('custom');
    setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))));
  };

  const handleZoomIn = () => {
    setFitMode('custom');
    setZoom((z) => Math.min(2.0, Number((z + 0.15).toFixed(2))));
  };

  return (
    <div className="flex h-full flex-col rounded-lg border bg-slate-100/80 dark:bg-slate-900/70">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-card px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge className="bg-slate-900 text-white hover:bg-slate-900">
            Compiled PDF
          </Badge>
          {lastCompletedJob && (
            <span className="text-xs text-muted-foreground">
              Rev {lastCompletedJob.resume_revision}
              {lastCompletedJob.completed_at
                ? ` · ${formatRelativeDate(lastCompletedJob.completed_at)}`
                : ''}
            </span>
          )}
          {lastCompletedJob?.cache_hit && (
            <Badge variant="outline" className="text-[10px]">
              Cached
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {numPages > 0 && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0"
                disabled={pageNumber <= 1}
                onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <span className="px-1 text-xs font-medium text-muted-foreground">
                {pageNumber} / {numPages}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0"
                disabled={pageNumber >= numPages}
                onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
                aria-label="Next page"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <div className="mx-1 h-4 w-px bg-border" />
            </>
          )}

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            onClick={handleZoomOut}
            disabled={!pdfDoc || zoom <= 0.5}
            aria-label="Zoom out PDF"
          >
            <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant={fitMode === 'width' ? 'secondary' : 'ghost'}
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => setFitMode('width')}
            disabled={!pdfDoc}
          >
            Fit W
          </Button>
          <Button
            type="button"
            variant={fitMode === 'page' ? 'secondary' : 'ghost'}
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => setFitMode('page')}
            disabled={!pdfDoc}
          >
            Fit P
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            onClick={handleZoomIn}
            disabled={!pdfDoc || zoom >= 2.0}
            aria-label="Zoom in PDF"
          >
            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            onClick={() => setFullscreenOpen(true)}
            disabled={!pdfDoc}
            aria-label="Full screen PDF preview"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => onRefresh(false)}
            disabled={isRequesting || isCompiling}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isCompiling || isRequesting ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Refresh
          </Button>

          <Button
            type="button"
            variant="default"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={onDownload}
            disabled={!lastCompletedJob && isRequesting}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            PDF
          </Button>
        </div>
      </div>

      {/* Status Banners */}
      {isCompiling && latestJob && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 border-b border-blue-200 bg-blue-50 px-3 py-1.5 text-xs text-blue-800"
        >
          <span className="flex items-center gap-2">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            {latestJob.status === 'queued'
              ? 'Queued for XeLaTeX compilation…'
              : `Compiling authoritative PDF… (${latestJob.progress}%)`}
          </span>
          {isQueued && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs text-blue-900"
              onClick={onCancel}
            >
              <X className="h-3 w-3" aria-hidden="true" />
              Cancel
            </Button>
          )}
        </div>
      )}

      {!isCompiling && isStale && lastCompletedJob && (
        <div className="flex items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-800">
          <span className="flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Showing Rev {lastCompletedJob.resume_revision} (latest saved is Rev {currentRevision})
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-6 px-2 text-xs"
            onClick={() => onRefresh(false)}
          >
            Update PDF
          </Button>
        </div>
      )}

      {(isFailed || actionError || viewerError) && (
        <div
          role="alert"
          className="flex flex-col gap-1 border-b border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-medium">
              <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {latestJob?.error_message ?? actionError ?? viewerError}
            </span>
            {isFailed && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-6 px-2 text-xs"
                onClick={onRetry}
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Retry
              </Button>
            )}
          </div>
          {latestJob?.diagnostics?.sanitized_log_excerpt && (
            <pre className="max-h-24 overflow-auto rounded bg-red-100/70 p-2 font-mono text-[10px] text-red-900">
              {latestJob.diagnostics.sanitized_log_excerpt}
            </pre>
          )}
        </div>
      )}

      {/* PDF Canvas Viewport */}
      <div ref={containerRef} className="flex-1 overflow-auto p-4">
        {isLoadingLatest || (isLoadingPdf && !pdfDoc) ? (
          <div className="flex min-h-[460px] flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />
            Loading compiled PDF…
          </div>
        ) : pdfDoc ? (
          <div className="flex justify-center">
            <canvas
              ref={canvasRef}
              aria-label={`Compiled PDF page ${pageNumber}`}
              className="rounded-sm bg-white shadow-md"
            />
          </div>
        ) : (
          <div className="mx-auto flex min-h-[460px] max-w-md flex-col items-center justify-center gap-3 rounded-sm border bg-card p-8 text-center shadow-sm">
            <FileText className="h-9 w-9 text-muted-foreground" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-foreground">
                No compiled PDF yet
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Compile your resume with XeLaTeX to inspect exact print pagination and fonts.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => onRefresh(false)}
              disabled={isRequesting || isCompiling}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Compile PDF
            </Button>
          </div>
        )}
      </div>

      {/* Fullscreen Preview Modal */}
      <Dialog open={fullscreenOpen} onOpenChange={setFullscreenOpen}>
        <DialogContent className="max-h-[92vh] max-w-5xl overflow-auto">
          <DialogHeader>
            <DialogTitle>Authoritative Compiled PDF</DialogTitle>
            <DialogDescription>
              Rendered via isolated XeLaTeX engine
              {lastCompletedJob ? ` · Revision ${lastCompletedJob.resume_revision}` : ''}
              {numPages > 0 ? ` · Page ${pageNumber} of ${numPages}` : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-center rounded bg-slate-100 p-4 dark:bg-slate-900">
            <canvas ref={fullscreenCanvasRef} className="bg-white shadow" />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
