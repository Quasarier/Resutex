import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ImportJsonDialog } from '@/features/preview/components/ImportJsonDialog';
import type { RenderJobResponse } from '@/features/preview/api';
import { ResumeEditorWorkspace } from '@/pages/ResumeEditorPage';
import { FALLBACK_TEMPLATES, SAMPLE_PREVIEW_CONTENT } from '@/features/templates/designTokens';
import type { ResumeDetail } from '@/features/resumes/api';
import { useAuthStore } from '@/stores/authStore';

vi.mock('pdfjs-dist/build/pdf.worker.min.mjs?url', () => ({ default: '/mock-worker.js' }));

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: vi.fn(() => ({
    promise: Promise.resolve({
      numPages: 2,
      getPage: vi.fn((pageNum: number) =>
        Promise.resolve({
          getViewport: ({ scale }: { scale: number }) => ({
            width: 595 * scale,
            height: 842 * scale,
            pageNum,
          }),
          render: () => ({ promise: Promise.resolve() }),
        }),
      ),
      destroy: () => Promise.resolve(),
    }),
    destroy: () => Promise.resolve(),
  })),
}));

function makeResume(overrides: Partial<ResumeDetail> = {}): ResumeDetail {
  return {
    id: 'res-p6-1',
    title: 'Staff Engineer CV',
    status: 'draft',
    schema_version: '1.0.0',
    template_id: 'classic',
    page_size: 'A4',
    revision: 2,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    version_count: 1,
    content: SAMPLE_PREVIEW_CONTENT,
    design: FALLBACK_TEMPLATES[0]!.defaultDesign,
    ...overrides,
  };
}

