import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Eye,
  FileJson,
  History,
  LayoutGrid,
  Loader2,
  MoreHorizontal,
  Palette,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { FormProvider, useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { DeleteResumeDialog } from '@/features/dashboard/DeleteResumeDialog';
import { formatRelativeDate } from '@/features/dashboard/format';
import type { AiSuggestion } from '@/features/ai/api';
import { applyAiSuggestionToContent } from '@/features/ai/applySuggestion';
import { ConflictResolutionDialog } from '@/features/editor/components/ConflictResolutionDialog';
import { SectionNav } from '@/features/editor/components/SectionNav';
import { exportResumeJson, triggerBlobDownload } from '@/features/preview/api';
import {
  PreviewWorkspacePane,
  type PreviewMode,
} from '@/features/preview/components/PreviewWorkspacePane';
import { useResumeRender } from '@/features/preview/hooks/useResumeRender';
import { editorContentSchema, type EditorContentValues } from '@/features/editor/editorSchema';
import { useResumeAutosave } from '@/features/editor/hooks/useResumeAutosave';
import {
  normalizeSectionOrder,
  type OrderableSectionKey,
  type ResumeSectionKey,
} from '@/features/editor/sectionMeta';
import { SectionEditorPanel } from '@/features/editor/sections/SectionEditorPanel';
import type { TemplateMetadata } from '@/features/templates/api';

const AiAssistantPanel = lazy(() =>
  import('@/features/ai/components/AiAssistantPanel').then((m) => ({
    default: m.AiAssistantPanel,
  })),
);
const AtsAnalysisPanel = lazy(() =>
  import('@/features/ats/components/AtsAnalysisPanel').then((m) => ({
    default: m.AtsAnalysisPanel,
  })),
);
const DesignCustomizationPanel = lazy(() =>
  import('@/features/templates/components/DesignCustomizationPanel').then((m) => ({
    default: m.DesignCustomizationPanel,
  })),
);
const TemplateGalleryDialog = lazy(() =>
  import('@/features/templates/components/TemplateGalleryDialog').then((m) => ({
    default: m.TemplateGalleryDialog,
  })),
);
const ImportJsonDialog = lazy(() =>
  import('@/features/preview/components/ImportJsonDialog').then((m) => ({
    default: m.ImportJsonDialog,
  })),
);
const VersionHistoryDialog = lazy(() =>
  import('@/features/editor/components/VersionHistoryDialog').then((m) => ({
    default: m.VersionHistoryDialog,
  })),
);

function PanelLoadingFallback() {
  return (
    <div role="status" className="flex items-center gap-2 py-8 text-xs text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
      Loading panel…
    </div>
  );
}

const EDITOR_MODES: ReadonlyArray<'content' | 'design' | 'ats' | 'ai'> = [
  'content',
  'design',
  'ats',
  'ai',
];
import {
  applyTemplateSelection,
  findTemplateMeta,
  normalizeFullDesign,
} from '@/features/templates/designTokens';
import {
  getResume,
  type ResumeDetail,
  type ResumeStatus,
} from '@/features/resumes/api';
import { resumeKeys, useDuplicateResume, useResume } from '@/features/resumes/hooks';
import type { ResumeDesign } from '@/schemas/resume';
import { cn } from '@/lib/utils';

interface ResumeEditorWorkspaceProps {
  initialResume: ResumeDetail;
  debounceMs?: number;
}

export function ResumeEditorWorkspace({
  initialResume,
  debounceMs = 800,
}: ResumeEditorWorkspaceProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const duplicateMutation = useDuplicateResume();

  const [title, setTitle] = useState(initialResume.title);
  const [status, setStatus] = useState<ResumeStatus>(initialResume.status);
  const [design, setDesign] = useState<ResumeDesign>(() =>
    normalizeFullDesign(initialResume.design),
  );
  const [versionCount, setVersionCount] = useState(initialResume.version_count);
  const [activeSection, setActiveSection] = useState<ResumeSectionKey>('personalInfo');
  const [editorMode, setEditorMode] = useState<'content' | 'design' | 'ats' | 'ai'>('content');
  const [mobilePane, setMobilePane] = useState<'edit' | 'preview'>('edit');
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState<PreviewMode>('draft');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [conflictBusy, setConflictBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const methods = useForm<EditorContentValues>({
    resolver: zodResolver(editorContentSchema),
    mode: 'onChange',
    defaultValues: initialResume.content,
  });

  const watchedContent = methods.watch();

  // Keep latest metadata accessible inside RHF subscription callbacks without re-subscribing.
  const metaRef = useRef({ title, status, design });
  metaRef.current = { title, status, design };

  const handleServerSynced = useCallback(
    (detail: ResumeDetail) => {
      setVersionCount(detail.version_count);
      queryClient.setQueryData(resumeKeys.detail(detail.id), detail);
      void queryClient.invalidateQueries({ queryKey: ['resumes', 'list'] });
    },
    [queryClient],
  );

  const autosave = useResumeAutosave({
    resumeId: initialResume.id,
    initialRevision: initialResume.revision,
    initialUpdatedAt: initialResume.updated_at,
    debounceMs,
    onServerSynced: handleServerSynced,
  });

  const renderState = useResumeRender({
    resumeId: initialResume.id,
    currentRevision: autosave.revision,
    autosaveSaved: autosave.saveStatus === 'saved',
    enabled: previewMode === 'pdf',
  });

  const isContentValid = useCallback((content: EditorContentValues): boolean => {
    return editorContentSchema.safeParse(content).success;
  }, []);

  // Trigger debounced autosave whenever any resume content field changes.
  useEffect(() => {
    const subscription = methods.watch((value) => {
      const candidate = value as EditorContentValues;
      const valid = isContentValid(candidate);
      if (!valid) {
        void methods.trigger();
      }
      autosave.scheduleSave(
        {
          title: metaRef.current.title.trim() || 'Untitled Resume',
          status: metaRef.current.status,
          content: candidate,
          design: metaRef.current.design,
        },
        valid,
      );
    });
    return () => subscription.unsubscribe();
  }, [autosave, isContentValid, methods]);

  const queueMetaSave = (nextTitle: string, nextStatus: ResumeStatus, nextDesign: ResumeDesign) => {
    const currentContent = methods.getValues();
    const valid = isContentValid(currentContent) && nextTitle.trim().length > 0;
    autosave.scheduleSave(
      {
        title: nextTitle.trim() || 'Untitled Resume',
        status: nextStatus,
        content: currentContent,
        design: nextDesign,
      },
      valid,
    );
  };

  const handleTitleChange = (nextTitle: string) => {
    setTitle(nextTitle);
    queueMetaSave(nextTitle, status, design);
  };

  const handleStatusChange = (nextStatus: ResumeStatus) => {
    setStatus(nextStatus);
    queueMetaSave(title, nextStatus, design);
  };

  const handleReorderSections = (fromIndex: number, toIndex: number) => {
    const currentOrder = normalizeSectionOrder(design.sectionOrder);
    if (toIndex < 0 || toIndex >= currentOrder.length || fromIndex === toIndex) return;
    const nextOrder = [...currentOrder];
    const [moved] = nextOrder.splice(fromIndex, 1);
    if (!moved) return;
    nextOrder.splice(toIndex, 0, moved);
    const nextDesign: ResumeDesign = { ...design, sectionOrder: nextOrder };
    setDesign(nextDesign);
    queueMetaSave(title, status, nextDesign);
  };

  const handleToggleSectionVisibility = (sectionKey: ResumeSectionKey) => {
    if (sectionKey === 'personalInfo') return;
    const hidden = new Set(design.hiddenSections ?? []);
    if (hidden.has(sectionKey)) {
      hidden.delete(sectionKey);
    } else {
      hidden.add(sectionKey);
    }
    const nextDesign: ResumeDesign = { ...design, hiddenSections: Array.from(hidden) };
    setDesign(nextDesign);
    queueMetaSave(title, status, nextDesign);
  };

  const applyServerSnapshot = useCallback(
    (detail: ResumeDetail) => {
      setTitle(detail.title);
      setStatus(detail.status);
      const normalized = normalizeFullDesign(detail.design);
      setDesign(normalized);
      setVersionCount(detail.version_count);
      methods.reset(detail.content);
      autosave.syncFromExternal(detail);
      queryClient.setQueryData(resumeKeys.detail(detail.id), detail);
      void queryClient.invalidateQueries({ queryKey: resumeKeys.versions(detail.id) });
      void queryClient.invalidateQueries({ queryKey: ['resumes', 'list'] });
    },
    [autosave, methods, queryClient],
  );

  const handleReloadLatest = async () => {
    setConflictBusy(true);
    setActionError(null);
    try {
      const latest = await getResume(initialResume.id);
      applyServerSnapshot(latest);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to reload latest resume.');
    } finally {
      setConflictBusy(false);
    }
  };

  const handleKeepMyEdits = async () => {
    setConflictBusy(true);
    setActionError(null);
    try {
      await autosave.overwriteConflict();
    } finally {
      setConflictBusy(false);
    }
  };

  const handleDesignChange = (nextDesign: ResumeDesign) => {
    setDesign(nextDesign);
    queueMetaSave(title, status, nextDesign);
  };

  const handleSelectTemplate = (template: TemplateMetadata) => {
    const nextDesign = applyTemplateSelection(design, template, {
      preserveSectionConfig: true,
    });
    handleDesignChange(nextDesign);
  };

  const handleResetDesignDefaults = () => {
    const activeMeta = findTemplateMeta(design.templateId);
    const resetDesign = applyTemplateSelection(design, activeMeta, {
      preserveSectionConfig: true,
    });
    handleDesignChange(resetDesign);
  };

  const handleApplyAiSuggestion = (
    suggestion: AiSuggestion,
    finalText: string,
  ): { ok: boolean; error: string | null } => {
    const currentContent = methods.getValues();
    const result = applyAiSuggestionToContent(currentContent, suggestion, finalText);
    if (!result.nextContent) {
      return { ok: false, error: result.error ?? 'Unable to apply suggestion.' };
    }
    methods.reset(result.nextContent);
    autosave.scheduleSave(
      {
        title: metaRef.current.title.trim() || 'Untitled Resume',
        status: metaRef.current.status,
        content: result.nextContent,
        design: metaRef.current.design,
      },
      true,
    );
    return { ok: true, error: null };
  };

  const handleManualSave = async () => {
    const valid = await methods.trigger();
    const currentContent = methods.getValues();
    if (!valid || title.trim().length === 0) {
      return;
    }
    await autosave.saveNow({
      title: title.trim(),
      status,
      content: currentContent,
      design,
    });
  };

  const flushPendingChanges = async (): Promise<boolean> => {
    if (!autosave.isDirty() && autosave.saveStatus === 'saved') {
      return true;
    }
    const valid = await methods.trigger();
    if (!valid || title.trim().length === 0) {
      return false;
    }
    return autosave.saveNow({
      title: title.trim(),
      status,
      content: methods.getValues(),
      design,
    });
  };

  const handleDuplicate = async () => {
    setActionError(null);
    try {
      const copy = await duplicateMutation.mutateAsync(initialResume.id);
      navigate(`/resumes/${copy.id}`);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to duplicate resume.');
    }
  };

  const handleExportJson = async () => {
    setActionError(null);
    try {
      const envelope = await exportResumeJson(initialResume.id);
      const safeName = (title.trim() || 'Resume').replace(/[^A-Za-z0-9._-]+/g, '_');
      const blob = new Blob([JSON.stringify(envelope, null, 2)], {
        type: 'application/json',
      });
      triggerBlobDownload(blob, `${safeName}.json`);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to export resume JSON.');
    }
  };

  const handleDownloadPdfAction = async () => {
    setActionError(null);
    if (previewMode !== 'pdf') {
      setPreviewMode('pdf');
    }
    await renderState.downloadPdf();
  };

  const errorSections = useMemo(() => {
    const errs = methods.formState.errors;
    const map: Partial<Record<ResumeSectionKey, boolean>> = {};
    (Object.keys(errs) as ResumeSectionKey[]).forEach((key) => {
      if (errs[key]) map[key] = true;
    });
    return map;
  }, [methods.formState.errors]);

  const sectionOrder = normalizeSectionOrder(design.sectionOrder);
  const hiddenSections = design.hiddenSections ?? [];

  const renderSaveIndicator = () => {
    switch (autosave.saveStatus) {
      case 'saving':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden="true" />
            Saving…
          </span>
        );
      case 'dirty':
        return <span className="text-xs font-medium text-amber-700">Unsaved changes</span>;
      case 'invalid':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-destructive">
            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Fix validation errors
          </span>
        );
      case 'error':
        return (
          <span className="inline-flex items-center gap-2 text-xs font-medium text-destructive">
            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Save failed
            <button
              type="button"
              onClick={() => void autosave.retrySave()}
              className="underline hover:opacity-80"
            >
              Retry
            </button>
          </span>
        );
      case 'conflict':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            Conflict (v{autosave.conflictInfo?.currentRevision})
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Saved {autosave.lastSavedAt ? `· ${formatRelativeDate(autosave.lastSavedAt)}` : ''}
          </span>
        );
    }
  };

  return (
    <FormProvider {...methods}>
      <div className="flex flex-col gap-4">
        {/* Editor Header Bar */}
        <div className="flex flex-col gap-3 rounded-lg border bg-card p-3 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <Button asChild variant="ghost" size="sm" className="shrink-0">
                <Link to="/dashboard">
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Dashboard</span>
                </Link>
              </Button>
              <Input
                aria-label="Resume title"
                value={title}
                onChange={(event) => handleTitleChange(event.target.value)}
                className="h-8 max-w-xs font-semibold"
              />
              <select
                aria-label="Resume status"
                value={status}
                onChange={(event) => handleStatusChange(event.target.value as ResumeStatus)}
                className="h-8 rounded-md border border-input bg-card px-2 text-xs font-medium shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="draft">Draft</option>
                <option value="active">Active</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="mr-1" aria-live="polite">
                {renderSaveIndicator()}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleManualSave()}
                disabled={autosave.saveStatus === 'saving'}
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Save
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setGalleryOpen(true)}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                Templates
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setVersionsOpen(true)}
              >
                <History className="h-3.5 w-3.5" aria-hidden="true" />
                Versions ({versionCount})
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="outline" size="sm">
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Export
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => void handleDownloadPdfAction()}>
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Download PDF
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void handleExportJson()}>
                    <FileJson className="h-4 w-4" aria-hidden="true" />
                    Export JSON
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => setImportOpen(true)}>
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    Import JSON
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0"
                    aria-label="More resume actions"
                  >
                    <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => void handleReloadLatest()}>
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    Reload from server
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void handleDuplicate()}>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    Duplicate resume
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => setDeleteOpen(true)}
                    className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Delete resume
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-3">
              <div
                className="flex gap-1"
                role="tablist"
                aria-label="Editor workspace mode"
                onKeyDown={(event) => {
                  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
                  event.preventDefault();
                  const currentIndex = EDITOR_MODES.indexOf(editorMode);
                  const delta = event.key === 'ArrowRight' ? 1 : -1;
                  const nextMode =
                    EDITOR_MODES[(currentIndex + delta + EDITOR_MODES.length) % EDITOR_MODES.length]!;
                  setEditorMode(nextMode);
                  setMobilePane('edit');
                }}
              >
                <Button
                  type="button"
                  role="tab"
                  aria-selected={editorMode === 'content'}
                  size="sm"
                  variant={editorMode === 'content' ? 'default' : 'ghost'}
                  className="h-7 px-2.5 text-xs"
                  onClick={() => {
                    setEditorMode('content');
                    setMobilePane('edit');
                  }}
                >
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  Content
                </Button>
                <Button
                  type="button"
                  role="tab"
                  aria-selected={editorMode === 'design'}
                  size="sm"
                  variant={editorMode === 'design' ? 'default' : 'ghost'}
                  className="h-7 px-2.5 text-xs"
                  onClick={() => {
                    setEditorMode('design');
                    setMobilePane('edit');
                  }}
                >
                  <Palette className="h-3.5 w-3.5" aria-hidden="true" />
                  Design
                </Button>
                <Button
                  type="button"
                  role="tab"
                  aria-selected={editorMode === 'ats'}
                  size="sm"
                  variant={editorMode === 'ats' ? 'default' : 'ghost'}
                  className="h-7 px-2.5 text-xs"
                  onClick={() => {
                    setEditorMode('ats');
                    setMobilePane('edit');
                  }}
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  ATS Check
                </Button>
                <Button
                  type="button"
                  role="tab"
                  aria-selected={editorMode === 'ai'}
                  size="sm"
                  variant={editorMode === 'ai' ? 'default' : 'ghost'}
                  className="h-7 px-2.5 text-xs"
                  onClick={() => {
                    setEditorMode('ai');
                    setMobilePane('edit');
                  }}
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  AI Assistant
                </Button>
              </div>
              <span className="hidden sm:inline">
                Schema v{initialResume.schema_version} · Rev {autosave.revision}
              </span>
            </div>
            <div className="flex gap-1 lg:hidden" role="group" aria-label="Editor view mode">
              <Button
                type="button"
                size="sm"
                variant={mobilePane === 'edit' ? 'default' : 'outline'}
                className="h-7 px-2.5 text-xs"
                onClick={() => setMobilePane('edit')}
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                Edit
              </Button>
              <Button
                type="button"
                size="sm"
                variant={mobilePane === 'preview' ? 'default' : 'outline'}
                className="h-7 px-2.5 text-xs"
                onClick={() => setMobilePane('preview')}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                Preview
              </Button>
            </div>
          </div>
        </div>

        {(actionError || (autosave.saveStatus === 'error' && autosave.saveError)) && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            <div className="flex items-center gap-2">
              <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{actionError ?? autosave.saveError}</span>
            </div>
            {autosave.saveStatus === 'error' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void autosave.retrySave()}
              >
                Retry save
              </Button>
            )}
          </div>
        )}

        {/* Responsive Editor Layout */}
        {editorMode === 'content' ? (
          <div className="grid gap-4 lg:grid-cols-[230px_minmax(0,1fr)_minmax(0,1fr)]">
            {/* Section navigation */}
            <aside
              className={cn(
                'rounded-lg border bg-card p-3 lg:block',
                mobilePane === 'preview' && 'hidden',
              )}
            >
              <SectionNav
                sectionOrder={sectionOrder}
                hiddenSections={hiddenSections}
                activeSection={activeSection}
                content={watchedContent}
                errorSections={errorSections}
                onSelect={(section) => {
                  setActiveSection(section);
                  setMobilePane('edit');
                }}
                onReorder={handleReorderSections}
                onToggleVisibility={(section: OrderableSectionKey) =>
                  handleToggleSectionVisibility(section)
                }
              />
            </aside>

            {/* Active section form editor */}
            <section
              aria-label="Resume section editor"
              className={cn(
                'min-w-0 rounded-lg border bg-card p-5 lg:block',
                mobilePane === 'preview' && 'hidden',
              )}
            >
              <SectionEditorPanel
                activeSection={activeSection}
                isHidden={hiddenSections.includes(activeSection)}
                onToggleVisibility={handleToggleSectionVisibility}
              />
            </section>

            {/* Live Dual-Layer Preview */}
            <section
              aria-label="Resume preview panel"
              className={cn('min-w-0 lg:block', mobilePane === 'edit' && 'hidden')}
            >
              <PreviewWorkspacePane
                mode={previewMode}
                onModeChange={setPreviewMode}
                content={watchedContent}
                design={design}
                currentRevision={autosave.revision}
                renderState={renderState}
              />
            </section>
          </div>
        ) : editorMode === 'design' ? (
          <div className="grid gap-4 lg:grid-cols-[380px_minmax(0,1fr)]">
            <section
              aria-label="Design customization panel"
              className={cn(
                'min-w-0 rounded-lg border bg-card p-5 lg:block',
                mobilePane === 'preview' && 'hidden',
              )}
            >
              <Suspense fallback={<PanelLoadingFallback />}>
                <DesignCustomizationPanel
                  design={design}
                  onChange={handleDesignChange}
                  onOpenGallery={() => setGalleryOpen(true)}
                  onResetDefaults={handleResetDesignDefaults}
                />
              </Suspense>
            </section>

            <section
              aria-label="Resume preview panel"
              className={cn('min-w-0 lg:block', mobilePane === 'edit' && 'hidden')}
            >
              <PreviewWorkspacePane
                mode={previewMode}
                onModeChange={setPreviewMode}
                content={watchedContent}
                design={design}
                currentRevision={autosave.revision}
                renderState={renderState}
              />
            </section>
          </div>
        ) : editorMode === 'ats' ? (
          <div className="grid gap-4 lg:grid-cols-[440px_minmax(0,1fr)]">
            <section
              aria-label="ATS analysis panel"
              className={cn(
                'min-w-0 rounded-lg border bg-card p-5 lg:block',
                mobilePane === 'preview' && 'hidden',
              )}
            >
              <Suspense fallback={<PanelLoadingFallback />}>
                <AtsAnalysisPanel
                  resumeId={initialResume.id}
                  currentRevision={autosave.revision}
                  active={editorMode === 'ats'}
                  onFlushBeforeAnalyze={flushPendingChanges}
                  onNavigateSection={(section) => {
                    setActiveSection(section);
                    setEditorMode('content');
                    setMobilePane('edit');
                  }}
                  onOpenPdfPreview={() => {
                    setPreviewMode('pdf');
                    setMobilePane('preview');
                  }}
                />
              </Suspense>
            </section>

            <section
              aria-label="Resume preview panel"
              className={cn('min-w-0 lg:block', mobilePane === 'edit' && 'hidden')}
            >
              <PreviewWorkspacePane
                mode={previewMode}
                onModeChange={setPreviewMode}
                content={watchedContent}
                design={design}
                currentRevision={autosave.revision}
                renderState={renderState}
              />
            </section>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[480px_minmax(0,1fr)]">
            <section
              aria-label="AI assistant panel"
              className={cn(
                'min-w-0 rounded-lg border bg-card p-5 lg:block',
                mobilePane === 'preview' && 'hidden',
              )}
            >
              <Suspense fallback={<PanelLoadingFallback />}>
                <AiAssistantPanel
                  resumeId={initialResume.id}
                  currentRevision={autosave.revision}
                  content={watchedContent}
                  active={editorMode === 'ai'}
                  onFlushBeforeRequest={flushPendingChanges}
                  onApplySuggestion={handleApplyAiSuggestion}
                />
              </Suspense>
            </section>

            <section
              aria-label="Resume preview panel"
              className={cn('min-w-0 lg:block', mobilePane === 'edit' && 'hidden')}
            >
              <PreviewWorkspacePane
                mode={previewMode}
                onModeChange={setPreviewMode}
                content={watchedContent}
                design={design}
                currentRevision={autosave.revision}
                renderState={renderState}
              />
            </section>
          </div>
        )}

        {importOpen && (
          <Suspense fallback={null}>
            <ImportJsonDialog
              open={importOpen}
              onOpenChange={setImportOpen}
              currentResumeId={initialResume.id}
              currentRevision={autosave.revision}
              onImportedReplace={(detail) => applyServerSnapshot(detail)}
              onImportedNew={(detail) => navigate(`/resumes/${detail.id}`)}
            />
          </Suspense>
        )}

        {galleryOpen && (
          <Suspense fallback={null}>
            <TemplateGalleryDialog
              open={galleryOpen}
              onOpenChange={setGalleryOpen}
              currentDesign={design}
              content={watchedContent}
              onSelectTemplate={handleSelectTemplate}
            />
          </Suspense>
        )}

        <ConflictResolutionDialog
          conflict={autosave.conflictInfo}
          busy={conflictBusy}
          onReloadLatest={() => void handleReloadLatest()}
          onKeepMyEdits={() => void handleKeepMyEdits()}
        />

        {versionsOpen && (
          <Suspense fallback={null}>
            <VersionHistoryDialog
              resumeId={initialResume.id}
              currentRevision={autosave.revision}
              open={versionsOpen}
              onOpenChange={setVersionsOpen}
              flushPendingChanges={flushPendingChanges}
              onRestored={(detail) => {
                applyServerSnapshot(detail);
              }}
            />
          </Suspense>
        )}

        <DeleteResumeDialog
          resume={deleteOpen ? initialResume : null}
          onOpenChange={setDeleteOpen}
          onDeleted={() => navigate('/dashboard', { replace: true })}
        />
      </div>
    </FormProvider>
  );
}

export function ResumeEditorPage() {
  const { resumeId } = useParams<{ resumeId: string }>();
  const resumeQuery = useResume(resumeId);

  if (resumeQuery.isPending) {
    return (
      <div className="flex items-center gap-2 py-16 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
        Loading resume editor…
      </div>
    );
  }

  if (resumeQuery.isError || !resumeQuery.data) {
    return (
      <Card className="p-8 text-center">
        <div className="mx-auto flex max-w-md flex-col items-center gap-3">
          <XCircle className="h-8 w-8 text-destructive" aria-hidden="true" />
          <h1 className="text-lg font-semibold">Resume unavailable</h1>
          <p className="text-sm text-muted-foreground">
            {resumeQuery.error?.message ?? 'This resume does not exist or you do not have access.'}
          </p>
          <Button asChild variant="outline" size="sm" className="mt-2">
            <Link to="/dashboard">Back to Dashboard</Link>
          </Button>
        </div>
      </Card>
    );
  }

  return <ResumeEditorWorkspace key={resumeQuery.data.id} initialResume={resumeQuery.data} />;
}
