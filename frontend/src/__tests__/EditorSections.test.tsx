import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ResumeDetail } from '@/features/resumes/api';
import { ResumeEditorWorkspace } from '@/pages/ResumeEditorPage';
import { createEmptyResumeDocument } from '@/schemas/resume';

function makeResume(overrides: Partial<ResumeDetail> = {}): ResumeDetail {
  const doc = createEmptyResumeDocument();
  return {
    id: 'res-editor-1',
    title: 'Software Engineer CV',
    status: 'draft',
    schema_version: '1.0.0',
    template_id: 'classic',
    page_size: 'A4',
    revision: 1,
    created_at: '2026-12-24T12:00:00Z',
    updated_at: '2026-12-24T12:00:00Z',
    version_count: 1,
    content: doc.content,
    design: doc.design,
    ...overrides,
  };
}

function renderEditor(resume: ResumeDetail) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ResumeEditorWorkspace initialResume={resume} debounceMs={60000} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Structured Resume Editor — All 12 Sections, Reorder & Validation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('edits all 12 resume sections and updates the live Draft Preview', async () => {
    renderEditor(makeResume());
    const preview = screen.getByLabelText('Resume draft preview');

    // 1. Personal Info + Custom Link
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Jordan Patel' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add link' }));
    fireEvent.change(screen.getByLabelText('Label'), { target: { value: 'Portfolio' } });
    fireEvent.change(screen.getByLabelText('URL'), { target: { value: 'https://jordan.dev' } });
    expect(within(preview).getByText('Jordan Patel')).toBeInTheDocument();
    expect(within(preview).getByText('Portfolio')).toBeInTheDocument();

    // 2. Summary
    fireEvent.click(screen.getByRole('button', { name: /^Summary/i }));
    fireEvent.change(screen.getByLabelText('Professional summary'), {
      target: { value: 'Distributed systems engineer.' },
    });
    expect(within(preview).getByText('Distributed systems engineer.')).toBeInTheDocument();

    // 3. Education
    fireEvent.click(screen.getByRole('button', { name: /^Education/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Add education' }));
    fireEvent.change(screen.getByLabelText('Institution'), { target: { value: 'MIT' } });
    expect(within(preview).getByText('MIT')).toBeInTheDocument();

    // 4. Work Experience
    fireEvent.click(screen.getByRole('button', { name: /^Experience/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Add experience' }));
    fireEvent.change(screen.getByLabelText('Position / Title'), {
      target: { value: 'Staff Engineer' },
    });
    expect(within(preview).getByText('Staff Engineer')).toBeInTheDocument();

    // 5. Internships
    fireEvent.click(screen.getByRole('button', { name: /^Internships/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Add internship' }));
    fireEvent.change(screen.getByLabelText('Role'), { target: { value: 'SWE Intern' } });
    expect(within(preview).getByText('SWE Intern')).toBeInTheDocument();

    // 6. Projects
    fireEvent.click(screen.getByRole('button', { name: /^Projects/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Add project' }));
    fireEvent.change(screen.getByLabelText('Project name'), { target: { value: 'Resutex' } });
    expect(within(preview).getByText('Resutex')).toBeInTheDocument();

    // 7. Skills
    fireEvent.click(screen.getByRole('button', { name: /^Skills/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Add skill group' }));
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'Backend' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add skill' }));
    fireEvent.change(screen.getByLabelText('Skills 1'), { target: { value: 'FastAPI' } });
    expect(within(preview).getByText(/FastAPI/)).toBeInTheDocument();

    // 8. Certifications
    fireEvent.click(screen.getByRole('button', { name: /^Certifications/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Add certification' }));
    fireEvent.change(screen.getByLabelText('Certification name'), { target: { value: 'AWS SAA' } });
    expect(within(preview).getByText('AWS SAA')).toBeInTheDocument();

    // 9. Achievements
    fireEvent.click(screen.getByRole('button', { name: /^Achievements/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Add achievement' }));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Top Innovator' } });
    expect(within(preview).getByText('Top Innovator')).toBeInTheDocument();

    // 10. Publications
    fireEvent.click(screen.getByRole('button', { name: /^Publications/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Add publication' }));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Safe TeX Pipelines' } });
    expect(within(preview).getByText('Safe TeX Pipelines')).toBeInTheDocument();

    // 11. Languages
    fireEvent.click(screen.getByRole('button', { name: /^Languages/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Add language' }));
    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'German' } });
    expect(within(preview).getByText(/German/)).toBeInTheDocument();

    // 12. Custom Sections + nested item
    fireEvent.click(screen.getByRole('button', { name: /^Custom/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Add custom section' }));
    fireEvent.change(screen.getByLabelText('Section title'), { target: { value: 'Volunteering' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add item' }));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Code Mentor' } });
    expect(within(preview).getByText('Volunteering')).toBeInTheDocument();
    expect(within(preview).getByText('Code Mentor')).toBeInTheDocument();
  });

  it('reorders and deletes entries and hides/restores optional sections without data loss', () => {
    const resume = makeResume();
    resume.content.languages = [
      { id: 'lang-1', language: 'English', proficiency: 'Native' },
      { id: 'lang-2', language: 'French', proficiency: 'Fluent' },
    ];
    renderEditor(resume);

    fireEvent.click(screen.getByRole('button', { name: /^Languages/i }));
    const preview = screen.getByLabelText('Resume draft preview');

    expect(within(preview).getByText(/English \(Native\) · French \(Fluent\)/)).toBeInTheDocument();

    // Reorder French above English using accessible Move Up control
    fireEvent.click(screen.getByRole('button', { name: 'Move French up' }));
    expect(within(preview).getByText(/French \(Fluent\) · English \(Native\)/)).toBeInTheDocument();

    // Hide Languages section -> removed from preview, data still in editor
    fireEvent.click(screen.getByRole('button', { name: 'Hide section' }));
    expect(within(preview).queryByText(/French \(Fluent\)/)).not.toBeInTheDocument();
    expect(screen.getByText('Hidden in preview')).toBeInTheDocument();

    // Restore section -> data reappears intact
    fireEvent.click(screen.getByRole('button', { name: 'Restore section' }));
    expect(within(preview).getByText(/French \(Fluent\) · English \(Native\)/)).toBeInTheDocument();

    // Delete French entry
    fireEvent.click(screen.getByRole('button', { name: 'Delete French' }));
    expect(within(preview).queryByText(/French \(Fluent\)/)).not.toBeInTheDocument();
    expect(within(preview).getByText(/English \(Native\)/)).toBeInTheDocument();
  });

  it('validates invalid email and URL fields with inline errors', async () => {
    renderEditor(makeResume());

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'not-an-email' } });
    fireEvent.change(screen.getByLabelText('Website / Portfolio'), {
      target: { value: 'javascript:alert(1)' },
    });

    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();
    expect(await screen.findByText('Enter a valid http(s) URL.')).toBeInTheDocument();
    expect(screen.getByText('Fix validation errors')).toBeInTheDocument();
  });
});
