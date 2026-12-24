import { z } from 'zod';

export const DEFAULT_SECTION_ORDER = [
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
] as const;

export const TEMPLATE_IDS = [
  'classic',
  'academic',
  'modern',
  'minimal',
  'technical',
  'compact',
] as const;

export const FONT_FAMILY_IDS = [
  'inter',
  'source-serif-4',
  'ibm-plex-sans',
  'jetbrains-mono',
  'liberation-serif',
  'tex-gyre-heros',
] as const;

export const HEADING_STYLES = [
  'underline',
  'uppercase_rule',
  'left_bar',
  'clean',
  'pill',
] as const;

export const CONTENT_DENSITIES = ['comfortable', 'balanced', 'compact'] as const;
export const DATE_FORMATS = ['month_year', 'iso', 'year_only'] as const;
export const LOCATION_FORMATS = ['inline', 'right_aligned', 'below'] as const;

export type TemplateId = (typeof TEMPLATE_IDS)[number];
export type FontFamilyId = (typeof FONT_FAMILY_IDS)[number];
export type HeadingStyle = (typeof HEADING_STYLES)[number];
export type ContentDensity = (typeof CONTENT_DENSITIES)[number];
export type DateFormat = (typeof DATE_FORMATS)[number];
export type LocationFormat = (typeof LOCATION_FORMATS)[number];

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

export const customLinkSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().default(''),
    url: z.string().default(''),
  })
  .strict();

export const personalInfoSchema = z
  .object({
    fullName: z.string().default(''),
    headline: z.string().default(''),
    email: z.string().default(''),
    phone: z.string().default(''),
    location: z.string().default(''),
    website: z.string().default(''),
    linkedin: z.string().default(''),
    github: z.string().default(''),
    customLinks: z.array(customLinkSchema).default([]),
  })
  .strict();

export const summarySectionSchema = z
  .object({
    text: z.string().default(''),
  })
  .strict();

export const educationEntrySchema = z
  .object({
    id: z.string().min(1),
    institution: z.string().default(''),
    degree: z.string().default(''),
    fieldOfStudy: z.string().default(''),
    location: z.string().default(''),
    startDate: z.string().default(''),
    endDate: z.string().default(''),
    current: z.boolean().default(false),
    gpa: z.string().default(''),
    highlights: z.array(z.string()).default([]),
  })
  .strict();

export const workExperienceEntrySchema = z
  .object({
    id: z.string().min(1),
    company: z.string().default(''),
    position: z.string().default(''),
    location: z.string().default(''),
    startDate: z.string().default(''),
    endDate: z.string().default(''),
    current: z.boolean().default(false),
    summary: z.string().default(''),
    highlights: z.array(z.string()).default([]),
  })
  .strict();

export const internshipEntrySchema = z
  .object({
    id: z.string().min(1),
    company: z.string().default(''),
    role: z.string().default(''),
    location: z.string().default(''),
    startDate: z.string().default(''),
    endDate: z.string().default(''),
    current: z.boolean().default(false),
    summary: z.string().default(''),
    highlights: z.array(z.string()).default([]),
  })
  .strict();

export const projectEntrySchema = z
  .object({
    id: z.string().min(1),
    name: z.string().default(''),
    role: z.string().default(''),
    url: z.string().default(''),
    repositoryUrl: z.string().default(''),
    startDate: z.string().default(''),
    endDate: z.string().default(''),
    technologies: z.array(z.string()).default([]),
    description: z.string().default(''),
    highlights: z.array(z.string()).default([]),
  })
  .strict();

export const skillGroupSchema = z
  .object({
    id: z.string().min(1),
    category: z.string().default(''),
    items: z.array(z.string()).default([]),
  })
  .strict();

export const certificationEntrySchema = z
  .object({
    id: z.string().min(1),
    name: z.string().default(''),
    issuer: z.string().default(''),
    issueDate: z.string().default(''),
    expirationDate: z.string().default(''),
    credentialId: z.string().default(''),
    url: z.string().default(''),
  })
  .strict();

