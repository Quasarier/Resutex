import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { TemplateRenderer } from '@/features/templates/designs/TemplateRenderer';
import { FALLBACK_TEMPLATES, SAMPLE_PREVIEW_CONTENT } from '@/features/templates/designTokens';
import type { ResumeContent } from '@/schemas/resume';

const COMPLETE_CONTENT: ResumeContent = {
  ...SAMPLE_PREVIEW_CONTENT,
  internships: [
    {
      id: 'int-1',
      company: 'Test Labs',
      role: 'Research Intern',
      location: 'Boston, MA',
      startDate: '2017-06',
      endDate: '2017-09',
      current: false,
      summary: 'Built evaluation suite.',
      highlights: ['Improved throughput by 20%.'],
    },
  ],
  customSections: [
    {
      id: 'cs-1',
      title: 'Volunteering',
      items: [
        {
          id: 'csi-1',
          title: 'Mentor',
          subtitle: 'Code Club',
          dateRange: '2022 – Present',
          location: 'Remote',
          url: '',
          description: 'Mentored junior engineers.',
          highlights: ['Reviewed 15+ projects.'],
        },
      ],
    },
  ],
};

describe('Resume Templates — Six Distinct Designs', () => {
  it.each(FALLBACK_TEMPLATES)('renders all 12 sections in $name ($id) template', (template) => {
    const { container } = render(
      <TemplateRenderer content={COMPLETE_CONTENT} design={template.defaultDesign} />,
    );

    const root = container.querySelector(`[data-template="${template.id}"]`);
    expect(root).not.toBeNull();
    expect(root?.getAttribute('data-layout')).toBeTruthy();

    const bySection = (key: string) => container.querySelector(`[data-section="${key}"]`);
    expect(screen.getByText('Maya Lin')).toBeInTheDocument();
    expect(bySection('summary')?.textContent).toContain('Systems engineer');
    expect(bySection('workExperience')?.textContent).toContain('Northstar Cloud');
    expect(bySection('education')?.textContent).toContain('University of Washington');
    expect(bySection('internships')?.textContent).toContain('Research Intern');
    expect(bySection('projects')?.textContent).toContain('SchemaLint');
    expect(bySection('skills')?.textContent).toContain('PostgreSQL');
    expect(bySection('certifications')?.textContent).toContain('AWS Solutions Architect');
    expect(bySection('achievements')?.textContent).toContain(
      'Platform Engineering Excellence Award',
    );
    expect(bySection('publications')?.textContent).toContain(
      'Deterministic Sandboxed Typesetting',
    );
    expect(bySection('languages')?.textContent).toContain('Mandarin');
    expect(bySection('customSections')?.textContent).toContain('Volunteering');
    expect(bySection('customSections')?.textContent).toContain('Mentor');
  });

  it('uses distinct layout architectures across all six templates', () => {
    const layouts = FALLBACK_TEMPLATES.map((template) => {
      const { container, unmount } = render(
        <TemplateRenderer content={COMPLETE_CONTENT} design={template.defaultDesign} />,
      );
      const layout = container.firstElementChild?.getAttribute('data-layout');
      unmount();
      return layout;
    });

    expect(new Set(layouts).size).toBe(6);
  });

  it('respects hiddenSections and custom sectionOrder', () => {
    const classic = FALLBACK_TEMPLATES.find((t) => t.id === 'classic')!;
    const { container } = render(
      <TemplateRenderer
        content={COMPLETE_CONTENT}
        design={{
          ...classic.defaultDesign,
          hiddenSections: ['internships', 'publications'],
          sectionOrder: [
            'projects',
            'education',
            'workExperience',
            'summary',
            'skills',
            'certifications',
            'achievements',
            'languages',
            'customSections',
            'internships',
            'publications',
          ],
        }}
      />,
    );

    expect(container.querySelector('[data-section="internships"]')).toBeNull();
    expect(container.querySelector('[data-section="publications"]')).toBeNull();

    const renderedSections = Array.from(container.querySelectorAll('[data-section]')).map((el) =>
      el.getAttribute('data-section'),
    );
    expect(renderedSections.slice(0, 4)).toEqual([
      'projects',
      'education',
      'workExperience',
      'summary',
    ]);
  });

  it('applies dateFormat and locationFormat settings', () => {
    const classic = FALLBACK_TEMPLATES.find((t) => t.id === 'classic')!;

    const { rerender } = render(
      <TemplateRenderer
        content={COMPLETE_CONTENT}
        design={{ ...classic.defaultDesign, dateFormat: 'iso', locationFormat: 'inline' }}
      />,
    );
    expect(screen.getByText(/2021-03 – Present/)).toBeInTheDocument();
    expect(screen.getByText(/Northstar Cloud · San Francisco, CA/)).toBeInTheDocument();

    rerender(
      <TemplateRenderer
        content={COMPLETE_CONTENT}
        design={{ ...classic.defaultDesign, dateFormat: 'year_only', locationFormat: 'below' }}
      />,
    );
    expect(screen.getByText(/2021 – Present/)).toBeInTheDocument();

    rerender(
      <TemplateRenderer
        content={COMPLETE_CONTENT}
        design={{ ...classic.defaultDesign, dateFormat: 'month_year' }}
      />,
    );
    expect(screen.getByText(/Mar 2021 – Present/)).toBeInTheDocument();
  });
});
