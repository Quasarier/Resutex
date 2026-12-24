import type { FontOption, TemplateMetadata } from '@/features/templates/api';
import { normalizeSectionOrder } from '@/features/editor/sectionMeta';
import type {
  ContentDensity,
  DateFormat,
  FontFamilyId,
  ResumeContent,
  ResumeDesign,
  TemplateId,
} from '@/schemas/resume';
import { DEFAULT_SECTION_ORDER } from '@/schemas/resume';

export const FONT_OPTIONS: FontOption[] = [
  {
    id: 'inter',
    label: 'Inter',
    category: 'sans',
    cssStack: '"Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    description: 'Crisp neo-grotesque sans-serif ideal for modern and minimalist resumes.',
  },
  {
    id: 'source-serif-4',
    label: 'Source Serif 4',
    category: 'serif',
    cssStack: '"Source Serif 4", Georgia, "Times New Roman", Times, serif',
    description: 'Editorial serif with strong legibility for classic and executive layouts.',
  },
  {
    id: 'ibm-plex-sans',
    label: 'IBM Plex Sans',
    category: 'sans',
    cssStack: '"IBM Plex Sans", ui-sans-serif, system-ui, "Segoe UI", Roboto, sans-serif',
    description: 'Clean humanist grotesque tailored for technical and product resumes.',
  },
  {
    id: 'jetbrains-mono',
    label: 'JetBrains Mono',
    category: 'mono',
    cssStack: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    description: 'Balanced monospace suited for code-adjacent headings and stack badges.',
  },
  {
    id: 'liberation-serif',
    label: 'Liberation Serif',
    category: 'serif',
    cssStack: '"Liberation Serif", "Times New Roman", Georgia, Times, serif',
    description: 'Traditional metric-compatible serif widely favored in academic CVs.',
  },
  {
    id: 'tex-gyre-heros',
    label: 'TeX Gyre Heros',
    category: 'sans',
    cssStack: '"TeX Gyre Heros", "Helvetica Neue", Helvetica, Arial, sans-serif',
    description: 'Sharp Helvetica-class sans-serif suited for compact, dense layouts.',
  },
];

export const FONT_STACKS: Record<FontFamilyId, string> = Object.fromEntries(
  FONT_OPTIONS.map((font) => [font.id, font.cssStack]),
) as Record<FontFamilyId, string>;

export const ACCENT_PRESETS = [
  { label: 'Classic Navy', value: '#1E3A8A' },
  { label: 'Teal Slate', value: '#0F766E' },
  { label: 'Cobalt Blue', value: '#2563EB' },
  { label: 'Academic Oxblood', value: '#7C2D12' },
  { label: 'Graphite', value: '#334155' },
  { label: 'Emerald', value: '#047857' },
  { label: 'Plum', value: '#6D28D9' },
] as const;

