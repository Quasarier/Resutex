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

export interface InkSwatch {
  id: string;
  name: string;
  hex: string;
}

export const INK_SWATCHES: readonly InkSwatch[] = [
  { id: 'teal', name: 'Teal', hex: '#0f766e' },
  { id: 'sapphire', name: 'Sapphire', hex: '#1d4ed8' },
  { id: 'copper', name: 'Copper', hex: '#b45309' },
  { id: 'burgundy', name: 'Burgundy', hex: '#7f1d1d' },
  { id: 'obsidian', name: 'Obsidian', hex: '#1e293b' },
];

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
