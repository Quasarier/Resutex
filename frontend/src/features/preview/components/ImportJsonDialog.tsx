import { useState, type ChangeEvent } from 'react';
import { FileJson, Loader2, Upload, XCircle } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { importResumeJsonNew, importResumeJsonReplace } from '@/features/preview/api';
import type { ResumeDetail } from '@/features/resumes/api';
import { resumeDocumentV1Schema } from '@/schemas/resume';

const MAX_IMPORT_BYTES = 512 * 1024;

interface ParsedPreview {
  rawDocument: Record<string, unknown>;
  schemaVersion: string;
  templateId: string;
  fullName: string;
  inferredTitle: string;
  sectionCounts: Array<{ label: string; count: number }>;
}

interface ImportJsonDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentResumeId?: string;
  currentRevision?: number;
  onImportedReplace?: (detail: ResumeDetail) => void;
  onImportedNew?: (detail: ResumeDetail) => void;
}

function parseAndValidateJson(rawText: string): ParsedPreview {
  if (new Blob([rawText]).size > MAX_IMPORT_BYTES) {
    throw new Error('JSON file exceeds the 512 KB maximum allowed size.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Invalid JSON syntax. Please check the file contents.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Imported JSON must be an object.');
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.exportFormat !== undefined && obj.exportFormat !== 'resutex.resume.export.v1') {
    throw new Error(`Unsupported export format: ${String(obj.exportFormat)}.`);
  }

  if (obj.schemaVersion !== '1.0.0') {
    throw new Error(
      `Incompatible schemaVersion (${String(obj.schemaVersion ?? 'missing')}). Expected "1.0.0".`,
    );
  }

  const validated = resumeDocumentV1Schema.safeParse({
    schemaVersion: obj.schemaVersion,
    content: obj.content,
    design: obj.design,
  });
  if (!validated.success) {
    const firstIssue = validated.error.issues[0];
    const path = firstIssue?.path.join('.') || 'document';
    throw new Error(`Schema validation failed at ${path}: ${firstIssue?.message ?? 'invalid'}`);
  }

  const { content, design } = validated.data;
  const meta = obj.metadata as { title?: unknown } | undefined;
  const inferredTitle =
    (typeof meta?.title === 'string' && meta.title.trim()) ||
    (content.personalInfo.fullName.trim()
      ? `${content.personalInfo.fullName.trim()} Resume`
      : 'Imported Resume');

  const sectionCounts = [
    { label: 'Work Experience', count: content.workExperience.length },
    { label: 'Education', count: content.education.length },
    { label: 'Projects', count: content.projects.length },
    { label: 'Skills Groups', count: content.skills.length },
    { label: 'Internships', count: content.internships.length },
    { label: 'Certifications', count: content.certifications.length },
    { label: 'Publications', count: content.publications.length },
    { label: 'Achievements', count: content.achievements.length },
    { label: 'Languages', count: content.languages.length },
    { label: 'Custom Sections', count: content.customSections.length },
  ].filter((item) => item.count > 0);

  return {
    rawDocument: obj,
    schemaVersion: validated.data.schemaVersion,
    templateId: design.templateId,
    fullName: content.personalInfo.fullName.trim() || 'Unnamed candidate',
    inferredTitle,
    sectionCounts,
  };
}

export function ImportJsonDialog({
  open,
  onOpenChange,
  currentResumeId,
  currentRevision,
  onImportedReplace,
  onImportedNew,
}: ImportJsonDialogProps) {
  const [rawText, setRawText] = useState('');
  const [preview, setPreview] = useState<ParsedPreview | null>(null);
  const [titleOverride, setTitleOverride] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const resetState = () => {
    setRawText('');
    setPreview(null);
    setTitleOverride('');
    setError(null);
    setBusy(false);
  };

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen) resetState();
    onOpenChange(nextOpen);
  };

  const validateText = (text: string) => {
    setRawText(text);
    if (!text.trim()) {
      setPreview(null);
      setError(null);
      return;
    }
    try {
      const parsed = parseAndValidateJson(text);
      setPreview(parsed);
      setTitleOverride(parsed.inferredTitle);
      setError(null);
    } catch (err) {
      setPreview(null);
      setError(err instanceof Error ? err.message : 'Unable to validate imported JSON.');
    }
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setPreview(null);
      setError('JSON file exceeds the 512 KB maximum allowed size.');
      return;
    }
    const text = await file.text();
    validateText(text);
  };

  const handleReplace = async () => {
    if (!preview || !currentResumeId) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await importResumeJsonReplace(currentResumeId, {
        document: preview.rawDocument,
        expected_revision: currentRevision,
      });
      onImportedReplace?.(updated);
      handleClose(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to replace resume content.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportNew = async () => {
    if (!preview) return;
    setBusy(true);
    setError(null);
    try {
      const created = await importResumeJsonNew({
        document: preview.rawDocument,
        title: titleOverride.trim() || preview.inferredTitle,
      });
      onImportedNew?.(created);
      handleClose(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import resume as new.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileJson className="h-5 w-5 text-primary" aria-hidden="true" />
            Import Resume JSON
          </DialogTitle>
          <DialogDescription>
            Upload a Resutex export or canonical `resume.v1` JSON file (max 512 KB). Content is
            strictly validated before applying.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Choose .json file
              <input
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleFileChange(e)}
                className="sr-only"
                aria-label="Upload resume JSON file"
              />
            </label>
          </div>

          <textarea
            aria-label="Resume JSON payload"
            rows={5}
            value={rawText}
            onChange={(e) => validateText(e.target.value)}
            placeholder='{"schemaVersion": "1.0.0", "content": { ... }, "design": { ... }}'
            className="w-full rounded-md border border-input bg-card p-2.5 font-mono text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
            >
              <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {preview && (
            <div className="space-y-2 rounded-md border border-emerald-200 bg-emerald-50/60 p-3 text-xs dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-emerald-900 dark:text-emerald-200">Ready to import</span>
                <div className="flex gap-1.5">
                  <Badge variant="outline">Schema v{preview.schemaVersion}</Badge>
                  <Badge variant="secondary">{preview.templateId}</Badge>
                </div>
              </div>
              <p className="text-emerald-900 dark:text-emerald-100">
                Candidate: <strong>{preview.fullName}</strong>
              </p>
              {preview.sectionCounts.length > 0 && (
                <p className="text-emerald-800 dark:text-emerald-200">
                  Sections:{' '}
                  {preview.sectionCounts.map((s) => `${s.label} (${s.count})`).join(', ')}
                </p>
              )}
              <div className="pt-1">
                <label className="mb-1 block font-medium text-emerald-900 dark:text-emerald-200">
                  Title (when importing as new)
                </label>
                <Input
                  value={titleOverride}
                  onChange={(e) => setTitleOverride(e.target.value)}
                  className="h-8 bg-background text-xs"
                />
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
          <Button type="button" variant="ghost" size="sm" onClick={() => handleClose(false)}>
            Cancel
          </Button>
          <div className="flex flex-wrap gap-2">
            {currentResumeId && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!preview || busy}
                onClick={() => void handleReplace()}
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                Replace current
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              disabled={!preview || busy}
              onClick={() => void handleImportNew()}
            >
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              Import as new
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