export const FALLBACK_TEMPLATES: TemplateMetadata[] = [
  {
    id: 'classic',
    name: 'Classic',
    tagline: 'Timeless single-column authority',
    description:
      'Traditional centered header, serif hierarchy, and crisp horizontal rules designed for corporate, finance, consulting, and executive roles.',
    category: 'Traditional',
    layoutType: 'single_column_centered',
    supportedPageSizes: ['A4', 'Letter'],
    recommendedFor: ['Executives', 'Finance', 'Consulting', 'General'],
    supportedSettings: [],
    defaultDesign: {
      templateId: 'classic',
      pageSize: 'A4',
      fontFamily: 'source-serif-4',
      fontSizePt: 10,
      headingScale: 1.2,
      lineSpacing: 1.2,
      sectionSpacingPt: 13,
      marginsMm: { top: 16, right: 16, bottom: 16, left: 16 },
      primaryColor: '#0F172A',
      accentColor: '#1E3A8A',
      textColor: '#1E293B',
      headingStyle: 'uppercase_rule',
      density: 'balanced',
      dateFormat: 'month_year',
      locationFormat: 'right_aligned',
      sectionOrder: [...DEFAULT_SECTION_ORDER],
      hiddenSections: [],
    },
  },
  {
    id: 'academic',
    name: 'Academic',
    tagline: 'Structured CV with left date rail',
    description:
      'Two-column date-rail composition aligning years in the left margin to keep publications, education, research, and fellowships effortless to scan.',
    category: 'Academic',
    layoutType: 'date_rail',
    supportedPageSizes: ['A4', 'Letter'],
    recommendedFor: ['Researchers', 'PhD Candidates', 'Faculty', 'Scientists'],
    supportedSettings: [],
    defaultDesign: {
      templateId: 'academic',
      pageSize: 'A4',
      fontFamily: 'liberation-serif',
      fontSizePt: 9.8,
      headingScale: 1.22,
      lineSpacing: 1.22,
      sectionSpacingPt: 14,
      marginsMm: { top: 18, right: 16, bottom: 18, left: 16 },
      primaryColor: '#111827',
      accentColor: '#7C2D12',
      textColor: '#1F2937',
      headingStyle: 'underline',
      density: 'comfortable',
      dateFormat: 'year_only',
      locationFormat: 'inline',
      sectionOrder: [
        'education',
        'publications',
        'workExperience',
        'internships',
        'projects',
        'achievements',
        'certifications',
        'skills',
        'languages',
        'summary',
        'customSections',
      ],
      hiddenSections: [],
    },
  },
  {
    id: 'modern',
    name: 'Modern',
    tagline: 'Asymmetric sidebar with accent band',
    description:
      'Contemporary two-column layout pairing a tinted sidebar for contact, skills, languages, and certifications with a bold primary experience column.',
    category: 'Contemporary',
    layoutType: 'two_column_sidebar',
    supportedPageSizes: ['A4', 'Letter'],
    recommendedFor: ['Product', 'Design', 'Marketing', 'Tech Leads'],
    supportedSettings: [],
    defaultDesign: {
      templateId: 'modern',
      pageSize: 'A4',
      fontFamily: 'inter',
      fontSizePt: 9.5,
      headingScale: 1.25,
      lineSpacing: 1.18,
      sectionSpacingPt: 12,
      marginsMm: { top: 12, right: 12, bottom: 12, left: 12 },
      primaryColor: '#0F172A',
      accentColor: '#0F766E',
      textColor: '#334155',
      headingStyle: 'left_bar',
      density: 'balanced',
      dateFormat: 'month_year',
      locationFormat: 'below',
      sectionOrder: [
        'summary',
        'workExperience',
        'internships',
        'projects',
        'education',
        'skills',
        'certifications',
        'achievements',
        'publications',
        'languages',
        'customSections',
      ],
      hiddenSections: [],
    },
  },
  {
    id: 'minimal',
    name: 'Minimal',
    tagline: 'Swiss typography, maximum clarity',
    description:
      'Restrained editorial composition featuring left-aligned hierarchy, generous whitespace, and quiet micro-spaced section labels free of ornament.',
    category: 'Editorial',
    layoutType: 'editorial_minimal',
    supportedPageSizes: ['A4', 'Letter'],
    recommendedFor: ['Designers', 'Writers', 'Strategy', 'Founders'],
    supportedSettings: [],
    defaultDesign: {
      templateId: 'minimal',
      pageSize: 'A4',
      fontFamily: 'inter',
      fontSizePt: 9.5,
      headingScale: 1.18,
      lineSpacing: 1.32,
      sectionSpacingPt: 18,
      marginsMm: { top: 20, right: 20, bottom: 20, left: 20 },
      primaryColor: '#18181B',
      accentColor: '#52525B',
      textColor: '#27272A',
      headingStyle: 'clean',
      density: 'comfortable',
      dateFormat: 'month_year',
      locationFormat: 'inline',
      sectionOrder: [
        'summary',
        'workExperience',
        'projects',
        'education',
        'skills',
        'internships',
        'achievements',
        'publications',
        'certifications',
        'languages',
        'customSections',
      ],
      hiddenSections: [],
    },
  },
  {
    id: 'technical',
    name: 'Technical',
    tagline: 'Built for engineering clarity',
    description:
      'High-signal software engineering layout featuring a crisp left accent header, 2-column skill matrix, and monospace technology stack badges on projects.',
    category: 'Engineering',
    layoutType: 'technical_grid',
    supportedPageSizes: ['A4', 'Letter'],
    recommendedFor: ['Software Engineers', 'Systems', 'DevOps', 'Data/ML'],
    supportedSettings: [],
    defaultDesign: {
      templateId: 'technical',
      pageSize: 'Letter',
      fontFamily: 'ibm-plex-sans',
      fontSizePt: 9.5,
      headingScale: 1.15,
      lineSpacing: 1.14,
      sectionSpacingPt: 10,
      marginsMm: { top: 12, right: 14, bottom: 12, left: 14 },
      primaryColor: '#0F172A',
      accentColor: '#2563EB',
      textColor: '#1E293B',
      headingStyle: 'pill',
      density: 'balanced',
      dateFormat: 'iso',
      locationFormat: 'right_aligned',
      sectionOrder: [
        'summary',
        'skills',
        'workExperience',
        'projects',
        'internships',
        'education',
        'certifications',
        'publications',
        'achievements',
        'languages',
        'customSections',
      ],
      hiddenSections: [],
    },
  },
  {
    id: 'compact',
    name: 'Compact',
    tagline: 'Dense single-page efficiency',
    description:
      'Space-optimized layout with a split two-column header, condensed vertical rhythm, and inline lists to fit extensive experience cleanly onto one page.',
    category: 'High Density',
    layoutType: 'compact_split_header',
    supportedPageSizes: ['A4', 'Letter'],
    recommendedFor: ['Senior Engineers', 'Career Switchers', 'One-Page Resumes'],
    supportedSettings: [],
    defaultDesign: {
      templateId: 'compact',
      pageSize: 'Letter',
      fontFamily: 'tex-gyre-heros',
      fontSizePt: 8.8,
      headingScale: 1.12,
      lineSpacing: 1.08,
      sectionSpacingPt: 7,
      marginsMm: { top: 10, right: 11, bottom: 10, left: 11 },
      primaryColor: '#111827',
      accentColor: '#334155',
      textColor: '#1F2937',
      headingStyle: 'uppercase_rule',
      density: 'compact',
      dateFormat: 'iso',
      locationFormat: 'inline',
      sectionOrder: [
        'summary',
        'workExperience',
        'projects',
        'skills',
        'education',
        'internships',
        'certifications',
        'achievements',
        'publications',
        'languages',
        'customSections',
      ],
      hiddenSections: [],
    },
  },
];

