import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ResumeDetail } from '@/features/resumes/api';
import { ResumeEditorPage, ResumeEditorWorkspace } from '@/pages/ResumeEditorPage';
import { createEmptyResumeDocument } from '@/schemas/resume';
import { useAuthStore } from '@/stores/authStore';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeResume(id: string, title: string, summaryText = '', revision = 1): ResumeDetail {
  const doc = createEmptyResumeDocument();
  doc.content.summary.text = summaryText;
  return {
    id,
    title,
    status: 'draft',
    schema_version: '1.0.0',
    template_id: 'classic',
    page_size: 'A4',
    revision,
    created_at: '2026-12-24T12:00:00Z',
    updated_at: '2026-12-24T12:00:00Z',
    version_count: 1,
    content: doc.content,
    design: doc.design,
  };
}

function renderWorkspace(resume: ResumeDetail, debounceMs = 40) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ResumeEditorWorkspace initialResume={resume} debounceMs={debounceMs} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Structured Resume Editor — Autosave, Conflict, Versions & Reload', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({ user: null, accessToken: null, isInitialized: false });
  });

  it('debounces autosave with expected_revision and transitions to Saved', async () => {
    const initial = makeResume('res-1', 'My Resume', '', 1);
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((_input, init) => {
      const parsed = JSON.parse(String(init?.body ?? '{}')) as {
        expected_revision: number;
        content: ResumeDetail['content'];
      };
      return Promise.resolve(
        jsonResponse({
          ...initial,
          revision: parsed.expected_revision + 1,
          content: parsed.content,
          updated_at: '2026-12-24T12:05:00Z',
        }),
      );
    });

    renderWorkspace(initial, 30);

    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Ada Lovelace' } });
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });

    const sentBody = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body)) as {
      expected_revision: number;
      content: ResumeDetail['content'];
    };
    expect(sentBody.expected_revision).toBe(1);
    expect(sentBody.content.personalInfo.fullName).toBe('Ada Lovelace');
    expect(await screen.findByText(/Rev 2/)).toBeInTheDocument();
  });

  it('shows save failure state and retries cleanly', async () => {
    const initial = makeResume('res-err', 'Retry Resume', '', 1);
    let attempts = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => {
      attempts += 1;
      if (attempts === 1) {
        return Promise.resolve(
          jsonResponse({ error: { code: 'http_500', message: 'Temporary outage' } }, 500),
        );
      }
      return Promise.resolve(jsonResponse({ ...initial, revision: 2 }));
    });

    renderWorkspace(initial, 20);
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Grace Hopper' } });

    expect(await screen.findByText('Save failed')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText(/Rev 2/)).toBeInTheDocument();
  });

  it('surfaces HTTP 409 conflict modal and supports keeping local edits', async () => {
    const initial = makeResume('res-409', 'Conflict Resume', '', 1);
    let patchCount = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation((_input, init) => {
      const method = (init?.method ?? 'GET').toUpperCase();
      if (method === 'PATCH') {
        patchCount += 1;
        if (patchCount === 1) {
          return Promise.resolve(
            jsonResponse(
              {
                error: {
                  code: 'revision_conflict',
                  message: 'Modified in another session.',
                  details: { current_revision: 2, expected_revision: 1 },
                },
              },
              409,
            ),
          );
        }
        const body = JSON.parse(String(init?.body)) as {
          expected_revision: number;
          content: ResumeDetail['content'];
        };
        expect(body.expected_revision).toBe(2);
        return Promise.resolve(jsonResponse({ ...initial, revision: 3, content: body.content }));
      }
      return Promise.resolve(jsonResponse({ ...initial, revision: 2 }));
    });

    renderWorkspace(initial, 20);
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Local Winner' } });

    expect(await screen.findByText('Editing conflict detected')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Local Winner')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Keep my edits & save/i }));
    expect(await screen.findByText(/Rev 3/)).toBeInTheDocument();
    expect(screen.getByDisplayValue('Local Winner')).toBeInTheDocument();
  });

  it('supports saving a labeled version snapshot and restoring an earlier version', async () => {
    const initial = makeResume('res-ver', 'Versioned Resume', 'Current summary', 2);
    const v1 = makeResume('res-ver', 'Versioned Resume', 'Original v1 summary', 3);

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = (init?.method ?? 'GET').toUpperCase();

      if (method === 'GET' && url.endsWith('/versions')) {
        return Promise.resolve(
          jsonResponse({
            items: [
              {
                id: 'ver-1',
                resume_id: 'res-ver',
                version_number: 1,
                label: 'Initial version',
                created_at: '2026-12-24T11:00:00Z',
              },
            ],
            total: 1,
          }),
        );
      }
      if (method === 'POST' && url.endsWith('/versions')) {
        return Promise.resolve(
          jsonResponse(
            {
              id: 'ver-2',
              resume_id: 'res-ver',
              version_number: 2,
              label: 'Before rewrite',
              created_at: '2026-12-24T12:00:00Z',
            },
            201,
          ),
        );
      }
      if (method === 'POST' && url.endsWith('/versions/ver-1/restore')) {
        return Promise.resolve(jsonResponse({ ...v1, version_count: 3 }));
      }
      return Promise.resolve(jsonResponse(initial));
    });

    renderWorkspace(initial, 60000);
    fireEvent.click(screen.getByRole('button', { name: /Versions/i }));

    expect(await screen.findByText('Initial version')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Snapshot label (optional)'), {
      target: { value: 'Before rewrite' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save snapshot' }));
    expect(await screen.findByText('Saved snapshot v2.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Restore' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm restore' }));
    expect(await screen.findByText(/Restored v1\./i)).toBeInTheDocument();
  });

  it('reloads persisted data cleanly when switching between resume routes', async () => {
    const resumeA = makeResume('res-a', 'Resume Alpha', 'Alpha content', 1);
    const resumeB = makeResume('res-b', 'Resume Beta', 'Beta content', 1);

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/resumes/res-a')) return Promise.resolve(jsonResponse(resumeA));
      if (url.endsWith('/resumes/res-b')) return Promise.resolve(jsonResponse(resumeB));
      return Promise.resolve(jsonResponse({}, 404));
    });

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const first = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/resumes/res-a']}>
          <Routes>
            <Route path="/resumes/:resumeId" element={<ResumeEditorPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByDisplayValue('Resume Alpha')).toBeInTheDocument();
    first.unmount();

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/resumes/res-b']}>
          <Routes>
            <Route path="/resumes/:resumeId" element={<ResumeEditorPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(await screen.findByDisplayValue('Resume Beta')).toBeInTheDocument();
  });
});
