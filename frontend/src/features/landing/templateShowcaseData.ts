export type PreviewTemplateId =
  | 'modern'
  | 'technical'
  | 'classic'
  | 'academic'
  | 'minimal'
  | 'compact';

export interface TemplateShowcaseItem {
  id: PreviewTemplateId;
  name: string;
  category: string;
  summary: string;
  accent: string;
  layoutHint: 'sidebar' | 'mono' | 'centered' | 'rail' | 'minimal' | 'dense';
}

export const TEMPLATE_SHOWCASE: readonly [TemplateShowcaseItem, ...TemplateShowcaseItem[]] = [
  {
    id: 'modern',
    name: 'Modern',
    category: 'Contemporary',
    summary:
      'A clean two-column look with a bold side panel for your skills, contact info, and education.',
    accent: '#0f766e',
    layoutHint: 'sidebar',
  },
  {
    id: 'technical',
    name: 'Technical',
    category: 'Skills-Forward',
    summary:
      'Organized skill badges and clear section dividers that make key strengths easy to scan.',
    accent: '#1d4ed8',
    layoutHint: 'mono',
  },
  {
    id: 'classic',
    name: 'Classic',
    category: 'Traditional',
    summary: 'Timeless centered heading with crisp dividing lines — a trusted fit for any industry.',
    accent: '#1e3a8a',
    layoutHint: 'centered',
  },
  {
    id: 'academic',
    name: 'Academic',
    category: 'Detailed CV',
    summary: 'Dates neatly aligned down the left side for education, research, teaching, and awards.',
    accent: '#7f1d1d',
    layoutHint: 'rail',
  },
  {
    id: 'minimal',
    name: 'Minimal',
    category: 'Clean & Airy',
    summary:
      'Generous breathing room and calm, uncluttered styling that keeps the focus on your story.',
    accent: '#334155',
    layoutHint: 'minimal',
  },
  {
    id: 'compact',
    name: 'Compact',
    category: 'One-Page Fit',
    summary:
      'Smart, balanced spacing built to fit rich career experience comfortably onto a single page.',
    accent: '#047857',
    layoutHint: 'dense',
  },
];
