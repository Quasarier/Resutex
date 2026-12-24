import { apiFetch } from '@/lib/api';
import type { ResumeContent, ResumeDesign } from '@/schemas/resume';

export type ResumeStatus = 'draft' | 'active' | 'archived';
export type ResumeSortOption = 'updated_desc' | 'updated_asc' | 'created_desc' | 'title_asc';

export interface ResumeSummary {
  id: string;
  title: string;
  status: ResumeStatus;
  schema_version: string;
  template_id: string;
  page_size: string;
  revision: number;
  created_at: string;
  updated_at: string;
}

export interface ResumeDetail extends ResumeSummary {
  content: ResumeContent;
  design: ResumeDesign;
  version_count: number;
}

export interface DashboardStats {
  total_resumes: number;
  draft_count: number;
  active_count: number;
  archived_count: number;
  last_modified_at: string | null;
}

export interface ResumeListResponse {
  items: ResumeSummary[];
  total: number;
  stats: DashboardStats;
}

export interface ResumeListParams {
  search?: string;
  status?: ResumeStatus | 'all';
  sort?: ResumeSortOption;
  limit?: number;
  offset?: number;
}

export interface ResumeUpdatePayload {
  title?: string;
  status?: ResumeStatus;
  content?: ResumeContent;
  design?: ResumeDesign;
  expected_revision?: number;
}

export interface ResumeVersionSummary {
  id: string;
  resume_id: string;
  version_number: number;
  label: string | null;
  created_at: string;
}

export interface ResumeVersionDetail extends ResumeVersionSummary {
  content: ResumeContent;
  design: ResumeDesign;
}

export interface ResumeVersionListResponse {
  items: ResumeVersionSummary[];
  total: number;
}

export function listResumes(params: ResumeListParams = {}): Promise<ResumeListResponse> {
  const query = new URLSearchParams();
  if (params.search && params.search.trim()) {
    query.set('search', params.search.trim());
  }
  if (params.status && params.status !== 'all') {
    query.set('status', params.status);
  }
  if (params.sort) {
    query.set('sort', params.sort);
  }
  if (typeof params.limit === 'number') {
    query.set('limit', String(params.limit));
  }
  if (typeof params.offset === 'number') {
    query.set('offset', String(params.offset));
  }
  const qs = query.toString();
  return apiFetch<ResumeListResponse>(qs ? `/resumes?${qs}` : '/resumes');
}

export function getResume(resumeId: string): Promise<ResumeDetail> {
  return apiFetch<ResumeDetail>(`/resumes/${encodeURIComponent(resumeId)}`);
}

export function createResume(payload: {
  title: string;
  status?: ResumeStatus;
  template_id?: string;
}): Promise<ResumeDetail> {
  return apiFetch<ResumeDetail>('/resumes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateResume(
  resumeId: string,
  payload: ResumeUpdatePayload,
): Promise<ResumeDetail> {
  return apiFetch<ResumeDetail>(`/resumes/${encodeURIComponent(resumeId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function duplicateResume(resumeId: string): Promise<ResumeDetail> {
  return apiFetch<ResumeDetail>(`/resumes/${encodeURIComponent(resumeId)}/duplicate`, {
    method: 'POST',
  });
}

export function deleteResume(resumeId: string): Promise<void> {
  return apiFetch<void>(`/resumes/${encodeURIComponent(resumeId)}`, {
    method: 'DELETE',
  });
}

export function listResumeVersions(resumeId: string): Promise<ResumeVersionListResponse> {
  return apiFetch<ResumeVersionListResponse>(`/resumes/${encodeURIComponent(resumeId)}/versions`);
}

export function createResumeVersion(
  resumeId: string,
  label?: string,
): Promise<ResumeVersionSummary> {
  return apiFetch<ResumeVersionSummary>(`/resumes/${encodeURIComponent(resumeId)}/versions`, {
    method: 'POST',
    body: JSON.stringify({ label: label?.trim() || null }),
  });
}

export function getResumeVersion(
  resumeId: string,
  versionId: string,
): Promise<ResumeVersionDetail> {
  return apiFetch<ResumeVersionDetail>(
    `/resumes/${encodeURIComponent(resumeId)}/versions/${encodeURIComponent(versionId)}`,
  );
}

export function restoreResumeVersion(
  resumeId: string,
  versionId: string,
  expectedRevision?: number,
): Promise<ResumeDetail> {
  return apiFetch<ResumeDetail>(
    `/resumes/${encodeURIComponent(resumeId)}/versions/${encodeURIComponent(versionId)}/restore`,
    {
      method: 'POST',
      body: JSON.stringify({ expected_revision: expectedRevision ?? null }),
    },
  );
}
