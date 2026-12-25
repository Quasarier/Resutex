import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AtsAnalysisResponse } from '@/features/ats/api';
import { ResumeEditorWorkspace } from '@/pages/ResumeEditorPage';
import { FALLBACK_TEMPLATES, SAMPLE_PREVIEW_CONTENT } from '@/features/templates/designTokens';
import type { ResumeDetail } from '@/features/resumes/api';
import { useAuthStore } from '@/stores/authStore';

vi.mock('pdfjs-dist/build/pdf.worker.min.mjs?url', () => ({ default: '/mock-worker.js' }));

function makeResume(overrides: Partial<ResumeDetail> = {}): ResumeDetail {
  return {
    id: 'res-ats-1',
    title: 'Backend Engineer CV',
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

function makeReport(overrides: Partial<AtsAnalysisResponse> = {}): AtsAnalysisResponse {
  return {
    id: 'ats-report-1',
    resume_id: 'res-ats-1',
    resume_revision: 1,
    template_id: 'classic',
    render_job_id: 'job-1',
    pdf_analyzed: true,
    pdf_status: 'analyzed',
    structural_score: 86,
    content_quality_score: 74,
    jd_relevance_score: 68,
    overall_index: 78,
    critical_count: 1,
    warning_count: 1,
    info_count: 0,
    has_job_description: true,
    created_at: new Date().toISOString(),
    is_stale: true,
    current_revision: 2,
    dimensions: {
      structural: {
        score: 86,
        label: 'Structure & Formatting',
        summary: 'Contact, sections, dates, links, and PDF.',
        weight_when_no_jd: 0.6,
        weight_with_jd: 0.45,
      },
      content_quality: {
        score: 74,
        label: 'Content Quality',
        summary: 'Action verbs and measurable outcomes.',
        weight_when_no_jd: 0.4,
        weight_with_jd: 0.3,
      },
      jd_relevance: {
        score: 68,
        label: 'Job Description Alignment',
        summary: 'Exact and related term coverage.',
        weight_when_no_jd: 0,
        weight_with_jd: 0.25,
      },
    },
    findings: [
      {
        id: 'f-1',
        severity: 'critical',
        category: 'contact',
        code: 'MISSING_EMAIL',
        title: 'Missing email address',
        explanation: 'No email address found.',
        suggestion: 'Add your email address.',
        section: 'personalInfo',
        entry_id: null,
        evidence: null,
      },
      {
        id: 'f-2',
        severity: 'warning',
        category: 'content_quality',
        code: 'VAGUE_ACTION_PHRASE',
        title: 'Weak phrasing detected',
        explanation: 'Avoid generic duties.',
        suggestion: 'Use a specific action verb.',
        section: 'workExperience',
        entry_id: 'w1',
        evidence: 'Responsible for APIs',
      },
    ],
    job_description_comparison: {
      jd_excerpt: 'Python FastAPI Terraform',
      total_extracted_terms: 3,
      exact_matches: ['python'],
      related_matches: [
        { jd_term: 'postgres', matched_term: 'postgresql', relationship: 'full name' },
      ],
      missing_keywords: ['terraform'],
      qualification_notes: ['Mentions 4+ years of experience.'],
      coverage_percent: 68,
      guidance_note: 'Missing keywords are reviewable gaps — avoid keyword stuffing.',
    },
    pdf_inspection: {
      status: 'analyzed',
      render_job_id: 'job-1',
      rendered_revision: 2,
      page_count: 1,
      word_count: 240,
      char_count: 1650,
      fonts_embedded: ['Inter-Regular'],
      non_embedded_fonts: [],
      multi_column_risk: false,
      extraction_reliable: true,
      missing_expected_fields: [],
      decorative_glyph_count: 0,
      notes: ['Extracted 240 words across 1 page(s).'],
    },
    methodology: {
      engine_version: '1.0.0',
      disclaimer: 'Deterministic readiness check — NOT a proprietary ATS vendor score.',
      formula: '0.45 * structural + 0.30 * content + 0.25 * jd',
      limitations: ['Does not emulate proprietary vendor parsers.'],
    },
    ...overrides,
  };
}

function renderEditor(resume: ResumeDetail) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/resumes/${resume.id}`]}>
        <Routes>
          <Route path="/resumes/:resumeId" element={<ResumeEditorWorkspace initialResume={resume} />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ATS Check tab in ResumeEditorWorkspace', () => {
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

  it('lazily loads /ats/latest only when ATS Check tab is opened and runs JD analysis', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/ats/latest')) {
        return new Response(
          JSON.stringify({ analysis: null, current_revision: 2, is_stale: false }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/ats/analyze') && init?.method === 'POST') {
        return new Response(JSON.stringify(makeReport()), {
          status: 201,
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

    // Should NOT call /ats/latest while still on Content tab
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/ats/latest'))).toBe(false);

    fireEvent.click(screen.getByRole('tab', { name: /ATS Check/i }));

    await waitFor(() => {
      expect(screen.getByText(/No ATS report yet/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/proprietary ATS vendor score/i)).toBeInTheDocument();

    const jdBox = screen.getByLabelText(/Optional Job Description Comparison/i);
    fireEvent.change(jdBox, { target: { value: 'Seeking Python, Postgres, and Terraform.' } });
    fireEvent.click(screen.getByRole('button', { name: /Run ATS Check/i }));

    await waitFor(() => {
      expect(screen.getByText('86')).toBeInTheDocument();
      expect(screen.getByText('74')).toBeInTheDocument();
      expect(screen.getByText('68')).toBeInTheDocument();
    });

    // Stale revision warning visible (report rev 1 vs editor rev 2)
    expect(screen.getByText(/Report is from revision 1/i)).toBeInTheDocument();

    // JD matches + anti-stuffing note
    expect(screen.getByText('python')).toBeInTheDocument();
    expect(screen.getByText(/postgres ≈ postgresql/i)).toBeInTheDocument();
    expect(screen.getByText('terraform')).toBeInTheDocument();
    expect(screen.getByText(/avoid keyword stuffing/i)).toBeInTheDocument();

    // Expand methodology
    fireEvent.click(screen.getByRole('button', { name: /Overall readiness index/i }));
    expect(screen.getByText(/Does not emulate proprietary vendor parsers/i)).toBeInTheDocument();

    // Filter by critical severity
    fireEvent.click(screen.getByRole('button', { name: /Critical \(1\)/i }));
    expect(screen.getByText('Missing email address')).toBeInTheDocument();
    expect(screen.queryByText('Weak phrasing detected')).not.toBeInTheDocument();

    // Reset filter to All and jump to Experience section
    fireEvent.click(screen.getByRole('button', { name: /All \(2\)/i }));
    fireEvent.click(screen.getByRole('button', { name: /Go to Experience/i }));

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /^Content$/i })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    });
  });
});
