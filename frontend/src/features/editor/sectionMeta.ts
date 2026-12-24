import type { ResumeContent, ResumeDesign } from '@/schemas/resume';
import { DEFAULT_SECTION_ORDER } from '@/schemas/resume';

export type ResumeSectionKey = keyof ResumeContent;
export type OrderableSectionKey = Exclude<ResumeSectionKey, 'personalInfo'>;

export interface SectionMetadata {
  key: ResumeSectionKey;
  label: string;
  shortLabel: string;
  description: string;
  canHide: boolean;
  canReorder: boolean;
}

export const SECTION_METADATA: Record<ResumeSectionKey, SectionMetadata> = {
  personalInfo: {
    key: 'personalInfo',
    label: 'Personal Information',
    shortLabel: 'Personal Info',
    description: 'Your name, headline, contact details, and profile links.',
    canHide: false,
    canReorder: false,
  },
  summary: {
    key: 'summary',
    label: 'Professional Summary',
    shortLabel: 'Summary',
    description: 'A concise overview of your background and core strengths.',
    canHide: true,
    canReorder: true,
  },
  education: {
    key: 'education',
    label: 'Education',
    shortLabel: 'Education',
    description: 'Academic degrees, institutions, dates, GPA, and highlights.',
    canHide: true,
    canReorder: true,
  },
  workExperience: {
    key: 'workExperience',
    label: 'Work Experience',
    shortLabel: 'Experience',
    description: 'Full-time roles, impact statements, and key accomplishments.',
    canHide: true,
    canReorder: true,
  },
  internships: {
    key: 'internships',
    label: 'Internships',
    shortLabel: 'Internships',
    description: 'Internship roles, responsibilities, and measurable outcomes.',
    canHide: true,
    canReorder: true,
  },
  projects: {
    key: 'projects',
    label: 'Projects',
    shortLabel: 'Projects',
    description: 'Selected technical or academic projects with links and stack.',
    canHide: true,
    canReorder: true,
  },
  skills: {
    key: 'skills',
    label: 'Technical Skills',
    shortLabel: 'Skills',
    description: 'Grouped skills, languages, frameworks, and tools.',
    canHide: true,
    canReorder: true,
  },
  certifications: {
    key: 'certifications',
    label: 'Certifications',
    shortLabel: 'Certifications',
    description: 'Verified licenses, credentials, and issuing organizations.',
    canHide: true,
    canReorder: true,
  },
  achievements: {
    key: 'achievements',
    label: 'Achievements',
    shortLabel: 'Achievements',
    description: 'Awards, honors, competitions, and recognitions.',
    canHide: true,
    canReorder: true,
  },
  publications: {
    key: 'publications',
    label: 'Publications',
    shortLabel: 'Publications',
    description: 'Papers, articles, talks, and authored research works.',
    canHide: true,
    canReorder: true,
  },
  languages: {
    key: 'languages',
    label: 'Languages',
    shortLabel: 'Languages',
    description: 'Spoken and written language proficiencies.',
    canHide: true,
    canReorder: true,
  },
  customSections: {
    key: 'customSections',
    label: 'Custom Sections',
    shortLabel: 'Custom',
    description: 'Flexible sections for volunteering, teaching, or open source.',
    canHide: true,
    canReorder: true,
  },
};

export function normalizeSectionOrder(order: string[] | undefined): OrderableSectionKey[] {
  const validSet = new Set<string>(DEFAULT_SECTION_ORDER);
  const seen = new Set<string>();
  const normalized: OrderableSectionKey[] = [];

  for (const key of order ?? []) {
    if (validSet.has(key) && !seen.has(key)) {
      seen.add(key);
      normalized.push(key as OrderableSectionKey);
    }
  }

  for (const fallback of DEFAULT_SECTION_ORDER) {
    if (!seen.has(fallback)) {
      normalized.push(fallback);
    }
  }

  return normalized;
}

export function normalizeDesign(design: ResumeDesign): ResumeDesign {
  return {
    ...design,
    sectionOrder: normalizeSectionOrder(design.sectionOrder),
    hiddenSections: design.hiddenSections ?? [],
  };
}

export function createEntryId(prefix = 'entry'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createEmptyCustomLink(): ResumeContent['personalInfo']['customLinks'][number] {
  return { id: createEntryId('link'), label: '', url: '' };
}

export function createEmptyEducation(): ResumeContent['education'][number] {
  return {
    id: createEntryId('edu'),
    institution: '',
    degree: '',
    fieldOfStudy: '',
    location: '',
    startDate: '',
    endDate: '',
    current: false,
    gpa: '',
    highlights: [],
  };
}

export function createEmptyWorkExperience(): ResumeContent['workExperience'][number] {
  return {
    id: createEntryId('work'),
    company: '',
    position: '',
    location: '',
    startDate: '',
    endDate: '',
    current: false,
    summary: '',
    highlights: [],
  };
}

export function createEmptyInternship(): ResumeContent['internships'][number] {
  return {
    id: createEntryId('intern'),
    company: '',
    role: '',
    location: '',
    startDate: '',
    endDate: '',
    current: false,
    summary: '',
    highlights: [],
  };
}

export function createEmptyProject(): ResumeContent['projects'][number] {
  return {
    id: createEntryId('proj'),
    name: '',
    role: '',
    url: '',
    repositoryUrl: '',
    startDate: '',
    endDate: '',
    technologies: [],
    description: '',
    highlights: [],
  };
}

export function createEmptySkillGroup(): ResumeContent['skills'][number] {
  return {
    id: createEntryId('skill'),
    category: '',
    items: [],
  };
}

export function createEmptyCertification(): ResumeContent['certifications'][number] {
  return {
    id: createEntryId('cert'),
    name: '',
    issuer: '',
    issueDate: '',
    expirationDate: '',
    credentialId: '',
    url: '',
  };
}

export function createEmptyAchievement(): ResumeContent['achievements'][number] {
  return {
    id: createEntryId('ach'),
    title: '',
    issuer: '',
    date: '',
    description: '',
  };
}

export function createEmptyPublication(): ResumeContent['publications'][number] {
  return {
    id: createEntryId('pub'),
    title: '',
    publisher: '',
    releaseDate: '',
    url: '',
    authors: [],
    summary: '',
  };
}

export function createEmptyLanguage(): ResumeContent['languages'][number] {
  return {
    id: createEntryId('lang'),
    language: '',
    proficiency: '',
  };
}

export function createEmptyCustomSectionItem(): ResumeContent['customSections'][number]['items'][number] {
  return {
    id: createEntryId('citem'),
    title: '',
    subtitle: '',
    dateRange: '',
    location: '',
    url: '',
    description: '',
    highlights: [],
  };
}

export function createEmptyCustomSection(): ResumeContent['customSections'][number] {
  return {
    id: createEntryId('csec'),
    title: '',
    items: [],
  };
}

export function getSectionCount(content: ResumeContent, key: ResumeSectionKey): number | null {
  if (key === 'personalInfo' || key === 'summary') return null;
  return content[key].length;
}
