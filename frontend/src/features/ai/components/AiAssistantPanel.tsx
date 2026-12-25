import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Edit3,
  HelpCircle,
  Loader2,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  getAiStatus,
  requestAiTailorSuggestions,
  requestAiWritingSuggestions,
  type AiStatusResponse,
  type AiSuggestion,
  type AiTailorResponse,
  type AiTargetSection,
  type AiWritingGoal,
  type AiWritingResponse,
} from '@/features/ai/api';
import type { EditorContentValues } from '@/features/editor/editorSchema';
import { cn } from '@/lib/utils';

type AssistantSubTab = 'writing' | 'tailor';
type DecisionStatus = 'accepted' | 'rejected';

const SECTION_OPTIONS: Array<{ value: AiTargetSection; label: string }> = [
  { value: 'summary', label: 'Professional Summary' },
  { value: 'workExperience', label: 'Work Experience' },
  { value: 'internships', label: 'Internships' },
  { value: 'projects', label: 'Projects' },
  { value: 'skills', label: 'Skills' },
];

const GOAL_OPTIONS: Array<{ value: AiWritingGoal; label: string }> = [
  { value: 'general', label: 'General polish' },
  { value: 'clarity', label: 'Clarity' },
  { value: 'conciseness', label: 'Conciseness' },
  { value: 'action_verbs', label: 'Action verbs' },
  { value: 'grammar', label: 'Grammar & tense' },
];

interface AiAssistantPanelProps {
  resumeId: string;
  currentRevision: number;
  content: EditorContentValues;
  active: boolean;
  onFlushBeforeRequest?: () => Promise<boolean>;
  onApplySuggestion: (
    suggestion: AiSuggestion,
    finalText: string,
  ) => { ok: boolean; error: string | null };
}