export const SAMPLE_PREVIEW_CONTENT: ResumeContent = {
  personalInfo: {
    fullName: 'Maya Lin',
    headline: 'Senior Distributed Systems Engineer',
    email: 'maya.lin@example.com',
    phone: '+1 (415) 555-0148',
    location: 'San Francisco, CA',
    website: 'https://mayalin.dev',
    linkedin: 'https://linkedin.com/in/maya-lin',
    github: 'https://github.com/maya-lin',
    customLinks: [{ id: 's-link-1', label: 'Google Scholar', url: 'https://scholar.google.com' }],
  },
  summary: {
    text: 'Systems engineer with 8+ years building reliable backend services, developer tooling, and high-throughput document pipelines.',
  },
  education: [
    {
      id: 's-edu-1',
      institution: 'University of Washington',
      degree: 'M.S.',
      fieldOfStudy: 'Computer Science',
      location: 'Seattle, WA',
      startDate: '2016-09',
      endDate: '2018-06',
      current: false,
      gpa: '3.9/4.0',
      highlights: ['Research focus on deterministic distributed consensus'],
    },
  ],
  workExperience: [
    {
      id: 's-work-1',
      company: 'Northstar Cloud',
      position: 'Staff Software Engineer',
      location: 'San Francisco, CA',
      startDate: '2021-03',
      endDate: '',
      current: true,
      summary: 'Led architecture for multi-tenant document rendering services.',
      highlights: [
        'Cut p99 build latency 62% via content-addressable artifact caching.',
        'Mentored 6 engineers across platform reliability and API design.',
      ],
    },
    {
      id: 's-work-2',
      company: 'Civic Data Systems',
      position: 'Software Engineer II',
      location: 'Seattle, WA',
      startDate: '2018-07',
      endDate: '2021-02',
      current: false,
      summary: 'Built ingestion pipelines processing 4M+ daily records.',
      highlights: ['Improved schema validation accuracy and cut pager volume by 45%.'],
    },
  ],
  internships: [],
  projects: [
    {
      id: 's-proj-1',
      name: 'SchemaLint',
      role: 'Creator',
      url: 'https://example.com/schemalint',
      repositoryUrl: 'https://github.com/maya-lin/schemalint',
      startDate: '2023-01',
      endDate: '2024-04',
      technologies: ['Python', 'TypeScript', 'PostgreSQL', 'Docker'],
      description: 'Cross-language JSON Schema parity verification CLI.',
      highlights: ['Adopted by 18 internal teams for CI contract enforcement.'],
    },
  ],
  skills: [
    { id: 's-sk-1', category: 'Languages', items: ['Python', 'TypeScript', 'Go', 'SQL'] },
    { id: 's-sk-2', category: 'Systems', items: ['PostgreSQL', 'Redis', 'Docker', 'Linux'] },
  ],
  certifications: [
    {
      id: 's-cert-1',
      name: 'AWS Solutions Architect — Associate',
      issuer: 'Amazon Web Services',
      issueDate: '2023-05',
      expirationDate: '2026-05',
      credentialId: 'SAA-9810',
      url: '',
    },
  ],
  achievements: [
    {
      id: 's-ach-1',
      title: 'Platform Engineering Excellence Award',
      issuer: 'Northstar Cloud',
      date: '2024-01',
      description: 'Recognized for zero-downtime database migration.',
    },
  ],
  publications: [
    {
      id: 's-pub-1',
      title: 'Deterministic Sandboxed Typesetting for Web Platforms',
      publisher: 'Systems Engineering Review',
      releaseDate: '2024-02',
      url: '',
      authors: ['M. Lin', 'R. Kapoor'],
      summary: 'Practical isolation patterns for reproducible document builds.',
    },
  ],
  languages: [
    { id: 's-lang-1', language: 'English', proficiency: 'Native' },
    { id: 's-lang-2', language: 'Mandarin', proficiency: 'Fluent' },
  ],
  customSections: [],
};

