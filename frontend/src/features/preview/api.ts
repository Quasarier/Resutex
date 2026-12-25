import { apiFetch, apiFetchBinary } from '@/lib/api';
import type { ResumeDetail } from '@/features/resumes/api';
import type { ResumeContent, ResumeDesign } from '@/schemas/resume';

export type RenderJobStatus = 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled';

export interface RenderJobResponse {
  id: string;
  resume_id: string;
  resume_version_id: string | null;
  source_job_id: string | null;
  resume_revision: number;
  status: RenderJobStatus;
  progress: number;
  input_hash: string;
  template_id: string;
  template_version: string;
  renderer_version: string;
  font_build_version: string;
  compiler: string;
  cache_hit: boolean;
  attempts: number;
  max_attempts: number;
  pdf_sha256: string | null;
  page_count: number | null;
  size_bytes: number | null;
  duration_ms: number | null;
  error_code: string | null;
  error_message: string | null;
  diagnostics: {
    compiler?: string;
    compiler_version?: string | null;
    passes?: number;
    warnings?: string[];
    sanitized_log_excerpt?: string | null;
    fonts_embedded?: string[];
    extracted_char_count?: number;
  } | null;
  pdf_url: string | null;
  download_url: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  updated_at: string;
}

export interface LatestRenderResponse {
  latest_job: RenderJobResponse | null;
  last_completed_job: RenderJobResponse | null;
  current_revision: number;
  is_stale: boolean;
}

export interface ResumeExportEnvelope {
  exportFormat: 'resutex.resume.export.v1';
  exportedAt: string;
  schemaVersion: '1.0.0';
  metadata: {
    resume_id: string;
    title: string;
    status: string;
    revision: number;
  };
  content: ResumeContent;
  design: ResumeDesign;
}

export function createRenderJob(payload: {
  resume_id: string;
  expected_revision?: number;
  resume_version_id?: string;
  force_refresh?: boolean;
  idempotency_key?: string;
}): Promise<RenderJobResponse> {
  return apiFetch<RenderJobResponse>('/renders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getLatestResumeRender(resumeId: string): Promise<LatestRenderResponse> {
  return apiFetch<LatestRenderResponse>(
    `/renders/resume/${encodeURIComponent(resumeId)}/latest`,
  );
}

export function getRenderJob(jobId: string): Promise<RenderJobResponse> {
  return apiFetch<RenderJobResponse>(`/renders/${encodeURIComponent(jobId)}`);
}

export function cancelRenderJob(jobId: string): Promise<RenderJobResponse> {
  return apiFetch<RenderJobResponse>(`/renders/${encodeURIComponent(jobId)}/cancel`, {
    method: 'POST',
  });
}

export function retryRenderJob(jobId: string): Promise<RenderJobResponse> {
  return apiFetch<RenderJobResponse>(`/renders/${encodeURIComponent(jobId)}/retry`, {
    method: 'POST',
  });
}

export function fetchRenderPdfBytes(jobId: string, signal?: AbortSignal) {
  return apiFetchBinary(`/renders/${encodeURIComponent(jobId)}/pdf`, { signal });
}

export function downloadRenderPdfFile(jobId: string) {
  return apiFetchBinary(`/renders/${encodeURIComponent(jobId)}/download`);
}

export function exportResumeJson(resumeId: string): Promise<ResumeExportEnvelope> {
  return apiFetch<ResumeExportEnvelope>(
    `/resumes/${encodeURIComponent(resumeId)}/export/json`,
  );
}

export function importResumeJsonNew(payload: {
  document: Record<string, unknown>;
  title?: string;
}): Promise<ResumeDetail> {
  return apiFetch<ResumeDetail>('/resumes/import/json', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function importResumeJsonReplace(
  resumeId: string,
  payload: {
    document: Record<string, unknown>;
    title?: string;
    expected_revision?: number;
  },
): Promise<ResumeDetail> {
  return apiFetch<ResumeDetail>(`/resumes/${encodeURIComponent(resumeId)}/import/json`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
