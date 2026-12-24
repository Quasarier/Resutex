import { z } from 'zod';

import {
  achievementEntrySchema,
  certificationEntrySchema,
  customLinkSchema,
  customSectionItemSchema,
  customSectionSchema,
  educationEntrySchema,
  internshipEntrySchema,
  languageEntrySchema,
  personalInfoSchema,
  projectEntrySchema,
  publicationEntrySchema,
  resumeContentSchema,
  skillGroupSchema,
  summarySectionSchema,
  workExperienceEntrySchema,
} from '@/schemas/resume';

const optionalEmailSchema = z
  .string()
  .refine((val) => val.trim() === '' || z.string().email().safeParse(val.trim()).success, {
    message: 'Enter a valid email address.',
  });

const optionalHttpUrlSchema = z.string().refine(
  (val) => {
    const trimmed = val.trim();
    if (!trimmed) return true;
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  },
  { message: 'Enter a valid http(s) URL.' },
);

export const editorCustomLinkSchema = customLinkSchema.extend({
  url: optionalHttpUrlSchema,
});

export const editorPersonalInfoSchema = personalInfoSchema.extend({
  email: optionalEmailSchema,
  website: optionalHttpUrlSchema,
  linkedin: optionalHttpUrlSchema,
  github: optionalHttpUrlSchema,
  customLinks: z.array(editorCustomLinkSchema),
});

export const editorProjectEntrySchema = projectEntrySchema.extend({
  url: optionalHttpUrlSchema,
  repositoryUrl: optionalHttpUrlSchema,
});

export const editorCertificationEntrySchema = certificationEntrySchema.extend({
  url: optionalHttpUrlSchema,
});

export const editorPublicationEntrySchema = publicationEntrySchema.extend({
  url: optionalHttpUrlSchema,
});

export const editorCustomSectionItemSchema = customSectionItemSchema.extend({
  url: optionalHttpUrlSchema,
});

export const editorCustomSectionSchema = customSectionSchema.extend({
  items: z.array(editorCustomSectionItemSchema),
});

export const editorContentSchema = resumeContentSchema.extend({
  personalInfo: editorPersonalInfoSchema,
  summary: summarySectionSchema,
  education: z.array(educationEntrySchema),
  workExperience: z.array(workExperienceEntrySchema),
  internships: z.array(internshipEntrySchema),
  projects: z.array(editorProjectEntrySchema),
  skills: z.array(skillGroupSchema),
  certifications: z.array(editorCertificationEntrySchema),
  achievements: z.array(achievementEntrySchema),
  publications: z.array(editorPublicationEntrySchema),
  languages: z.array(languageEntrySchema),
  customSections: z.array(editorCustomSectionSchema),
});

export type EditorContentValues = z.infer<typeof editorContentSchema>;