export function findTemplateMeta(
  templateId: TemplateId | string,
  catalog: TemplateMetadata[] = FALLBACK_TEMPLATES,
): TemplateMetadata {
  return (
    catalog.find((item) => item.id === templateId) ??
    FALLBACK_TEMPLATES.find((item) => item.id === templateId) ??
    FALLBACK_TEMPLATES[0]!
  );
}

export function normalizeFullDesign(
  design: Partial<ResumeDesign> & Pick<ResumeDesign, 'templateId'>,
  catalog: TemplateMetadata[] = FALLBACK_TEMPLATES,
): ResumeDesign {
  const base = findTemplateMeta(design.templateId, catalog).defaultDesign;
  return {
    ...base,
    ...design,
    templateId: (design.templateId ?? base.templateId) as TemplateId,
    marginsMm: {
      top: design.marginsMm?.top ?? base.marginsMm.top,
      right: design.marginsMm?.right ?? base.marginsMm.right,
      bottom: design.marginsMm?.bottom ?? base.marginsMm.bottom,
      left: design.marginsMm?.left ?? base.marginsMm.left,
    },
    primaryColor: design.primaryColor ?? base.primaryColor,
    accentColor: design.accentColor ?? base.accentColor,
    textColor: design.textColor ?? base.textColor,
    headingStyle: design.headingStyle ?? base.headingStyle,
    density: design.density ?? base.density,
    dateFormat: design.dateFormat ?? base.dateFormat,
    locationFormat: design.locationFormat ?? base.locationFormat,
    sectionOrder: normalizeSectionOrder(design.sectionOrder ?? base.sectionOrder),
    hiddenSections: design.hiddenSections ?? [],
  };
}

export function applyTemplateSelection(
  currentDesign: ResumeDesign,
  template: TemplateMetadata,
  options?: { preserveSectionConfig?: boolean },
): ResumeDesign {
  const preserve = options?.preserveSectionConfig ?? true;
  return {
    ...template.defaultDesign,
    marginsMm: { ...template.defaultDesign.marginsMm },
    sectionOrder: preserve
      ? normalizeSectionOrder(currentDesign.sectionOrder)
      : normalizeSectionOrder(template.defaultDesign.sectionOrder),
    hiddenSections: preserve
      ? [...(currentDesign.hiddenSections ?? [])]
      : [...(template.defaultDesign.hiddenSections ?? [])],
  };
}

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export function formatResumeDate(raw: string, format: DateFormat): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  const isoMonthMatch = /^(\d{4})-(\d{2})(?:-\d{2})?$/.exec(trimmed);
  if (!isoMonthMatch) {
    return trimmed;
  }

  const year = isoMonthMatch[1]!;
  const monthIdx = Number.parseInt(isoMonthMatch[2]!, 10) - 1;
  const monthNum = isoMonthMatch[2]!;

  if (format === 'year_only') {
    return year;
  }
  if (format === 'iso') {
    return `${year}-${monthNum}`;
  }
  const monthLabel = MONTH_NAMES[monthIdx];
  return monthLabel ? `${monthLabel} ${year}` : `${year}-${monthNum}`;
}

export function formatDateRange(
  start: string,
  end: string,
  current: boolean,
  format: DateFormat,
): string {
  const formattedStart = formatResumeDate(start, format);
  const formattedEnd = current ? 'Present' : formatResumeDate(end, format);
  if (formattedStart && formattedEnd) return `${formattedStart} – ${formattedEnd}`;
  return formattedStart || formattedEnd || '';
}

export function getDensityMetrics(density: ContentDensity): {
  entryGapPx: number;
  bulletGapPx: number;
  headerGapPx: number;
} {
  if (density === 'compact') {
    return { entryGapPx: 6, bulletGapPx: 1, headerGapPx: 8 };
  }
  if (density === 'comfortable') {
    return { entryGapPx: 13, bulletGapPx: 4, headerGapPx: 16 };
  }
  return { entryGapPx: 9, bulletGapPx: 2, headerGapPx: 12 };
}
