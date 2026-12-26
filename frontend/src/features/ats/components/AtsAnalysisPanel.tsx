import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSearch,
  FileText,
  Info,
  Loader2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  getLatestAtsAnalysis,
  runAtsAnalysis,
  type AtsAnalysisResponse,
  type AtsCategory,
  type AtsFinding,
  type AtsSeverity,
} from '@/features/ats/api';
import { SECTION_METADATA, type ResumeSectionKey } from '@/features/editor/sectionMeta';
import { cn } from '@/lib/utils';

const CATEGORY_LABELS: Record<AtsCategory, string> = {
  contact: 'Contact Details',
  structure: 'Structure & Sections',
  dates: 'Dates & Chronology',
  links: 'Links & URLs',
  duplicates: 'Duplicates',
  content_quality: 'Content Quality',
  job_description: 'Job Description Alignment',
  pdf_extraction: 'Compiled PDF Inspection',
};

const VALID_SECTIONS = new Set<string>(Object.keys(SECTION_METADATA));

interface AtsAnalysisPanelProps {
  resumeId: string;
  currentRevision: number;
  active: boolean;
  onNavigateSection: (section: ResumeSectionKey) => void;
  onOpenPdfPreview: () => void;
  onFlushBeforeAnalyze?: () => Promise<boolean>;
}

function severityMeta(severity: AtsSeverity) {
  switch (severity) {
    case 'critical':
      return {
        label: 'Critical',
        icon: XCircle,
        badgeClass: 'border-red-200 bg-red-50 text-red-700',
        borderClass: 'border-l-red-500',
      };
    case 'warning':
      return {
        label: 'Warning',
        icon: AlertTriangle,
        badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
        borderClass: 'border-l-amber-500',
      };
    default:
      return {
        label: 'Info',
        icon: Info,
        badgeClass: 'border-blue-200 bg-blue-50 text-blue-700',
        borderClass: 'border-l-blue-500',
      };
  }
}

function scoreColorClass(score: number): string {
  if (score >= 80) return 'text-emerald-700';
  if (score >= 60) return 'text-amber-700';
  return 'text-red-700';
}

