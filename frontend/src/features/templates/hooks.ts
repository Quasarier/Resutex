import { useQuery } from '@tanstack/react-query';

import { fetchTemplateRegistry } from '@/features/templates/api';

export const templateKeys = {
  all: ['templates'] as const,
  list: (category?: string) => ['templates', category ?? 'All'] as const,
};

export function useTemplateRegistry(category?: string, enabled = true) {
  return useQuery({
    queryKey: templateKeys.list(category),
    queryFn: () => fetchTemplateRegistry(category),
    staleTime: 1000 * 60 * 10,
    enabled,
  });
}
