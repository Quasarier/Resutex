import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import App from '@/App';
import { useAuthStore } from '@/stores/authStore';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const TEST_USER = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'alex@example.com',
  full_name: 'Alex Morgan',
  is_active: true,
  created_at: '2026-12-24T12:00:00Z',
  updated_at: '2026-12-24T12:00:00Z',
};

const SAMPLE_RESUME = {
  id: '11111111-1111-1111-1111-111111111111',
  title: 'Staff Systems Engineer',
  status: 'active',
  schema_version: '1.0.0',
  template_id: 'technical',
  page_size: 'A4',
  revision: 2,
  created_at: '2026-12-24T12:00:00Z',
  updated_at: '2026-12-24T13:00:00Z',
};

describe('Dashboard & Resume Management', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({ user: null, accessToken: null, isInitialized: false });
    window.history.pushState({}, '', '/');
  });

  it('renders live API stats and resumes on the dashboard', async () => {
    useAuthStore.getState().setSession('test-token', TEST_USER);
    window.history.pushState({}, '', '/dashboard');

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({
        items: [SAMPLE_RESUME],
        total: 1,
        stats: {
          total_resumes: 3,
          draft_count: 1,
          active_count: 2,
          archived_count: 0,
          last_modified_at: '2026-12-24T13:00:00Z',
        },
      }),
    );

    render(<App />);

    expect(await screen.findByText('Staff Systems Engineer')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('Technical · A4')).toBeInTheDocument();
  });

  it('creates a new resume from the dashboard dialog and navigates to its detail page', async () => {
    useAuthStore.getState().setSession('test-token', TEST_USER);
    window.history.pushState({}, '', '/dashboard');

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = (init?.method ?? 'GET').toUpperCase();
      const emptyContent = {
        personalInfo: {
          fullName: '',
          headline: '',
          email: '',
          phone: '',
          location: '',
          website: '',
          linkedin: '',
          github: '',
          customLinks: [],
        },
        summary: { text: '' },
        education: [],
        workExperience: [],
        internships: [],
        projects: [],
        skills: [],
        certifications: [],
        achievements: [],
        publications: [],
        languages: [],
        customSections: [],
      };
      const defaultDesign = {
        templateId: 'classic',
        pageSize: 'A4',
        fontFamily: 'inter',
        fontSizePt: 10,
        headingScale: 1.2,
        lineSpacing: 1.15,
        sectionSpacingPt: 12,
        marginsMm: { top: 15, right: 15, bottom: 15, left: 15 },
        accentColor: '#1E3A8A',
        sectionOrder: [
          'summary',
          'education',
          'workExperience',
          'internships',
          'projects',
          'skills',
          'certifications',
          'achievements',
          'publications',
          'languages',
          'customSections',
        ],
        hiddenSections: [],
      };

      if (method === 'POST' && url.endsWith('/resumes')) {
        return Promise.resolve(
          jsonResponse(
            {
              ...SAMPLE_RESUME,
              id: '22222222-2222-2222-2222-222222222222',
              title: 'Platform Architect',
              status: 'draft',
              content: emptyContent,
              design: defaultDesign,
              version_count: 1,
            },
            201,
          ),
        );
      }
      if (url.endsWith('/resumes/22222222-2222-2222-2222-222222222222')) {
        return Promise.resolve(
          jsonResponse({
            ...SAMPLE_RESUME,
            id: '22222222-2222-2222-2222-222222222222',
            title: 'Platform Architect',
            status: 'draft',
            content: emptyContent,
            design: defaultDesign,
            version_count: 1,
          }),
        );
      }
      return Promise.resolve(
        jsonResponse({
          items: [],
          total: 0,
          stats: {
            total_resumes: 0,
            draft_count: 0,
            active_count: 0,
            archived_count: 0,
            last_modified_at: null,
          },
        }),
      );
    });

    render(<App />);

    const buttons = await screen.findAllByRole('button', { name: /Create Resume/i });
    fireEvent.click(buttons[0]!);

    fireEvent.change(await screen.findByLabelText('Resume title'), {
      target: { value: 'Platform Architect' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create resume' }));

    expect(await screen.findByRole('tab', { name: /Draft Preview/i })).toBeInTheDocument();
    expect(screen.getByLabelText('Resume title')).toHaveValue('Platform Architect');
    expect(screen.getByText('Personal Information')).toBeInTheDocument();
  });

  it('shows empty state when no resumes exist', async () => {
    useAuthStore.getState().setSession('test-token', TEST_USER);
    window.history.pushState({}, '', '/dashboard');

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({
        items: [],
        total: 0,
        stats: {
          total_resumes: 0,
          draft_count: 0,
          active_count: 0,
          archived_count: 0,
          last_modified_at: null,
        },
      }),
    );

    render(<App />);
    expect(await screen.findByText('No resumes yet')).toBeInTheDocument();
  });
});
