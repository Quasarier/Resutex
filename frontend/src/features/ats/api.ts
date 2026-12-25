import { apiFetch } from '@/lib/api';

export type AtsSeverity = 'critical' | 'warning' | 'info';

export type AtsCategory =
  | 'structure'
  | 'contact'
  | 'dates'
  | 'duplicates'
  | 'links'
  | 'content_quality'
  | 'job_description'
  | 'pdf_extraction';

export type PdfAnalysisStatus =
  | 'analyzed'
  | 'stale_pdf_analyzed'
  | 'not_available'
  | 'extraction_failed';

export interface AtsFinding {
  id: string;
  severity: AtsSeverity;
  category: AtsCategory;
  code: string;
  title: string;
  explanation: string;
  suggestion: string;
  section: string | null;
  entry_id: string | null;
  evidence: string | null;
}

export interface AtsDimensionScore {
  score: number;
  label: string;
  summary: string;
  weight_when_no_jd: number;
  weight_with_jd: number;
}

export interface RelatedKeywordMatch {
  jd_term: string;
  matched_term: string;
  relationship: string;
}

export interface JobDescriptionComparison {
  jd_excerpt: string;
  total_extracted_terms: number;
  exact_matches: string[];
  related_matches: RelatedKeywordMatch[];
  missing_keywords: string[];
  qualification_notes: string[];
  coverage_percent: number;
  guidance_note: string;
}

export interface PdfInspectionSummary {
  status: PdfAnalysisStatus;
  render_job_id: string | null;
  rendered_revision: number | null;
  page_count: number | null;
  word_count: number | null;
  char_count: number | null;
  fonts_embedded: string[];
  non_embedded_fonts: string[];
  multi_column_risk: boolean;
  extraction_reliable: boolean;
  missing_expected_fields: string[];
  decorative_glyph_count: number;
  notes: string[];
}

export interface AtsMethodology {
  engine_version: string;
  disclaimer: string;
  formula: string;
  limitations: string[];
}

export interface AtsAnalysisSummary {
  id: string;
  resume_id: string;
  resume_revision: number;
  template_id: string;
  render_job_id: string | null;
  pdf_analyzed: boolean;
  pdf_status: PdfAnalysisStatus;
  structural_score: number;
  content_quality_score: number;
  jd_relevance_score: number | null;
  overall_index: number;
  critical_count: number;
  warning_count: number;
  info_count: number;
  has_job_description: boolean;
  created_at: string;
}

export interface AtsAnalysisResponse extends AtsAnalysisSummary {
  dimensions: Record<string, AtsDimensionScore>;
  findings: AtsFinding[];
  job_description_comparison: JobDescriptionComparison | null;
  pdf_inspection: PdfInspectionSummary;
  methodology: AtsMethodology;
  is_stale: boolean;
  current_revision: number;
}

export interface LatestAtsAnalysisResponse {
  analysis: AtsAnalysisResponse | null;
  current_revision: number;
  is_stale: boolean;
}

export interface AtsHistoryResponse {
  items: AtsAnalysisSummary[];
  total: number;
}

export function runAtsAnalysis(
  resumeId: string,
  payload: {
    expected_revision?: number;
    job_description?: string | null;
    render_job_id?: string | null;
    include_pdf?: boolean;
  } = {},
): Promise<AtsAnalysisResponse> {
  return apiFetch<AtsAnalysisResponse>(
    `/resumes/${encodeURIComponent(resumeId)}/ats/analyze`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export function getLatestAtsAnalysis(resumeId: string): Promise<LatestAtsAnalysisResponse> {
  return apiFetch<LatestAtsAnalysisResponse>(
    `/resumes/${encodeURIComponent(resumeId)}/ats/latest`,
  );
}

export function getAtsHistory(resumeId: string, limit = 20): Promise<AtsHistoryResponse> {
  return apiFetch<AtsHistoryResponse>(
    `/resumes/${encodeURIComponent(resumeId)}/ats/history?limit=${limit}`,
  );
}

export function getAtsAnalysisById(
  resumeId: string,
  analysisId: string,
): Promise<AtsAnalysisResponse> {
  return apiFetch<AtsAnalysisResponse>(
    `/resumes/${encodeURIComponent(resumeId)}/ats/${encodeURIComponent(analysisId)}`,
  );
}
