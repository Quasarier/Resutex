import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ResumeDetail } from '@/features/resumes/api';
import { FALLBACK_TEMPLATES, SAMPLE_PREVIEW_CONTENT } from '@/features/templates/designTokens';
import { ResumeEditorWorkspace } from '@/pages/ResumeEditorPage';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makePopulatedResume(): ResumeDetail {
  const classic = FALLBACK_TEMPLATES[0]!;
  return {
    id: 'res-design-1',
    title: 'Design Test CV',
    status: 'draft',
    schema_version: '1.0.0',
    template_id: 'classic',
    page_size: 'A4',
    revision: 1,
    created_at: '2026-12-24T12:00:00Z',
    updated_at: '2026-12-24T12:00:00Z',
    version_count: 1,
    content: structuredClone(SAMPLE_PREVIEW_CONTENT),
    design: structuredClone(classic.defaultDesign),
  };
}

function mockBackend(initial: ResumeDetail) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    const method = (init?.method ?? 'GET').toUpperCase();

    if (url.includes('/templates')) {
      return Promise.resolve(
        jsonResponse({
          registryVersion: '1.0.0',
          fonts: [
            {
              id: 'inter',
              label: 'Inter',
              category: 'sans',
              cssStack: 'Inter, sans-serif',
              description: '',
            },
            {
              id: 'source-serif-4',
              label: 'Source Serif 4',
              category: 'serif',
              cssStack: 'Georgia, serif',
              description: '',
            },
            {
              id: 'ibm-plex-sans',
              label: 'IBM Plex Sans',
              category: 'sans',
              cssStack: 'IBM Plex Sans, sans-serif',
              description: '',
            },
          ],
          constraints: {
            fontSizePt: { min: 8.5, max: 12 },
            headingScale: { min: 1.0, max: 1.6 },
            lineSpacing: { min: 1.0, max: 1.6 },
            sectionSpacingPt: { min: 6, max: 24 },
            marginsMm: { min: 10, max: 25 },
            pageSizes: ['A4', 'Letter'],
            headingStyles: ['underline', 'uppercase_rule', 'left_bar', 'clean', 'pill'],
            densities: ['comfortable', 'balanced', 'compact'],
            dateFormats: ['month_year', 'iso', 'year_only'],
            locationFormats: ['inline', 'right_aligned', 'below'],
          },
          templates: FALLBACK_TEMPLATES,
        }),
      );
    }

    if (method === 'PATCH') {
      const body = JSON.parse(String(init?.body)) as {
        content?: ResumeDetail['content'];
        design?: ResumeDetail['design'];
        expected_revision: number;
      };
      return Promise.resolve(
        jsonResponse({
          ...initial,
          revision: body.expected_revision + 1,
          content: body.content ?? initial.content,
          design: body.design ?? initial.design,
          template_id: body.design?.templateId ?? initial.template_id,
        }),
      );
    }

    return Promise.resolve(jsonResponse(initial));
  });
}

function renderEditor(resume: ResumeDetail, debounceMs = 30) {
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

describe('Template Gallery & Design Customization Integration', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('previews and switches template without losing any resume content and autosaves', async () => {
    const resume = makePopulatedResume();
    const fetchSpy = mockBackend(resume);

    renderEditor(resume, 30);

    // Open Template Gallery
    fireEvent.click(screen.getByRole('button', { name: 'Templates' }));
    expect(await screen.findByText('Template Gallery', {}, { timeout: 5000 })).toBeInTheDocument();

    // Filter to Engineering -> Technical template
    fireEvent.click(screen.getByRole('button', { name: 'Engineering' }));
    expect(screen.getByRole('heading', { name: 'Technical' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Academic' })).not.toBeInTheDocument();

    // Preview before selecting
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    expect(await screen.findByText('Preview — Technical')).toBeInTheDocument();

    // Apply Technical template
    fireEvent.click(screen.getByRole('button', { name: 'Apply Technical' }));

    const preview = screen.getByLabelText('Resume draft preview');
    expect(preview.querySelector('[data-template="technical"]')).not.toBeNull();
    // Content completely preserved
    expect(within(preview).getByText('Maya Lin')).toBeInTheDocument();
    expect(within(preview).getAllByText(/Northstar Cloud/).length).toBeGreaterThanOrEqual(1);
    expect(within(preview).getByText('SchemaLint')).toBeInTheDocument();

    await waitFor(() => {
      const patchCall = fetchSpy.mock.calls.find(
        ([, init]) => (init?.method ?? 'GET').toUpperCase() === 'PATCH',
      );
      expect(patchCall).toBeDefined();
      const body = JSON.parse(String(patchCall?.[1]?.body)) as {
        design: ResumeDetail['design'];
        content: ResumeDetail['content'];
        expected_revision: number;
      };
      expect(body.design.templateId).toBe('technical');
      expect(body.content.personalInfo.fullName).toBe('Maya Lin');
      expect(body.expected_revision).toBe(1);
    });
  });

  it('customizes design controls, validates hex colors, and resets to template defaults', async () => {
    const resume = makePopulatedResume();
    mockBackend(resume);

    renderEditor(resume, 60000);

    // Switch to Design tab
    fireEvent.click(screen.getByRole('tab', { name: 'Design' }));
    expect(await screen.findByLabelText('Font family')).toBeInTheDocument();

    const preview = screen.getByLabelText('Resume draft preview');

    // Customize density, heading style, date format
    fireEvent.change(screen.getByLabelText('Content density'), { target: { value: 'compact' } });
    fireEvent.change(screen.getByLabelText('Section heading style'), { target: { value: 'pill' } });
    fireEvent.change(screen.getByLabelText('Date format'), { target: { value: 'iso' } });

    expect(preview.querySelector('[data-density="compact"]')).not.toBeNull();
    expect(preview.querySelector('[data-heading-style="pill"]')).not.toBeNull();
    expect(within(preview).getByText(/2021-03 – Present/)).toBeInTheDocument();

    // Invalid hex color shows inline validation message
    const accentInput = screen.getByLabelText('Accent color');
    fireEvent.change(accentInput, { target: { value: 'bad-color' } });
    expect(screen.getByText(/Use a 6-digit hex color/)).toBeInTheDocument();

    // Reset to template defaults restores Classic values while preserving content
    fireEvent.click(screen.getByRole('button', { name: 'Reset to template defaults' }));
    expect(preview.querySelector('[data-density="balanced"]')).not.toBeNull();
    expect(preview.querySelector('[data-heading-style="uppercase_rule"]')).not.toBeNull();
    expect(within(preview).getByText('Maya Lin')).toBeInTheDocument();
  });
});
