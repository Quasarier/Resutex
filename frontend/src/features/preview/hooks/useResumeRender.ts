import { useCallback, useEffect, useRef, useState } from 'react';

import {
  cancelRenderJob,
  createRenderJob,
  downloadRenderPdfFile,
  fetchRenderPdfBytes,
  getLatestResumeRender,
  getRenderJob,
  retryRenderJob,
  triggerBlobDownload,
  type RenderJobResponse,
} from '@/features/preview/api';

interface UseResumeRenderOptions {
  resumeId: string;
  currentRevision: number;
  autosaveSaved: boolean;
  enabled: boolean;
  pollIntervalMs?: number;
  autoRenderDebounceMs?: number;
}

export interface UseResumeRenderResult {
  latestJob: RenderJobResponse | null;
  lastCompletedJob: RenderJobResponse | null;
  pdfData: ArrayBuffer | null;
  isLoadingLatest: boolean;
  isLoadingPdf: boolean;
  isRequesting: boolean;
  actionError: string | null;
  isStale: boolean;
  refreshRender: (forceRefresh?: boolean) => Promise<RenderJobResponse | null>;
  cancelActiveJob: () => Promise<void>;
  retryFailedJob: () => Promise<void>;
  downloadPdf: (jobOverride?: RenderJobResponse) => Promise<void>;
}

const ACTIVE_STATUSES = new Set(['queued', 'processing']);

