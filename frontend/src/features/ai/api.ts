import { apiFetch } from '@/lib/api';
import type { JobDescriptionComparison } from '@/features/ats/api';

export type AiTargetSection = 'summary' | 'workExperience' | 'internships' | 'projects' | 'skills';
export type AiWritingGoal = 'general' | 'clarity' | 'conciseness' | 'action_verbs' | 'grammar';
export type AiSuggestionField = 'text' | 'summary' | 'description' | 'highlight' | 'items';

export interface AiUsageQuotaSnapshot {
  used_today: number;
  daily_quota: number;
  remaining_today: number;
  rate_limit_per_minute: number;
}

export interface AiStatusResponse {
  enabled: boolean;
  configured: boolean;
  provider: string;
  model: string;
  quota: AiUsageQuotaSnapshot;
  disclaimer: string;
}

export interface AiSuggestion {
  id: string;
  target_section: AiTargetSection;
  entry_id: string | null;
  entry_label: string;
  field: AiSuggestionField;
  highlight_index: number | null;
  original_text: string;
  proposed_text: string;
  rationale: string;
  unverified_additions: string[];
  factual_warning: string | null;
}

export interface AiWritingResponse {
  resume_id: string;
  resume_revision: number;
  target_section: AiTargetSection;
  goal: AiWritingGoal;
  model: string;
  suggestions: AiSuggestion[];
  clarifying_questions: string[];
  injection_signals_detected: boolean;
  disclaimer: string;
  quota: AiUsageQuotaSnapshot;
}

export interface AiTailorResponse {
  resume_id: string;
  resume_revision: number;
  model: string;
  deterministic_comparison: JobDescriptionComparison;
  suggestions: AiSuggestion[];
  clarifying_questions: string[];
  requirements_not_evidenced: string[];
  injection_signals_detected: boolean;
  disclaimer: string;
  quota: AiUsageQuotaSnapshot;
}

export function getAiStatus(): Promise<AiStatusResponse> {
  return apiFetch<AiStatusResponse>('/ai/status');
}

export function requestAiWritingSuggestions(
  resumeId: string,
  payload: {
    target_section: AiTargetSection;
    entry_id?: string | null;
    goal: AiWritingGoal;
    user_context?: string | null;
    expected_revision?: number;
  },
): Promise<AiWritingResponse> {
  return apiFetch<AiWritingResponse>(
    `/resumes/${encodeURIComponent(resumeId)}/ai/writing`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export function requestAiTailorSuggestions(
  resumeId: string,
  payload: {
    job_description: string;
    expected_revision?: number;
  },
): Promise<AiTailorResponse> {
  return apiFetch<AiTailorResponse>(
    `/resumes/${encodeURIComponent(resumeId)}/ai/tailor`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}