export function AtsAnalysisPanel({
  resumeId,
  currentRevision,
  active,
  onNavigateSection,
  onOpenPdfPreview,
  onFlushBeforeAnalyze,
}: AtsAnalysisPanelProps) {
  const [analysis, setAnalysis] = useState<AtsAnalysisResponse | null>(null);
  const [loadingLatest, setLoadingLatest] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [jobDescription, setJobDescription] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | AtsSeverity>('all');
  const [showMethodology, setShowMethodology] = useState(false);

  const loadLatest = useCallback(async () => {
    setLoadingLatest(true);
    setError(null);
    try {
      const res = await getLatestAtsAnalysis(resumeId);
      setAnalysis(res.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load latest ATS analysis.');
    } finally {
      setLoadingLatest(false);
      setHasLoaded(true);
    }
  }, [resumeId]);

  useEffect(() => {
    if (active && !hasLoaded && !loadingLatest) {
      void loadLatest();
    }
  }, [active, hasLoaded, loadingLatest, loadLatest]);

  const handleRunAnalysis = async () => {
    setRunning(true);
    setError(null);
    try {
      if (onFlushBeforeAnalyze) {
        const flushed = await onFlushBeforeAnalyze();
        if (!flushed) {
          setError('Save or fix validation errors before running ATS analysis.');
          return;
        }
      }
      const trimmedJd = jobDescription.trim();
      const result = await runAtsAnalysis(resumeId, {
        job_description: trimmedJd.length > 0 ? trimmedJd : null,
        include_pdf: true,
      });
      setAnalysis(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run ATS analysis.');
    } finally {
      setRunning(false);
    }
  };

  const isStale = analysis !== null && analysis.resume_revision !== currentRevision;

  const filteredFindings = useMemo(() => {
    if (!analysis) return [];
    if (severityFilter === 'all') return analysis.findings;
    return analysis.findings.filter((item) => item.severity === severityFilter);
  }, [analysis, severityFilter]);

  const groupedFindings = useMemo(() => {
    const groups = new Map<AtsCategory, AtsFinding[]>();
    for (const item of filteredFindings) {
      const existing = groups.get(item.category);
      if (existing) {
        existing.push(item);
      } else {
        groups.set(item.category, [item]);
      }
    }
    return Array.from(groups.entries());
  }, [filteredFindings]);

  const jd = analysis?.job_description_comparison ?? null;
  const pdf = analysis?.pdf_inspection ?? null;

  return (
    <div className="flex flex-col gap-4">
      {/* Header & Honest Disclaimer */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="text-base font-semibold">ATS Check &amp; Validation</h2>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => void handleRunAnalysis()}
            disabled={running}
          >
            {running ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {analysis ? 'Re-analyze' : 'Run ATS Check'}
          </Button>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Deterministic, read-only validation of your saved resume content and compiled PDF.
          This is <strong>not</strong> a proprietary ATS vendor score or hiring probability, and
          it never modifies your resume automatically.
        </p>
      </div>

      {/* Job Description Input */}
      <Card className="p-3.5">
        <label htmlFor="ats-jd-input" className="text-xs font-semibold text-foreground">
          Optional Job Description Comparison
        </label>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Paste a target job description to compare exact matches, related terms, and reviewable
          keyword gaps without inventing skills or stuffing keywords.
        </p>
        <textarea
          id="ats-jd-input"
          value={jobDescription}
          onChange={(e) => setJobDescription(e.target.value)}
          maxLength={30000}
          rows={4}
          placeholder="Paste job responsibilities, required skills, and qualifications here…"
          className="mt-2 w-full rounded-md border border-input bg-background px-3 py-2 text-xs leading-relaxed shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
          <span>{jobDescription.length.toLocaleString()} / 30,000 chars</span>
          {jobDescription.trim().length > 0 && (
            <button
              type="button"
              className="underline hover:text-foreground"
              onClick={() => setJobDescription('')}
            >
              Clear JD
            </button>
          )}
        </div>
      </Card>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
        >
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {loadingLatest && !analysis && (
        <div className="flex items-center gap-2 py-8 text-xs text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
          Loading latest analysis report…
        </div>
      )}

      {!loadingLatest && !analysis && !error && (
        <Card className="border-dashed p-6 text-center">
          <FileSearch className="mx-auto h-7 w-7 text-muted-foreground" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium">No ATS report yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Run a deterministic check against revision {currentRevision} to inspect contact info,
            dates, structure, bullet clarity, PDF extraction, and optional JD alignment.
          </p>
        </Card>
      )}

      {analysis && (
        <>
          {isStale && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
            >
              <span className="flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                Report is from revision {analysis.resume_revision}. Current saved revision is{' '}
                {currentRevision}.
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 bg-background text-xs"
                onClick={() => void handleRunAnalysis()}
                disabled={running}
              >
                Re-analyze now
              </Button>
            </div>
          )}

          {/* Dimension Scores (explicitly separate) */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <Card className="p-3">
              <p className="text-[11px] font-medium text-muted-foreground">Structure &amp; Format</p>
              <p className={cn('mt-1 text-2xl font-bold', scoreColorClass(analysis.structural_score))}>
                {analysis.structural_score}
                <span className="text-xs font-normal text-muted-foreground">/100</span>
              </p>
            </Card>
            <Card className="p-3">
              <p className="text-[11px] font-medium text-muted-foreground">Content Quality</p>
              <p
                className={cn(
                  'mt-1 text-2xl font-bold',
                  scoreColorClass(analysis.content_quality_score),
                )}
              >
                {analysis.content_quality_score}
                <span className="text-xs font-normal text-muted-foreground">/100</span>
              </p>
            </Card>
            <Card className="col-span-2 p-3 sm:col-span-1">
              <p className="text-[11px] font-medium text-muted-foreground">
                {analysis.jd_relevance_score !== null ? 'JD Alignment' : 'Readiness Index'}
              </p>
              {analysis.jd_relevance_score !== null ? (
                <p
                  className={cn(
                    'mt-1 text-2xl font-bold',
                    scoreColorClass(analysis.jd_relevance_score),
                  )}
                >
                  {analysis.jd_relevance_score}
                  <span className="text-xs font-normal text-muted-foreground">%</span>
                </p>
              ) : (
                <p className={cn('mt-1 text-2xl font-bold', scoreColorClass(analysis.overall_index))}>
                  {analysis.overall_index}
                  <span className="text-xs font-normal text-muted-foreground">/100</span>
                </p>
              )}
            </Card>
          </div>

          {/* Expandable Methodology & Limitations */}
          <Card className="p-3">
            <button
              type="button"
              className="flex w-full items-center justify-between text-left text-xs font-medium text-foreground"
              aria-expanded={showMethodology}
              onClick={() => setShowMethodology((prev) => !prev)}
            >
              <span>
                Overall readiness index: {analysis.overall_index}/100 · Engine v
                {analysis.methodology.engine_version} (Formula &amp; limitations)
              </span>
              {showMethodology ? (
                <ChevronUp className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              )}
            </button>
            {showMethodology && (
              <div className="mt-2.5 space-y-2 border-t pt-2.5 text-[11px] leading-relaxed text-muted-foreground">
                <p className="font-medium text-foreground">{analysis.methodology.disclaimer}</p>
                <p>
                  <strong>Formula:</strong> {analysis.methodology.formula}
                </p>
                <ul className="list-disc space-y-1 pl-4">
                  {analysis.methodology.limitations.map((lim, idx) => (
                    <li key={idx}>{lim}</li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          {/* Compiled PDF Inspection Summary */}
          {pdf && (
            <Card className="p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
                  <h3 className="text-xs font-semibold">Compiled PDF Inspection</h3>
                </div>
                <Badge
                  variant="outline"
                  className={cn(
                    'text-[10px]',
                    pdf.status === 'analyzed'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : pdf.status === 'stale_pdf_analyzed'
                        ? 'border-amber-200 bg-amber-50 text-amber-800'
                        : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200',
                  )}
                >
                  {pdf.status === 'analyzed'
                    ? 'Current PDF analyzed'
                    : pdf.status === 'stale_pdf_analyzed'
                      ? `Older PDF (rev ${pdf.rendered_revision})`
                      : pdf.status === 'extraction_failed'
                        ? 'Extraction failed'
                        : 'No PDF compiled yet'}
                </Badge>
              </div>

              {(pdf.page_count !== null || pdf.word_count !== null) && (
                <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
                  {pdf.page_count !== null && <span>Pages: {pdf.page_count}</span>}
                  {pdf.word_count !== null && <span>Words: {pdf.word_count}</span>}
                  <span>Embedded fonts: {pdf.fonts_embedded.length}</span>
                  <span>
                    Multi-column risk:{' '}
                    <strong className={pdf.multi_column_risk ? 'text-amber-700' : 'text-emerald-700'}>
                      {pdf.multi_column_risk ? 'Yes' : 'Low'}
                    </strong>
                  </span>
                </div>
              )}

              {pdf.notes.length > 0 && (
                <ul className="mt-2 space-y-1 text-[11px] text-muted-foreground">
                  {pdf.notes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              )}

              {(pdf.status === 'not_available' || pdf.status === 'stale_pdf_analyzed') && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-2.5 h-7 text-xs"
                  onClick={onOpenPdfPreview}
                >
                  Open Compiled PDF tab
                </Button>
              )}
            </Card>
          )}

          {/* Job Description Comparison Results */}
          {jd && (
            <Card className="space-y-3 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold">Job Description Keyword Review</h3>
                <span className="text-xs font-semibold text-foreground">
                  {jd.coverage_percent}% weighted term coverage
                </span>
              </div>
              <p className="rounded-md bg-muted/60 px-2.5 py-1.5 text-[11px] text-muted-foreground">
                {jd.guidance_note}
              </p>

              <div className="space-y-2">
                <div>
                  <p className="text-[11px] font-medium text-emerald-700">
                    Exact matches ({jd.exact_matches.length})
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {jd.exact_matches.length > 0 ? (
                      jd.exact_matches.map((term) => (
                        <Badge
                          key={term}
                          variant="outline"
                          className="border-emerald-200 bg-emerald-50 text-[10px] text-emerald-800"
                        >
                          {term}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-[11px] text-muted-foreground">None detected</span>
                    )}
                  </div>
                </div>

                {jd.related_matches.length > 0 && (
                  <div>
                    <p className="text-[11px] font-medium text-blue-700">
                      Related terminology ({jd.related_matches.length})
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {jd.related_matches.map((rel) => (
                        <Badge
                          key={`${rel.jd_term}-${rel.matched_term}`}
                          variant="outline"
                          className="border-blue-200 bg-blue-50 text-[10px] text-blue-800"
                          title={rel.relationship}
                        >
                          {rel.jd_term} ≈ {rel.matched_term}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <p className="text-[11px] font-medium text-amber-800">
                    Reviewable missing terms ({jd.missing_keywords.length})
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {jd.missing_keywords.length > 0 ? (
                      jd.missing_keywords.map((term) => (
                        <Badge
                          key={term}
                          variant="outline"
                          className="border-amber-200 bg-amber-50 text-[10px] text-amber-900"
                        >
                          {term}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-[11px] text-emerald-700">
                        All extracted terms represented.
                      </span>
                    )}
                  </div>
                </div>

                {jd.qualification_notes.length > 0 && (
                  <div className="border-t pt-2">
                    <p className="text-[11px] font-medium text-foreground">Qualification notes</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-muted-foreground">
                      {jd.qualification_notes.map((note, idx) => (
                        <li key={idx}>{note}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* Findings Filter + Grouped Findings */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold">
              Findings ({analysis.findings.length})
            </h3>
            <div className="flex flex-wrap gap-1" role="group" aria-label="Filter findings by severity">
              {(
                [
                  { id: 'all', label: `All (${analysis.findings.length})` },
                  { id: 'critical', label: `Critical (${analysis.critical_count})` },
                  { id: 'warning', label: `Warning (${analysis.warning_count})` },
                  { id: 'info', label: `Info (${analysis.info_count})` },
                ] as const
              ).map((opt) => (
                <Button
                  key={opt.id}
                  type="button"
                  size="sm"
                  variant={severityFilter === opt.id ? 'default' : 'outline'}
                  className="h-6 px-2 text-[11px]"
                  onClick={() => setSeverityFilter(opt.id)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          </div>

          {groupedFindings.length === 0 ? (
            <Card className="p-5 text-center text-xs text-muted-foreground">
              <CheckCircle2 className="mx-auto mb-1.5 h-5 w-5 text-emerald-600" aria-hidden="true" />
              No findings match this filter.
            </Card>
          ) : (
            <div className="space-y-3">
              {groupedFindings.map(([category, items]) => (
                <div key={category} className="space-y-2">
                  <h4 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {CATEGORY_LABELS[category]} ({items.length})
                  </h4>
                  {items.map((finding) => {
                    const meta = severityMeta(finding.severity);
                    const Icon = meta.icon;
                    const canJump =
                      finding.section !== null && VALID_SECTIONS.has(finding.section);
                    const sectionLabel = canJump
                      ? SECTION_METADATA[finding.section as ResumeSectionKey].shortLabel
                      : null;

                    return (
                      <Card
                        key={finding.id}
                        className={cn('border-l-4 p-3', meta.borderClass)}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-start gap-2">
                            <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground/70" aria-hidden="true" />
                            <p className="text-xs font-semibold text-foreground">{finding.title}</p>
                          </div>
                          <Badge variant="outline" className={cn('text-[10px]', meta.badgeClass)}>
                            {meta.label}
                          </Badge>
                        </div>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
                          {finding.explanation}
                        </p>
                        {finding.evidence && (
                          <p className="mt-1.5 rounded bg-muted/70 px-2 py-1 font-mono text-[10px] text-foreground/80">
                            {finding.evidence}
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <p className="text-[11px] text-foreground/90">
                            <strong>Suggestion:</strong> {finding.suggestion}
                          </p>
                          {canJump && sectionLabel && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-6 px-2 text-[11px] text-primary"
                              onClick={() =>
                                onNavigateSection(finding.section as ResumeSectionKey)
                              }
                            >
                              Go to {sectionLabel}
                              <ArrowRight className="h-3 w-3" aria-hidden="true" />
                            </Button>
                          )}
                        </div>
                      </Card>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