export function useResumeRender({
  resumeId,
  currentRevision,
  autosaveSaved,
  enabled,
  pollIntervalMs = 750,
  autoRenderDebounceMs = 650,
}: UseResumeRenderOptions): UseResumeRenderResult {
  const [latestJob, setLatestJob] = useState<RenderJobResponse | null>(null);
  const [lastCompletedJob, setLastCompletedJob] = useState<RenderJobResponse | null>(null);
  const [pdfData, setPdfData] = useState<ArrayBuffer | null>(null);
  const [isLoadingLatest, setIsLoadingLatest] = useState(false);
  const [isLoadingPdf, setIsLoadingPdf] = useState(false);
  const [isRequesting, setIsRequesting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  const loadedPdfJobIdRef = useRef<string | null>(null);
  const autoRenderedRevRef = useRef<number | null>(null);
  const pdfAbortRef = useRef<AbortController | null>(null);

  const loadPdfForJob = useCallback(async (job: RenderJobResponse) => {
    if (job.status !== 'completed' || !job.pdf_url) return;
    if (loadedPdfJobIdRef.current === job.id) return;

    pdfAbortRef.current?.abort();
    const controller = new AbortController();
    pdfAbortRef.current = controller;

    setIsLoadingPdf(true);
    setActionError(null);
    try {
      const binary = await fetchRenderPdfBytes(job.id, controller.signal);
      if (controller.signal.aborted) return;
      loadedPdfJobIdRef.current = job.id;
      setPdfData(binary.arrayBuffer);
    } catch (err) {
      if (controller.signal.aborted) return;
      setActionError(err instanceof Error ? err.message : 'Unable to load compiled PDF.');
    } finally {
      if (!controller.signal.aborted) {
        setIsLoadingPdf(false);
      }
    }
  }, []);

  // Reset state cleanly if resumeId ever changes.
  useEffect(() => {
    setLatestJob(null);
    setLastCompletedJob(null);
    setPdfData(null);
    setHasLoadedOnce(false);
    setActionError(null);
    loadedPdfJobIdRef.current = null;
    autoRenderedRevRef.current = null;
    return () => {
      pdfAbortRef.current?.abort();
    };
  }, [resumeId]);

  // Lazy-fetch latest render record only when PDF mode is opened.
  useEffect(() => {
    if (!enabled || hasLoadedOnce) return;
    let cancelled = false;
    setIsLoadingLatest(true);
    getLatestResumeRender(resumeId)
      .then((res) => {
        if (cancelled) return;
        setLatestJob(res.latest_job);
        setLastCompletedJob(res.last_completed_job);
        setHasLoadedOnce(true);
        if (res.last_completed_job) {
          void loadPdfForJob(res.last_completed_job);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setActionError(err instanceof Error ? err.message : 'Unable to check render status.');
        setHasLoadedOnce(true);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingLatest(false);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, hasLoadedOnce, loadPdfForJob, resumeId]);

  const refreshRender = useCallback(
    async (forceRefresh = false): Promise<RenderJobResponse | null> => {
      setIsRequesting(true);
      setActionError(null);
      try {
        const job = await createRenderJob({
          resume_id: resumeId,
          expected_revision: currentRevision,
          force_refresh: forceRefresh,
        });
        autoRenderedRevRef.current = job.resume_revision;
        setLatestJob(job);
        if (job.status === 'completed') {
          setLastCompletedJob(job);
          await loadPdfForJob(job);
        }
        return job;
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Unable to start PDF render.');
        return null;
      } finally {
        setIsRequesting(false);
      }
    },
    [currentRevision, loadPdfForJob, resumeId],
  );

  // Poll active render job until terminal state.
  useEffect(() => {
    if (!latestJob || !ACTIVE_STATUSES.has(latestJob.status)) return;
    let cancelled = false;
    const timer = window.setInterval(() => {
      getRenderJob(latestJob.id)
        .then((updated) => {
          if (cancelled) return;
          setLatestJob(updated);
          if (updated.status === 'completed') {
            setLastCompletedJob(updated);
            void loadPdfForJob(updated);
          }
        })
        .catch((err) => {
          if (cancelled) return;
          setActionError(err instanceof Error ? err.message : 'Error polling render job.');
        });
    }, pollIntervalMs);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [latestJob, loadPdfForJob, pollIntervalMs]);

  // Debounced auto-render ONLY when PDF tab is active and saved state changed.
  useEffect(() => {
    if (!enabled || !hasLoadedOnce || !autosaveSaved) return;
    if (latestJob && ACTIVE_STATUSES.has(latestJob.status)) return;
    if (lastCompletedJob && lastCompletedJob.resume_revision === currentRevision) return;
    if (autoRenderedRevRef.current === currentRevision) return;
    if (latestJob?.status === 'failed' && latestJob.resume_revision === currentRevision) return;

    const timer = window.setTimeout(() => {
      autoRenderedRevRef.current = currentRevision;
      void refreshRender(false);
    }, autoRenderDebounceMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    autoRenderDebounceMs,
    autosaveSaved,
    currentRevision,
    enabled,
    hasLoadedOnce,
    lastCompletedJob,
    latestJob,
    refreshRender,
  ]);

  const cancelActiveJob = useCallback(async () => {
    if (!latestJob || latestJob.status !== 'queued') return;
    setIsRequesting(true);
    setActionError(null);
    try {
      const cancelled = await cancelRenderJob(latestJob.id);
      setLatestJob(cancelled);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to cancel render job.');
    } finally {
      setIsRequesting(false);
    }
  }, [latestJob]);

  const retryFailedJob = useCallback(async () => {
    if (!latestJob || latestJob.status !== 'failed') return;
    setIsRequesting(true);
    setActionError(null);
    try {
      const retried = await retryRenderJob(latestJob.id);
      setLatestJob(retried);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to retry render job.');
    } finally {
      setIsRequesting(false);
    }
  }, [latestJob]);

  const downloadPdf = useCallback(
    async (jobOverride?: RenderJobResponse) => {
      setActionError(null);
      let target = jobOverride ?? lastCompletedJob;
      if (!target || target.status !== 'completed') {
        const created = await refreshRender(false);
        if (!created) return;
        target = created;
      }
      if (target.status !== 'completed') {
        setActionError('PDF compilation is in progress. Try downloading again once completed.');
        return;
      }
      try {
        const binary = await downloadRenderPdfFile(target.id);
        triggerBlobDownload(binary.blob, binary.filename ?? 'Resume.pdf');
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Unable to download PDF.');
      }
    },
    [lastCompletedJob, refreshRender],
  );

  const isStale =
    !autosaveSaved || !lastCompletedJob || lastCompletedJob.resume_revision !== currentRevision;

  return {
    latestJob,
    lastCompletedJob,
    pdfData,
    isLoadingLatest,
    isLoadingPdf,
    isRequesting,
    actionError,
    isStale,
    refreshRender,
    cancelActiveJob,
    retryFailedJob,
    downloadPdf,
  };
}
