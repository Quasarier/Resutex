import type { CSSProperties } from 'react';

import { normalizeSectionOrder, type OrderableSectionKey } from '@/features/editor/sectionMeta';
import { FONT_STACKS } from '@/features/templates/designTokens';
import type { ResumeContent, ResumeDesign } from '@/schemas/resume';

export type SectionVariant = 'standard' | 'date-rail' | 'compact' | 'technical' | 'sidebar';

const MM_TO_PX = 2.6; // Balanced screen preview scale matching A4/Letter proportion.

export const SECTION_TITLES: Record<OrderableSectionKey, string> = {
  summary: 'Summary',
  education: 'Education',
  workExperience: 'Work Experience',
  internships: 'Internships',
  projects: 'Projects',
  skills: 'Technical Skills',
  certifications: 'Certifications',
  achievements: 'Achievements',
  publications: 'Publications',
  languages: 'Languages',
  customSections: 'Additional Sections',
};

export function getSheetStyle(design: ResumeDesign): CSSProperties {
  const fontStack = FONT_STACKS[design.fontFamily] ?? FONT_STACKS.inter;
  const headingPt = Number((design.fontSizePt * design.headingScale).toFixed(2));
  return {
    fontFamily: fontStack,
    fontSize: `${design.fontSizePt}pt`,
    lineHeight: design.lineSpacing,
    color: design.textColor,
    paddingTop: `${Math.round(design.marginsMm.top * MM_TO_PX)}px`,
    paddingRight: `${Math.round(design.marginsMm.right * MM_TO_PX)}px`,
    paddingBottom: `${Math.round(design.marginsMm.bottom * MM_TO_PX)}px`,
    paddingLeft: `${Math.round(design.marginsMm.left * MM_TO_PX)}px`,
    ['--rt-primary' as string]: design.primaryColor,
    ['--rt-accent' as string]: design.accentColor,
    ['--rt-text' as string]: design.textColor,
    ['--rt-heading-pt' as string]: `${headingPt}pt`,
    ['--rt-section-gap' as string]: `${design.sectionSpacingPt}pt`,
  };
}

export function getPageWidthClass(pageSize: 'A4' | 'Letter'): string {
  return pageSize === 'Letter' ? 'max-w-[710px]' : 'max-w-[680px]';
}

export function getVisibleOrderedSections(design: ResumeDesign): OrderableSectionKey[] {
  const hiddenSet = new Set(design.hiddenSections ?? []);
  return normalizeSectionOrder(design.sectionOrder).filter((key) => !hiddenSet.has(key));
}

export function hasSectionData(content: ResumeContent, key: OrderableSectionKey): boolean {
  if (key === 'summary') return content.summary.text.trim().length > 0;
  return content[key].length > 0;
}

export function hasAnyVisibleContent(content: ResumeContent, design: ResumeDesign): boolean {
  const pi = content.personalInfo;
  if (
    pi.fullName.trim() ||
    pi.headline.trim() ||
    pi.email.trim() ||
    pi.phone.trim() ||
    pi.location.trim()
  ) {
    return true;
  }
  return getVisibleOrderedSections(design).some((key) => hasSectionData(content, key));
}

export function collectContactEntries(
  content: ResumeContent,
): Array<{ label: string; value: string }> {
  const pi = content.personalInfo;
  const entries: Array<{ label: string; value: string }> = [];
  if (pi.email.trim()) entries.push({ label: 'Email', value: pi.email.trim() });
  if (pi.phone.trim()) entries.push({ label: 'Phone', value: pi.phone.trim() });
  if (pi.location.trim()) entries.push({ label: 'Location', value: pi.location.trim() });
  if (pi.website.trim()) entries.push({ label: 'Web', value: pi.website.trim() });
  if (pi.linkedin.trim()) entries.push({ label: 'LinkedIn', value: pi.linkedin.trim() });
  if (pi.github.trim()) entries.push({ label: 'GitHub', value: pi.github.trim() });
  for (const link of pi.customLinks) {
    const val = link.label.trim() || link.url.trim();
    if (val) entries.push({ label: link.label.trim() || 'Link', value: val });
  }
  return entries;
}
