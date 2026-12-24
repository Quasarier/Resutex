import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  createResume,
  createResumeVersion,
  deleteResume,
  duplicateResume,
  getResume,
  listResumes,
  listResumeVersions,
  restoreResumeVersion,
  updateResume,
  type ResumeListParams,
  type ResumeStatus,
  type ResumeUpdatePayload,
} from '@/features/resumes/api';

export const resumeKeys = {
  all: ['resumes'] as const,
  list: (params: ResumeListParams) => ['resumes', 'list', params] as const,
  detail: (resumeId: string) => ['resumes', 'detail', resumeId] as const,
  versions: (resumeId: string) => ['resumes', 'versions', resumeId] as const,
};

export function useResumes(params: ResumeListParams = {}) {
  return useQuery({
    queryKey: resumeKeys.list(params),
    queryFn: () => listResumes(params),
  });
}

export function useResume(resumeId: string | undefined) {
  return useQuery({
    queryKey: resumeKeys.detail(resumeId ?? ''),
    queryFn: () => getResume(resumeId ?? ''),
    enabled: Boolean(resumeId),
  });
}

export function useCreateResume() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { title: string; status?: ResumeStatus; template_id?: string }) =>
      createResume(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: resumeKeys.all });
    },
  });
}

export function useUpdateResume() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ resumeId, ...payload }: { resumeId: string } & ResumeUpdatePayload) =>
      updateResume(resumeId, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(resumeKeys.detail(updated.id), updated);
      void queryClient.invalidateQueries({ queryKey: ['resumes', 'list'] });
    },
  });
}

export function useDuplicateResume() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (resumeId: string) => duplicateResume(resumeId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: resumeKeys.all });
    },
  });
}

export function useDeleteResume() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (resumeId: string) => deleteResume(resumeId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: resumeKeys.all });
    },
  });
}

export function useResumeVersions(resumeId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: resumeKeys.versions(resumeId ?? ''),
    queryFn: () => listResumeVersions(resumeId ?? ''),
    enabled: Boolean(resumeId) && enabled,
  });
}

export function useCreateResumeVersion(resumeId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (label?: string) => createResumeVersion(resumeId, label),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: resumeKeys.versions(resumeId) });
      void queryClient.invalidateQueries({ queryKey: resumeKeys.detail(resumeId) });
    },
  });
}

export function useRestoreResumeVersion(resumeId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      versionId,
      expectedRevision,
    }: {
      versionId: string;
      expectedRevision?: number;
    }) => restoreResumeVersion(resumeId, versionId, expectedRevision),
    onSuccess: (restored) => {
      queryClient.setQueryData(resumeKeys.detail(resumeId), restored);
      void queryClient.invalidateQueries({ queryKey: resumeKeys.versions(resumeId) });
      void queryClient.invalidateQueries({ queryKey: ['resumes', 'list'] });
    },
  });
}