export const achievementEntrySchema = z
  .object({
    id: z.string().min(1),
    title: z.string().default(''),
    issuer: z.string().default(''),
    date: z.string().default(''),
    description: z.string().default(''),
  })
  .strict();

export const publicationEntrySchema = z
  .object({
    id: z.string().min(1),
    title: z.string().default(''),
    publisher: z.string().default(''),
    releaseDate: z.string().default(''),
    url: z.string().default(''),
    authors: z.array(z.string()).default([]),
    summary: z.string().default(''),
  })
  .strict();

export const languageEntrySchema = z
  .object({
    id: z.string().min(1),
    language: z.string().default(''),
    proficiency: z.string().default(''),
  })
  .strict();

export const customSectionItemSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().default(''),
    subtitle: z.string().default(''),
    dateRange: z.string().default(''),
    location: z.string().default(''),
    url: z.string().default(''),
    description: z.string().default(''),
    highlights: z.array(z.string()).default([]),
  })
  .strict();

export const customSectionSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().default(''),
    items: z.array(customSectionItemSchema).default([]),
  })
  .strict();

export const resumeContentSchema = z
  .object({
    personalInfo: personalInfoSchema,
    summary: summarySectionSchema,
    education: z.array(educationEntrySchema).default([]),
    workExperience: z.array(workExperienceEntrySchema).default([]),
    internships: z.array(internshipEntrySchema).default([]),
    projects: z.array(projectEntrySchema).default([]),
    skills: z.array(skillGroupSchema).default([]),
    certifications: z.array(certificationEntrySchema).default([]),
    achievements: z.array(achievementEntrySchema).default([]),
    publications: z.array(publicationEntrySchema).default([]),
    languages: z.array(languageEntrySchema).default([]),
    customSections: z.array(customSectionSchema).default([]),
  })
  .strict();

export const marginsMmSchema = z
  .object({
    top: z.number().min(10).max(25),
    right: z.number().min(10).max(25),
    bottom: z.number().min(10).max(25),
    left: z.number().min(10).max(25),
  })
  .strict();

export const resumeDesignSchema = z
  .object({
    templateId: z.enum(TEMPLATE_IDS),
    pageSize: z.enum(['A4', 'Letter']),
    fontFamily: z.enum(FONT_FAMILY_IDS),
    fontSizePt: z.number().min(8.5).max(12),
    headingScale: z.number().min(1.0).max(1.6),
    lineSpacing: z.number().min(1.0).max(1.6),
    sectionSpacingPt: z.number().min(6).max(24),
    marginsMm: marginsMmSchema,
    accentColor: z.string().regex(HEX_COLOR_RE),
    primaryColor: z.string().regex(HEX_COLOR_RE).default('#0F172A'),
    textColor: z.string().regex(HEX_COLOR_RE).default('#1E293B'),
    headingStyle: z.enum(HEADING_STYLES).default('underline'),
    density: z.enum(CONTENT_DENSITIES).default('balanced'),
    dateFormat: z.enum(DATE_FORMATS).default('month_year'),
    locationFormat: z.enum(LOCATION_FORMATS).default('right_aligned'),
    sectionOrder: z.array(z.string()).default([...DEFAULT_SECTION_ORDER]),
    hiddenSections: z.array(z.string()).default([]),
  })
  .strict();

export const resumeDocumentV1Schema = z
  .object({
    schemaVersion: z.literal('1.0.0'),
    content: resumeContentSchema,
    design: resumeDesignSchema,
  })
  .strict();

export type ResumeContent = z.infer<typeof resumeContentSchema>;
export type ResumeDesign = z.infer<typeof resumeDesignSchema>;
export type ResumeDocumentV1 = z.infer<typeof resumeDocumentV1Schema>;

export function createEmptyResumeDocument(): ResumeDocumentV1 {
  return {
    schemaVersion: '1.0.0',
    content: {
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
    },
    design: {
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
  };
}
