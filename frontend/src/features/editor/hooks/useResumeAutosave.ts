import { useCallback, useEffect, useRef, useState } from 'react';

import { ApiError } from '@/lib/api';
import { getResume, updateResume, type ResumeDetail, type ResumeStatus } from '@/features/resumes/api';
import type { ResumeContent, ResumeDesign } from '@/schemas/resume';

export type SaveStatus =
  | 'idle'
  | 'dirty'
  | 'saving'
  | 'saved'
  | 'invalid'
  | 'error'
  | 'conflict';

export interface ConflictInfo {
  currentRevision: number;
  expectedRevision: number;
  updatedAt?: string;
}

interface SnapshotPayload {
  title: string;
  status: ResumeStatus;
  content: ResumeContent;
  design: ResumeDesign;
}

interface UseResumeAutosaveOptions {
  resumeId: string;
  initialRevision: number;
  initialUpdatedAt: string;
  debounceMs?: number;
  onServerSynced: (detail: ResumeDetail) => void;
}

function isRevisionConflict(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status === 409 && error.code === 'revision_conflict';
}

function parseConflictInfo(error: ApiError, expectedRevision: number): ConflictInfo {
  const details = (error.details ?? {}) as { current_revision?: number; updated_at?: string };
  return {
    currentRevision:
      typeof details.current_revision === 'number' ? details.current_revision : expectedRevision,
    expectedRevision,
    updatedAt: typeof details.updated_at === 'string' ? details.updated_at : undefined,
  };
}

export function useResumeAutosave({
  resumeId,
  initialRevision,
  initialUpdatedAt,
  debounceMs = 800,
  onServerSynced,
}: UseResumeAutosaveOptions) {
  const [revision, setRevision] = useState(initialRevision);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(initialUpdatedAt);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [conflictInfo, setConflictInfo] = useState<ConflictInfo | null>(null);

  const revisionRef = useRef(initialRevision);
  const timerRef = useRef<number | null>(null);
  const requestCounterRef = useRef(0);
  const pendingPayloadRef = useRef<SnapshotPayload | null>(null);
  const isDirtyRef = useRef(false);
  const onServerSyncedRef = useRef(onServerSynced);
  onServerSyncedRef.current = onServerSynced;

  useEffect(() => {
    revisionRef.current = revision;
  }, [revision]);

  const clearScheduled = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const executeSave = useCallback(
    async (payload: SnapshotPayload, overrideExpectedRevision?: number): Promise<boolean> => {
      clearScheduled();
      pendingPayloadRef.current = payload;
      const expectedRevision = overrideExpectedRevision ?? revisionRef.current;
      const reqId = ++requestCounterRef.current;

      setSaveStatus('saving');
      setSaveError(null);

      try {
        const updated = await updateResume(resumeId, {
          title: payload.title,
          status: payload.status,
          content: payload.content,
          design: payload.design,
          expected_revision: expectedRevision,
        });

        // Guard against out-of-order responses from superseded saves.
        if (reqId !== requestCounterRef.current) {
          return true;
        }

        revisionRef.current = updated.revision;
        setRevision(updated.revision);
        setLastSavedAt(updated.updated_at);
        setConflictInfo(null);
        setSaveError(null);
        isDirtyRef.current = false;
        pendingPayloadRef.current = null;
        setSaveStatus('saved');
        onServerSyncedRef.current(updated);
        return true;
      } catch (error) {
        if (reqId !== requestCounterRef.current) {
          return false;
        }

        if (isRevisionConflict(error)) {
          setConflictInfo(parseConflictInfo(error, expectedRevision));
          setSaveStatus('conflict');
          setSaveError(error.message);
          return false;
        }

        const message = error instanceof Error ? error.message : 'Unable to save changes.';
        setSaveError(message);
        setSaveStatus('error');
        return false;
      }
    },
    [clearScheduled, resumeId],
  );

  const scheduleSave = useCallback(
    (payload: SnapshotPayload, isValid: boolean) => {
      pendingPayloadRef.current = payload;
      isDirtyRef.current = true;
      clearScheduled();

      if (!isValid) {
        setSaveStatus('invalid');
        setSaveError('Resolve validation errors before changes can be saved.');
        return;
      }

      setSaveStatus((prev) => (prev === 'conflict' ? 'conflict' : 'dirty'));
      setSaveError((prev) => (prev?.includes('validation') ? null : prev));

      if (conflictInfo !== null) {
        return;
      }

      timerRef.current = window.setTimeout(() => {
        if (pendingPayloadRef.current) {
          void executeSave(pendingPayloadRef.current);
        }
      }, debounceMs);
    },
    [clearScheduled, conflictInfo, debounceMs, executeSave],
  );

  const saveNow = useCallback(
    async (payload?: SnapshotPayload): Promise<boolean> => {
      const target = payload ?? pendingPayloadRef.current;
      if (!target) {
        return true;
      }
      return executeSave(target);
    },
    [executeSave],
  );

  const retrySave = useCallback(async (): Promise<boolean> => {
    if (!pendingPayloadRef.current) {
      return false;
    }
    return executeSave(pendingPayloadRef.current);
  }, [executeSave]);

  const overwriteConflict = useCallback(async (): Promise<boolean> => {
    const target = pendingPayloadRef.current;
    if (!target) {
      return false;
    }
    try {
      const latest = await getResume(resumeId);
      setConflictInfo(null);
      return executeSave(target, latest.revision);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Unable to resolve conflict.');
      setSaveStatus('error');
      return false;
    }
  }, [executeSave, resumeId]);

  const syncFromExternal = useCallback(
    (detail: ResumeDetail) => {
      clearScheduled();
      requestCounterRef.current += 1;
      revisionRef.current = detail.revision;
      setRevision(detail.revision);
      setLastSavedAt(detail.updated_at);
      setConflictInfo(null);
      setSaveError(null);
      isDirtyRef.current = false;
      pendingPayloadRef.current = null;
      setSaveStatus('saved');
    },
    [clearScheduled],
  );

  useEffect(() => {
    return () => {
      clearScheduled();
    };
  }, [clearScheduled]);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (isDirtyRef.current) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  return {
    revision,
    saveStatus,
    lastSavedAt,
    saveError,
    conflictInfo,
    isDirty: () => isDirtyRef.current,
    scheduleSave,
    saveNow,
    retrySave,
    overwriteConflict,
    syncFromExternal,
  };
}