function makeJob(overrides: Partial<RenderJobResponse> = {}): RenderJobResponse {
  return {
    id: 'job-1',
    resume_id: 'res-p6-1',
    resume_version_id: null,
    source_job_id: null,
    resume_revision: 2,
    status: 'completed',
    progress: 100,
    input_hash: 'a'.repeat(64),
    template_id: 'classic',
    template_version: '1.0.0',
    renderer_version: '0.1.0',
    font_build_version: '2026.05-bookworm-6fonts',
    compiler: 'xelatex',
    cache_hit: false,
    attempts: 1,
    max_attempts: 3,
    pdf_sha256: 'b'.repeat(64),
    page_count: 2,
    size_bytes: 18500,
    duration_ms: 1120,
    error_code: null,
    error_message: null,
    diagnostics: { compiler: 'xelatex', passes: 2, warnings: [] },
    pdf_url: '/api/renders/job-1/pdf',
    download_url: '/api/renders/job-1/download',
    created_at: new Date().toISOString(),
    started_at: new Date().toISOString(),
    completed_at: new Date().toISOString(),
    cancelled_at: null,
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

function renderWorkspace(initialResume: ResumeDetail) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[`/resumes/${initialResume.id}`]}>
        <Routes>
          <Route
            path="/resumes/:resumeId"
            element={<ResumeEditorWorkspace initialResume={initialResume} debounceMs={50} />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Phase 6 — PDF Preview, Polling, Controls & JSON Import', () => {
  beforeEach(() => {
    useAuthStore.getState().setSession('tok-p6', {
      id: 'u-1',
      email: 'alice@example.com',
      full_name: 'Alice',
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      setTransform: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    useAuthStore.getState().clearSession();
  });

  it('switches to Compiled PDF mode, polls queued->completed, and supports page/zoom controls', async () => {
    let pollCount = 0;
    const completedJob = makeJob({ status: 'completed', resume_revision: 2 });
    const queuedJob = makeJob({
      status: 'queued',
      progress: 0,
      pdf_url: null,
      download_url: null,
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/renders/resume/res-p6-1/latest')) {
        return new Response(
          JSON.stringify({
            latest_job: queuedJob,
            last_completed_job: null,
            current_revision: 2,
            is_stale: true,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/renders/job-1')) {
        pollCount += 1;
        return new Response(JSON.stringify(pollCount >= 1 ? completedJob : queuedJob), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.endsWith('/renders/job-1/pdf')) {
        return new Response(new Blob(['%PDF-1.4 fake'], { type: 'application/pdf' }), {
          status: 200,
          headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition': 'inline; filename="Staff_Engineer_CV.pdf"',
          },
        });
      }
      return new Response('{}', { status: 200 });
    });

    renderWorkspace(makeResume());

    // Initially in Draft Preview mode.
    expect(screen.getByText('Instant editing approximation')).toBeInTheDocument();

    // Switch to Compiled PDF mode.
    fireEvent.click(screen.getByRole('tab', { name: /Compiled PDF/i }));
    expect(await screen.findByText(/Queued for XeLaTeX compilation/i)).toBeInTheDocument();

    // After polling completes, PDF.js renders page 1 of 2.
    expect(await screen.findByText('1 / 2', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getAllByText(/Rev 2/).length).toBeGreaterThanOrEqual(2);

    // Page navigation & zoom buttons work.
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(await screen.findByText('2 / 2')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Previous page' }));
    expect(await screen.findByText('1 / 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Fit P' }));
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in PDF' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fit W' }));
  });

  it('displays stale warning and sanitized failure diagnostics with retry', async () => {
    const failedJob = makeJob({
      id: 'job-fail',
      status: 'failed',
      resume_revision: 3,
      error_code: 'TIMEOUT',
      error_message: 'PDF compilation exceeded the allowed execution time limit.',
      diagnostics: {
        sanitized_log_excerpt: 'Error at <workdir>/resume.tex:42',
      },
      pdf_url: null,
      download_url: null,
    });
    const retriedJob = makeJob({
      id: 'job-retry',
      status: 'queued',
      source_job_id: 'job-fail',
      resume_revision: 3,
      pdf_url: null,
      download_url: null,
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/renders/resume/res-p6-1/latest')) {
        return new Response(
          JSON.stringify({
            latest_job: failedJob,
            last_completed_job: makeJob({ resume_revision: 1 }),
            current_revision: 3,
            is_stale: true,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/renders/job-1/pdf')) {
        return new Response(new Blob(['%PDF-1.4 fake'], { type: 'application/pdf' }), {
          status: 200,
          headers: { 'Content-Type': 'application/pdf' },
        });
      }
      if (url.endsWith('/renders/job-fail/retry')) {
        return new Response(JSON.stringify(retriedJob), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.endsWith('/renders/job-retry')) {
        return new Response(JSON.stringify(retriedJob), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 200 });
    });

    renderWorkspace(makeResume({ revision: 3 }));
    fireEvent.click(screen.getByRole('tab', { name: /Compiled PDF/i }));

    expect(
      await screen.findByText(/PDF compilation exceeded the allowed execution time limit/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Error at <workdir>\/resume\.tex:42/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    await waitFor(() => {
      expect(screen.getByText(/Queued for XeLaTeX compilation/i)).toBeInTheDocument();
    });
  });

  it('validates imported JSON, rejects wrong schemaVersion, and previews valid import', async () => {
    const onImportedReplace = vi.fn();
    const validDoc = {
      schemaVersion: '1.0.0',
      content: SAMPLE_PREVIEW_CONTENT,
      design: FALLBACK_TEMPLATES[0]!.defaultDesign,
    };

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(makeResume({ revision: 4 })), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    render(
      <ImportJsonDialog
        open={true}
        onOpenChange={vi.fn()}
        currentResumeId="res-p6-1"
        currentRevision={3}
        onImportedReplace={onImportedReplace}
      />,
    );

    const textarea = screen.getByLabelText('Resume JSON payload');

    // Incompatible version rejected with clear message.
    fireEvent.change(textarea, {
      target: { value: JSON.stringify({ ...validDoc, schemaVersion: '9.0.0' }) },
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(/Incompatible schemaVersion/i);
    expect(screen.getByRole('button', { name: /Replace current/i })).toBeDisabled();

    // Valid document shows preview summary and enables confirmation actions.
    fireEvent.change(textarea, { target: { value: JSON.stringify(validDoc) } });
    expect(await screen.findByText('Ready to import')).toBeInTheDocument();
    expect(screen.getByText('Maya Lin', { selector: 'strong' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Replace current/i }));
    await waitFor(() => {
      expect(onImportedReplace).toHaveBeenCalledTimes(1);
    });
  });
});
