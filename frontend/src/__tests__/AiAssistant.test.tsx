import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AiStatusResponse, AiTailorResponse, AiWritingResponse } from '@/features/ai/api';
import { ResumeEditorWorkspace } from '@/pages/ResumeEditorPage';
import { FALLBACK_TEMPLATES, SAMPLE_PREVIEW_CONTENT } from '@/features/templates/designTokens';
import type { ResumeDetail } from '@/features/resumes/api';
import { useAuthStore } from '@/stores/authStore';

vi.mock('pdfjs-dist/build/pdf.worker.min.mjs?url', () => ({ default: '/mock-worker.js' }));

function makeResume(overrides: Partial<ResumeDetail> = {}): ResumeDetail {
  return {
    id: 'res-ai-1',
    title: 'Backend Engineer CV',
    status: 'draft',
    schema_version: '1.0.0',
    template_id: 'classic',
    page_size: 'A4',
    revision: 3,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    version_count: 1,
    content: SAMPLE_PREVIEW_CONTENT,
    design: FALLBACK_TEMPLATES[0]!.defaultDesign,
    ...overrides,
  };
}

function makeStatus(configured: boolean): AiStatusResponse {
  return {
    enabled: true,
    configured,
    provider: 'openai_compatible',
    model: 'gpt-4o-mini',
    quota: {
      used_today: 1,
      daily_quota: 50,
      remaining_today: 49,
      rate_limit_per_minute: 10,
    },
    disclaimer: 'AI suggestions require your verification.',
  };
}

function renderEditor(resume: ResumeDetail) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/resumes/${resume.id}`]}>
        <Routes>
          <Route
            path="/resumes/:resumeId"
            element={<ResumeEditorWorkspace initialResume={resume} debounceMs={50} />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('AI Assistant tab in ResumeEditorWorkspace', () => {
  beforeEach(() => {
    useAuthStore.setState({
      accessToken: 'test-token',
      user: {
        id: 'u1',
        email: 'ada@example.com',
        full_name: 'Ada',
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      isInitialized: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows graceful degraded banner when AI provider is unconfigured', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/ai/status')) {
        return new Response(JSON.stringify(makeStatus(false)), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({}), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderEditor(makeResume());

    // Lazy: must NOT call /ai/status on Content tab mount
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/ai/status'))).toBe(false);

    fireEvent.click(screen.getByRole('tab', { name: /AI Assistant/i }));

    await waitFor(() => {
      expect(screen.getByText(/AI assistant is currently unavailable/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Generate Suggestions/i })).toBeDisabled();
  });

  it('supports writing review (reject, edit & accept with autosave) and JD tailoring', async () => {
    const resume = makeResume();
    const writingPayload: AiWritingResponse = {
      resume_id: resume.id,
      resume_revision: 3,
      target_section: 'summary',
      goal: 'clarity',
      model: 'gpt-4o-mini',
      suggestions: [
        {
          id: 'sug-1',
          target_section: 'summary',
          entry_id: null,
          entry_label: 'Professional Summary',
          field: 'text',
          highlight_index: null,
          original_text: resume.content.summary.text,
          proposed_text: 'Backend engineer specializing in distributed Python APIs.',
          rationale: 'Clearer opening statement.',
          unverified_additions: ['kubernetes'],
          factual_warning: 'Verify term before accepting: kubernetes.',
        },
      ],
      clarifying_questions: ['What real request volume did your primary API support?'],
      injection_signals_detected: false,
      disclaimer: 'Verify all AI drafts.',
      quota: {
        used_today: 2,
        daily_quota: 50,
        remaining_today: 48,
        rate_limit_per_minute: 10,
      },
    };

    const tailorPayload: AiTailorResponse = {
      resume_id: resume.id,
      resume_revision: 4,
      model: 'gpt-4o-mini',
      deterministic_comparison: {
        jd_excerpt: 'Python FastAPI Terraform',
        total_extracted_terms: 3,
        exact_matches: ['python'],
        related_matches: [],
        missing_keywords: ['terraform'],
        qualification_notes: [],
        coverage_percent: 33,
        guidance_note: 'Reviewable gaps only.',
      },
      suggestions: [],
      clarifying_questions: ['Have you managed infrastructure with Terraform?'],
      requirements_not_evidenced: ['Production Terraform modules'],
      injection_signals_detected: false,
      disclaimer: 'Verify all AI drafts.',
      quota: {
        used_today: 3,
        daily_quota: 50,
        remaining_today: 47,
        rate_limit_per_minute: 10,
      },
    };

    let patchBody: Record<string, unknown> | null = null;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/ai/status')) {
        return new Response(JSON.stringify(makeStatus(true)), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.endsWith('/ai/writing') && init?.method === 'POST') {
        return new Response(JSON.stringify(writingPayload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.endsWith('/ai/tailor') && init?.method === 'POST') {
        return new Response(JSON.stringify(tailorPayload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes(`/resumes/${resume.id}`) && init?.method === 'PATCH') {
        patchBody = JSON.parse(String(init.body)) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            ...resume,
            revision: 4,
            content: patchBody.content,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify({}), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderEditor(resume);
    fireEvent.click(screen.getByRole('tab', { name: /AI Assistant/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Generate Suggestions/i })).not.toBeDisabled();
    });

    fireEvent.click(screen.getByRole('button', { name: /Generate Suggestions/i }));

    await waitFor(() => {
      expect(screen.getByText(/Clearer opening statement/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Verify term before accepting: kubernetes/i)).toBeInTheDocument();
    expect(screen.getByText(/What real request volume/i)).toBeInTheDocument();

    // Edit & Accept triggers autosave PATCH with expected_revision=3 and user-edited text
    fireEvent.click(screen.getByRole('button', { name: /Edit & Accept/i }));
    const editBox = screen.getByLabelText(/Edit proposed text/i);
    fireEvent.change(editBox, {
      target: { value: 'Backend engineer specializing in reliable Python services.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Apply Edit/i }));

    await waitFor(() => {
      expect(screen.getByText(/Applied edit to Professional Summary/i)).toBeInTheDocument();
      expect(patchBody).not.toBeNull();
    });
    expect(patchBody?.['expected_revision']).toBe(3);

    // Switch to JD Tailoring tab
    fireEvent.click(screen.getByRole('tab', { name: /JD Tailoring/i }));
    const jdBox = screen.getByLabelText(/Target Job Description/i);
    fireEvent.change(jdBox, {
      target: { value: 'Seeking Python backend engineer experienced with Terraform and FastAPI.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Tailor Resume/i }));

    await waitFor(() => {
      expect(screen.getByText(/33% coverage/i)).toBeInTheDocument();
      expect(screen.getByText(/Production Terraform modules/i)).toBeInTheDocument();
    });
  });
});
