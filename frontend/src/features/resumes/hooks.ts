import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  createResume,
  deleteResume,
  duplicateResume,
  getResume,
  listResumes,
  updateResume,
  type ResumeListParams,
  type ResumeStatus,
} from '@/features/resumes/api';

export const resumeKeys = {
  all: ['resumes'] as const,
  list: (params: ResumeListParams) => ['resumes', 'list', params] as const,
  detail: (resumeId: string) => ['resumes', 'detail', resumeId] as const,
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
    mutationFn: ({
      resumeId,
      title,
      status,
    }: {
      resumeId: string;
      title?: string;
      status?: ResumeStatus;
    }) => updateResume(resumeId, { title, status }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: resumeKeys.all });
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
