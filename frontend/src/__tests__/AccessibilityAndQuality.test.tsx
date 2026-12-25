import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WorkspaceLayout } from '@/features/dashboard/WorkspaceLayout';
import { TemplateRenderer } from '@/features/templates/designs/TemplateRenderer';
import { FALLBACK_TEMPLATES, SAMPLE_PREVIEW_CONTENT } from '@/features/templates/designTokens';
import { ResumeEditorWorkspace } from '@/pages/ResumeEditorPage';
import type { ResumeDetail } from '@/features/resumes/api';
import { useAuthStore } from '@/stores/authStore';

vi.mock('pdfjs-dist/build/pdf.worker.min.mjs?url', () => ({ default: '/mock-worker.js' }));

function makeResume(): ResumeDetail {
  return {
    id: 'res-a11y-1',
    title: 'Accessible CV',
    status: 'draft',
    schema_version: '1.0.0',
    template_id: 'classic',
    page_size: 'A4',
    revision: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    version_count: 1,
    content: SAMPLE_PREVIEW_CONTENT,
    design: FALLBACK_TEMPLATES[0]!.defaultDesign,
  };
}

describe('Accessibility, keyboard navigation, and 6-template quality', () => {
  beforeEach(() => {
    useAuthStore.setState({
      accessToken: 'test-token',
      user: {
        id: 'u1',
        email: 'ada@example.com',
        full_name: 'Ada Lovelace',
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      isInitialized: true,
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ analysis: null, configured: false }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders skip-to-main-content link and landmark in WorkspaceLayout', () => {
    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <WorkspaceLayout>
            <h1>Dashboard Heading</h1>
          </WorkspaceLayout>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const skip = screen.getByRole('link', { name: /Skip to main content/i });
    expect(skip).toHaveAttribute('href', '#main-content');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
  });

  it('supports keyboard ArrowRight/ArrowLeft switching across editor mode tabs', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const resume = makeResume();
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[`/resumes/${resume.id}`]}>
          <Routes>
            <Route
              path="/resumes/:resumeId"
              element={<ResumeEditorWorkspace initialResume={resume} />}
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const tablist = screen.getByRole('tablist', { name: /Editor workspace mode/i });
    expect(screen.getByRole('tab', { name: /^Content$/i })).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(tablist, { key: 'ArrowRight' });
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /^Design$/i })).toHaveAttribute('aria-selected', 'true');
    });

    fireEvent.keyDown(tablist, { key: 'ArrowLeft' });
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /^Content$/i })).toHaveAttribute('aria-selected', 'true');
    });
  });

  it('renders all six templates cleanly with full resume content', () => {
    for (const tpl of FALLBACK_TEMPLATES) {
      const { unmount } = render(
        <TemplateRenderer content={SAMPLE_PREVIEW_CONTENT} design={tpl.defaultDesign} />,
      );
      expect(screen.getByText(SAMPLE_PREVIEW_CONTENT.personalInfo.fullName)).toBeInTheDocument();
      unmount();
    }
  });
});