export function AiAssistantPanel({
  resumeId,
  currentRevision,
  content,
  active,
  onFlushBeforeRequest,
  onApplySuggestion,
}: AiAssistantPanelProps) {
  const [status, setStatus] = useState<AiStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusLoaded, setStatusLoaded] = useState(false);
  const [subTab, setSubTab] = useState<AssistantSubTab>('writing');

  // Writing mode state
  const [targetSection, setTargetSection] = useState<AiTargetSection>('summary');
  const [entryId, setEntryId] = useState<string>('');
  const [goal, setGoal] = useState<AiWritingGoal>('general');
  const [userContext, setUserContext] = useState('');
  const [writingResult, setWritingResult] = useState<AiWritingResponse | null>(null);

  // Tailor mode state
  const [jobDescription, setJobDescription] = useState('');
  const [tailorResult, setTailorResult] = useState<AiTailorResponse | null>(null);

  // Request & review state
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [decisions, setDecisions] = useState<Record<string, DecisionStatus>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const loadStatus = useCallback(async () => {
    setStatusLoading(true);
    setError(null);
    try {
      const res = await getAiStatus();
      setStatus(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to check AI assistant availability.');
    } finally {
      setStatusLoading(false);
      setStatusLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (active && !statusLoaded && !statusLoading) {
      void loadStatus();
    }
  }, [active, statusLoaded, statusLoading, loadStatus]);

  const entryOptions = useMemo(() => {
    switch (targetSection) {
      case 'workExperience':
        return content.workExperience.map((item) => ({
          id: item.id,
          label: [item.position, item.company].filter(Boolean).join(' - ') || 'Untitled Role',
        }));
      case 'internships':
        return content.internships.map((item) => ({
          id: item.id,
          label: [item.role, item.company].filter(Boolean).join(' - ') || 'Untitled Internship',
        }));
      case 'projects':
        return content.projects.map((item) => ({
          id: item.id,
          label: item.name || 'Untitled Project',
        }));
      case 'skills':
        return content.skills.map((item) => ({
          id: item.id,
          label: item.category || 'Untitled Skill Group',
        }));
      default:
        return [];
    }
  }, [content, targetSection]);

  const handleGenerateWriting = async () => {
    setSubmitting(true);
    setError(null);
    setActionNotice(null);
    setDecisions({});
    setEditingId(null);
    try {
      if (onFlushBeforeRequest) {
        const flushed = await onFlushBeforeRequest();
        if (!flushed) {
          setError('Please fix validation errors and save before requesting AI suggestions.');
          return;
        }
      }
      const res = await requestAiWritingSuggestions(resumeId, {
        target_section: targetSection,
        entry_id: targetSection !== 'summary' && entryId ? entryId : null,
        goal,
        user_context: userContext.trim() || null,
        expected_revision: currentRevision,
      });
      setWritingResult(res);
      setStatus((prev) => (prev ? { ...prev, quota: res.quota } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate writing suggestions.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateTailor = async () => {
    setSubmitting(true);
    setError(null);
    setActionNotice(null);
    setDecisions({});
    setEditingId(null);
    try {
      if (onFlushBeforeRequest) {
        const flushed = await onFlushBeforeRequest();
        if (!flushed) {
          setError('Please fix validation errors and save before requesting AI tailoring.');
          return;
        }
      }
      const res = await requestAiTailorSuggestions(resumeId, {
        job_description: jobDescription.trim(),
        expected_revision: currentRevision,
      });
      setTailorResult(res);
      setStatus((prev) => (prev ? { ...prev, quota: res.quota } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate tailoring suggestions.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAccept = (suggestion: AiSuggestion, finalText: string) => {
    setError(null);
    const result = onApplySuggestion(suggestion, finalText);
    if (!result.ok) {
      setError(result.error ?? 'Unable to apply suggestion.');
      return;
    }
    setDecisions((prev) => ({ ...prev, [suggestion.id]: 'accepted' }));
    setEditingId(null);
    setActionNotice(`Applied edit to ${suggestion.entry_label}. Autosave queued.`);
  };

  const handleReject = (suggestion: AiSuggestion) => {
    setDecisions((prev) => ({ ...prev, [suggestion.id]: 'rejected' }));
    if (editingId === suggestion.id) {
      setEditingId(null);
    }
  };

  const activeResult = subTab === 'writing' ? writingResult : tailorResult;
  const isConfigured = status?.configured ?? false;

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="text-base font-semibold">AI Writing Assistant</h2>
          </div>
          {status && (
            <Badge variant="outline" className="text-[10px]">
              {status.quota.used_today} / {status.quota.daily_quota} today
            </Badge>
          )}
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Generate concise wording drafts grounded in your saved resume. Every change requires
          your review and approval — suggestions are never applied automatically and must be
          verified for factual accuracy.
        </p>
      </div>

      {/* Loading or Unconfigured Degraded Mode */}
      {statusLoading && !status && (
        <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
          Checking AI assistant availability…
        </div>
      )}

      {status && !isConfigured && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">AI assistant is currently unavailable</p>
            <p className="mt-0.5 text-[11px]">
              No AI provider credentials are configured on the server. All editing, templates,
              PDF compilation, export, and deterministic ATS checks remain fully functional.
            </p>
          </div>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex gap-1 border-b pb-2" role="tablist" aria-label="AI assistant workflows">
        <Button
          type="button"
          role="tab"
          aria-selected={subTab === 'writing'}
          size="sm"
          variant={subTab === 'writing' ? 'default' : 'ghost'}
          className="h-7 px-2.5 text-xs"
          onClick={() => {
            setSubTab('writing');
            setError(null);
            setDecisions({});
            setEditingId(null);
          }}
        >
          Writing Assist
        </Button>
        <Button
          type="button"
          role="tab"
          aria-selected={subTab === 'tailor'}
          size="sm"
          variant={subTab === 'tailor' ? 'default' : 'ghost'}
          className="h-7 px-2.5 text-xs"
          onClick={() => {
            setSubTab('tailor');
            setError(null);
            setDecisions({});
            setEditingId(null);
          }}
        >
          JD Tailoring
        </Button>
      </div>

      {/* Mode Input Card */}
      {subTab === 'writing' ? (
        <Card className="space-y-3 p-3.5">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <label htmlFor="ai-section-select" className="text-[11px] font-semibold">
                Section to improve
              </label>
              <select
                id="ai-section-select"
                value={targetSection}
                onChange={(e) => {
                  setTargetSection(e.target.value as AiTargetSection);
                  setEntryId('');
                }}
                className="mt-1 h-8 w-full rounded-md border border-input bg-background px-2 text-xs shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {SECTION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ai-goal-select" className="text-[11px] font-semibold">
                Improvement focus
              </label>
              <select
                id="ai-goal-select"
                value={goal}
                onChange={(e) => setGoal(e.target.value as AiWritingGoal)}
                className="mt-1 h-8 w-full rounded-md border border-input bg-background px-2 text-xs shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {GOAL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {entryOptions.length > 0 && (
            <div>
              <label htmlFor="ai-entry-select" className="text-[11px] font-semibold">
                Specific entry (optional)
              </label>
              <select
                id="ai-entry-select"
                value={entryId}
                onChange={(e) => setEntryId(e.target.value)}
                className="mt-1 h-8 w-full rounded-md border border-input bg-background px-2 text-xs shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">All entries in section</option>
                {entryOptions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="ai-context-input" className="text-[11px] font-semibold">
              Additional factual context (optional)
            </label>
            <textarea
              id="ai-context-input"
              value={userContext}
              onChange={(e) => setUserContext(e.target.value)}
              maxLength={1000}
              rows={2}
              placeholder="Share real details (e.g., team size or verified outcome) without pasting sensitive personal info."
              className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-xs shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <Button
            type="button"
            size="sm"
            disabled={submitting || !isConfigured}
            onClick={() => void handleGenerateWriting()}
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Generate Suggestions
          </Button>
        </Card>
      ) : (
        <Card className="space-y-3 p-3.5">
          <div>
            <label htmlFor="ai-jd-input" className="text-[11px] font-semibold">
              Target Job Description
            </label>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Reuses Resutex&apos;s deterministic ATS keyword check and proposes wording edits
              grounded strictly in your existing resume facts.
            </p>
            <textarea
              id="ai-jd-input"
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              maxLength={20000}
              rows={4}
              placeholder="Paste the job description responsibilities and requirements (min 20 characters)…"
              className="mt-1.5 w-full rounded-md border border-input bg-background px-3 py-2 text-xs leading-relaxed shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <span className="text-[11px] text-muted-foreground">
              {jobDescription.length.toLocaleString()} / 20,000 chars
            </span>
          </div>

          <Button
            type="button"
            size="sm"
            disabled={submitting || !isConfigured || jobDescription.trim().length < 20}
            onClick={() => void handleGenerateTailor()}
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Tailor Resume
          </Button>
        </Card>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
        >
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {actionNotice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionNotice}</span>
        </div>
      )}

      {/* Results */}
      {activeResult && (
        <div className="space-y-3">
          {activeResult.injection_signals_detected && (
            <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
              <strong>Security note:</strong> Untrusted input contained instruction-like text that
              was isolated as passive data. Review all output carefully.
            </div>
          )}

          {/* Phase 7 deterministic overlap in Tailor mode */}
          {subTab === 'tailor' && tailorResult && (
            <Card className="space-y-2 p-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold">Deterministic Keyword Overlap (ATS)</h3>
                <span className="text-xs font-semibold">
                  {tailorResult.deterministic_comparison.coverage_percent}% coverage
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {tailorResult.deterministic_comparison.exact_matches.map((t) => (
                  <Badge
                    key={t}
                    variant="outline"
                    className="border-emerald-200 bg-emerald-50 text-[10px] text-emerald-800"
                  >
                    {t}
                  </Badge>
                ))}
                {tailorResult.deterministic_comparison.missing_keywords.slice(0, 12).map((t) => (
                  <Badge
                    key={t}
                    variant="outline"
                    className="border-amber-200 bg-amber-50 text-[10px] text-amber-900"
                  >
                    gap: {t}
                  </Badge>
                ))}
              </div>
              {tailorResult.requirements_not_evidenced.length > 0 && (
                <div className="border-t pt-2">
                  <p className="text-[11px] font-medium text-foreground">
                    Requirements not evidenced in resume
                  </p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-muted-foreground">
                    {tailorResult.requirements_not_evidenced.map((req, idx) => (
                      <li key={idx}>{req}</li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          )}

          {/* Suggestions with Original vs Proposed Side-by-Side Diff */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold">
              Proposed Edits ({activeResult.suggestions.length})
            </h3>
            {activeResult.suggestions.length === 0 ? (
              <Card className="p-4 text-center text-xs text-muted-foreground">
                No factual wording changes were suggested. See clarifying questions below if
                additional details would strengthen your resume.
              </Card>
            ) : (
              activeResult.suggestions.map((suggestion) => {
                const decision = decisions[suggestion.id];
                const isEditing = editingId === suggestion.id;

                return (
                  <Card
                    key={suggestion.id}
                    className={cn(
                      'space-y-2.5 p-3',
                      decision === 'accepted' && 'border-emerald-300 bg-emerald-50/40',
                      decision === 'rejected' && 'opacity-60',
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground">
                        {suggestion.entry_label}
                      </span>
                      {decision === 'accepted' ? (
                        <Badge
                          variant="outline"
                          className="border-emerald-200 bg-emerald-50 text-[10px] text-emerald-700"
                        >
                          Applied
                        </Badge>
                      ) : decision === 'rejected' ? (
                        <Badge variant="outline" className="text-[10px]">
                          Rejected
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px]">
                          Pending review
                        </Badge>
                      )}
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      <div className="rounded-md border bg-muted/40 p-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Original
                        </p>
                        <p className="mt-1 whitespace-pre-wrap text-[11px] leading-relaxed text-foreground/85">
                          {suggestion.original_text || '(empty)'}
                        </p>
                      </div>
                      <div className="rounded-md border border-primary/30 bg-primary/5 p-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-primary">
                          Proposed
                        </p>
                        {isEditing ? (
                          <textarea
                            aria-label={`Edit proposed text for ${suggestion.entry_label}`}
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            rows={4}
                            className="mt-1 w-full rounded border border-input bg-background px-2 py-1 text-[11px] leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          />
                        ) : (
                          <p className="mt-1 whitespace-pre-wrap text-[11px] leading-relaxed text-foreground">
                            {suggestion.proposed_text}
                          </p>
                        )}
                      </div>
                    </div>

                    <p className="text-[11px] text-muted-foreground">
                      <strong>Why:</strong> {suggestion.rationale}
                    </p>

                    {suggestion.factual_warning && (
                      <div
                        role="alert"
                        className="flex items-start gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900"
                      >
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{suggestion.factual_warning}</span>
                      </div>
                    )}

                    {!decision && (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        {isEditing ? (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              className="h-7 px-2.5 text-xs"
                              onClick={() => handleAccept(suggestion, editDraft)}
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              Apply Edit
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 px-2.5 text-xs"
                              onClick={() => setEditingId(null)}
                            >
                              Cancel
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              className="h-7 px-2.5 text-xs"
                              onClick={() => handleAccept(suggestion, suggestion.proposed_text)}
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              Accept
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 px-2.5 text-xs"
                              onClick={() => {
                                setEditingId(suggestion.id);
                                setEditDraft(suggestion.proposed_text);
                              }}
                            >
                              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                              Edit &amp; Accept
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2.5 text-xs text-muted-foreground"
                              onClick={() => handleReject(suggestion)}
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                              Reject
                            </Button>
                          </>
                        )}
                      </div>
                    )}
                  </Card>
                );
              })
            )}
          </div>

          {/* Clarifying Questions */}
          {activeResult.clarifying_questions.length > 0 && (
            <Card className="space-y-1.5 p-3">
              <div className="flex items-center gap-1.5">
                <HelpCircle className="h-4 w-4 text-primary" aria-hidden="true" />
                <h3 className="text-xs font-semibold">Questions to strengthen your facts</h3>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Instead of guessing missing details, please provide real facts if you have them:
              </p>
              <ul className="list-disc space-y-1 pl-4 text-[11px] text-foreground/90">
                {activeResult.clarifying_questions.map((q, idx) => (
                  <li key={idx}>{q}</li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
