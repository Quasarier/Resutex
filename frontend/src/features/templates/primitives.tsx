import type { CSSProperties, ReactNode } from 'react';

import { normalizeSectionOrder, type OrderableSectionKey } from '@/features/editor/sectionMeta';
import {
  FONT_STACKS,
  formatDateRange,
  formatResumeDate,
  getDensityMetrics,
} from '@/features/templates/designTokens';
import type { ResumeContent, ResumeDesign } from '@/schemas/resume';

export type SectionVariant = 'standard' | 'date-rail' | 'compact' | 'technical' | 'sidebar';

const MM_TO_PX = 2.6; // Balanced screen preview scale matching A4/Letter proportion.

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

export function collectContactEntries(content: ResumeContent): Array<{ label: string; value: string }> {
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

export function SectionHeading({
  title,
  design,
  className = '',
}: {
  title: string;
  design: ResumeDesign;
  className?: string;
}) {
  const headingSize = `${Math.max(0.85, Math.min(1.25, design.headingScale * 0.78))}em`;

  switch (design.headingStyle) {
    case 'uppercase_rule':
      return (
        <h3
          className={`mb-2 border-b pb-0.5 font-bold uppercase tracking-[0.12em] ${className}`}
          style={{
            color: design.primaryColor,
            borderColor: design.accentColor,
            fontSize: headingSize,
          }}
        >
          {title}
        </h3>
      );
    case 'left_bar':
      return (
        <h3
          className={`mb-2 border-l-[3px] pl-2 font-bold tracking-tight ${className}`}
          style={{
            color: design.primaryColor,
            borderColor: design.accentColor,
            fontSize: headingSize,
          }}
        >
          {title}
        </h3>
      );
    case 'pill':
      return (
        <h3 className={`mb-2 ${className}`}>
          <span
            className="inline-block rounded px-2 py-0.5 font-semibold uppercase tracking-wider text-white"
            style={{
              backgroundColor: design.accentColor,
              fontSize: `calc(${headingSize} * 0.88)`,
            }}
          >
            {title}
          </span>
        </h3>
      );
    case 'clean':
      return (
        <h3
          className={`mb-2 font-semibold uppercase tracking-[0.16em] ${className}`}
          style={{
            color: design.accentColor,
            fontSize: `calc(${headingSize} * 0.85)`,
          }}
        >
          {title}
        </h3>
      );
    case 'underline':
    default:
      return (
        <h3
          className={`mb-2 border-b pb-1 font-semibold tracking-tight ${className}`}
          style={{
            color: design.primaryColor,
            borderColor: `${design.accentColor}66`,
            fontSize: headingSize,
          }}
        >
          {title}
        </h3>
      );
  }
}

export function BulletList({
  items,
  design,
  marker = 'disc',
}: {
  items: string[];
  design: ResumeDesign;
  marker?: 'disc' | 'dash';
}) {
  const cleaned = items.map((i) => i.trim()).filter(Boolean);
  if (cleaned.length === 0) return null;
  const density = getDensityMetrics(design.density);
  return (
    <ul
      className={marker === 'disc' ? 'list-disc pl-4' : 'space-y-0.5 pl-0'}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: `${density.bulletGapPx}px`,
        fontSize: '0.94em',
      }}
    >
      {cleaned.map((item, idx) => (
        <li key={idx} className={marker === 'dash' ? 'flex gap-1.5' : undefined}>
          {marker === 'dash' && (
            <span style={{ color: design.accentColor }} aria-hidden="true">
              –
            </span>
          )}
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function EntryHeader({
  title,
  subtitle,
  dateRange,
  location,
  design,
  hideDate = false,
}: {
  title: string;
  subtitle?: string;
  dateRange?: string;
  location?: string;
  design: ResumeDesign;
  hideDate?: boolean;
}) {
  const showDate = !hideDate && Boolean(dateRange);
  const showLocation = Boolean(location);

  if (design.locationFormat === 'below') {
    return (
      <div className="space-y-0.5">
        <div className="flex items-baseline justify-between gap-2">
          <p className="font-semibold" style={{ color: design.primaryColor }}>
            {title}
          </p>
          {showDate && <span className="shrink-0 text-[0.88em] opacity-75">{dateRange}</span>}
        </div>
        {subtitle && <p className="text-[0.93em] font-medium opacity-90">{subtitle}</p>}
        {showLocation && <p className="text-[0.86em] opacity-70">{location}</p>}
      </div>
    );
  }

  if (design.locationFormat === 'inline') {
    return (
      <div className="space-y-0.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2">
          <p className="font-semibold" style={{ color: design.primaryColor }}>
            {title}
          </p>
          {showDate && <span className="shrink-0 text-[0.88em] opacity-75">{dateRange}</span>}
        </div>
        {(subtitle || showLocation) && (
          <p className="text-[0.92em] opacity-85">
            {[subtitle, location].filter(Boolean).join(' · ')}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-0.5">
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-semibold" style={{ color: design.primaryColor }}>
          {title}
        </p>
        {showDate && <span className="shrink-0 text-[0.88em] opacity-75">{dateRange}</span>}
      </div>
      {(subtitle || showLocation) && (
        <div className="flex items-baseline justify-between gap-2 text-[0.92em]">
          <span className="italic opacity-90">{subtitle}</span>
          {showLocation && <span className="shrink-0 text-[0.92em] opacity-70">{location}</span>}
        </div>
      )}
    </div>
  );
}

function EntryWrapper({
  variant,
  dateRange,
  children,
}: {
  variant: SectionVariant;
  dateRange?: string;
  children: ReactNode;
}) {
  if (variant === 'date-rail') {
    return (
      <div className="grid grid-cols-[88px_1fr] gap-3">
        <div className="pt-0.5 text-[0.86em] font-medium opacity-70">{dateRange || '—'}</div>
        <div className="min-w-0 space-y-1">{children}</div>
      </div>
    );
  }
  return <div className="space-y-1">{children}</div>;
}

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

export function renderSectionContent(
  sectionKey: OrderableSectionKey,
  content: ResumeContent,
  design: ResumeDesign,
  variant: SectionVariant = 'standard',
): ReactNode {
  if (!hasSectionData(content, sectionKey)) return null;
  const density = getDensityMetrics(design.density);
  const gapStyle: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: `${density.entryGapPx}px`,
  };
  const bulletMarker = variant === 'technical' || variant === 'compact' ? 'dash' : 'disc';

  switch (sectionKey) {
    case 'summary':
      return (
        <section key={sectionKey} data-section="summary">
          <SectionHeading title={SECTION_TITLES.summary} design={design} />
          <p className="whitespace-pre-line text-[0.96em]">{content.summary.text}</p>
        </section>
      );

    case 'education':
      return (
        <section key={sectionKey} data-section="education">
          <SectionHeading title={SECTION_TITLES.education} design={design} />
          <div style={gapStyle}>
            {content.education.map((edu) => {
              const dates = formatDateRange(
                edu.startDate,
                edu.endDate,
                edu.current,
                design.dateFormat,
              );
              const sub = [
                [edu.degree, edu.fieldOfStudy].filter(Boolean).join(' in '),
                edu.gpa ? `GPA: ${edu.gpa}` : '',
              ]
                .filter(Boolean)
                .join(' · ');
              return (
                <EntryWrapper key={edu.id} variant={variant} dateRange={dates}>
                  <EntryHeader
                    title={edu.institution || 'Institution'}
                    subtitle={sub}
                    dateRange={dates}
                    location={edu.location}
                    design={design}
                    hideDate={variant === 'date-rail'}
                  />
                  <BulletList items={edu.highlights} design={design} marker={bulletMarker} />
                </EntryWrapper>
              );
            })}
          </div>
        </section>
      );

    case 'workExperience':
      return (
        <section key={sectionKey} data-section="workExperience">
          <SectionHeading title={SECTION_TITLES.workExperience} design={design} />
          <div style={gapStyle}>
            {content.workExperience.map((item) => {
              const dates = formatDateRange(
                item.startDate,
                item.endDate,
                item.current,
                design.dateFormat,
              );
              return (
                <EntryWrapper key={item.id} variant={variant} dateRange={dates}>
                  <EntryHeader
                    title={item.position || 'Position'}
                    subtitle={item.company}
                    dateRange={dates}
                    location={item.location}
                    design={design}
                    hideDate={variant === 'date-rail'}
                  />
                  {item.summary && <p className="text-[0.94em]">{item.summary}</p>}
                  <BulletList items={item.highlights} design={design} marker={bulletMarker} />
                </EntryWrapper>
              );
            })}
          </div>
        </section>
      );

    case 'internships':
      return (
        <section key={sectionKey} data-section="internships">
          <SectionHeading title={SECTION_TITLES.internships} design={design} />
          <div style={gapStyle}>
            {content.internships.map((item) => {
              const dates = formatDateRange(
                item.startDate,
                item.endDate,
                item.current,
                design.dateFormat,
              );
              return (
                <EntryWrapper key={item.id} variant={variant} dateRange={dates}>
                  <EntryHeader
                    title={item.role || 'Role'}
                    subtitle={item.company}
                    dateRange={dates}
                    location={item.location}
                    design={design}
                    hideDate={variant === 'date-rail'}
                  />
                  {item.summary && <p className="text-[0.94em]">{item.summary}</p>}
                  <BulletList items={item.highlights} design={design} marker={bulletMarker} />
                </EntryWrapper>
              );
            })}
          </div>
        </section>
      );

    case 'projects':
      return (
        <section key={sectionKey} data-section="projects">
          <SectionHeading title={SECTION_TITLES.projects} design={design} />
          <div style={gapStyle}>
            {content.projects.map((proj) => {
              const dates = formatDateRange(
                proj.startDate,
                proj.endDate,
                false,
                design.dateFormat,
              );
              const techs = proj.technologies.map((t) => t.trim()).filter(Boolean);
              return (
                <EntryWrapper key={proj.id} variant={variant} dateRange={dates}>
                  <EntryHeader
                    title={proj.name || 'Project'}
                    subtitle={proj.role}
                    dateRange={dates}
                    location={variant === 'technical' ? proj.repositoryUrl || proj.url : undefined}
                    design={design}
                    hideDate={variant === 'date-rail'}
                  />
                  {techs.length > 0 &&
                    (variant === 'technical' ? (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {techs.map((tech, idx) => (
                          <span
                            key={idx}
                            className="rounded border px-1.5 py-0.2 text-[0.8em]"
                            style={{
                              fontFamily: FONT_STACKS['jetbrains-mono'],
                              borderColor: `${design.accentColor}40`,
                              color: design.primaryColor,
                              backgroundColor: `${design.accentColor}0D`,
                            }}
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[0.86em] font-medium opacity-70">{techs.join(' · ')}</p>
                    ))}
                  {proj.description && <p className="text-[0.94em]">{proj.description}</p>}
                  <BulletList items={proj.highlights} design={design} marker={bulletMarker} />
                </EntryWrapper>
              );
            })}
          </div>
        </section>
      );

    case 'skills':
      return (
        <section key={sectionKey} data-section="skills">
          <SectionHeading title={SECTION_TITLES.skills} design={design} />
          {variant === 'technical' ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[0.92em]">
              {content.skills.map((group) => (
                <div
                  key={group.id}
                  className="rounded border p-2"
                  style={{ borderColor: `${design.accentColor}30` }}
                >
                  <p
                    className="text-[0.84em] font-bold uppercase tracking-wider"
                    style={{ color: design.accentColor }}
                  >
                    {group.category || 'Skills'}
                  </p>
                  <p className="mt-0.5">{group.items.filter((i) => i.trim()).join(', ')}</p>
                </div>
              ))}
            </div>
          ) : variant === 'sidebar' ? (
            <div className="space-y-2 text-[0.9em]">
              {content.skills.map((group) => (
                <div key={group.id}>
                  <p className="font-semibold" style={{ color: design.primaryColor }}>
                    {group.category || 'Skills'}
                  </p>
                  <p className="opacity-85">{group.items.filter((i) => i.trim()).join(' · ')}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-1 text-[0.93em]">
              {content.skills.map((group) => (
                <p key={group.id}>
                  <strong style={{ color: design.primaryColor }}>
                    {group.category || 'Category'}:{' '}
                  </strong>
                  {group.items.filter((i) => i.trim()).join(', ')}
                </p>
              ))}
            </div>
          )}
        </section>
      );

    case 'certifications':
      return (
        <section key={sectionKey} data-section="certifications">
          <SectionHeading title={SECTION_TITLES.certifications} design={design} />
          <div style={gapStyle}>
            {content.certifications.map((cert) => {
              const issued = formatResumeDate(cert.issueDate, design.dateFormat);
              return (
                <EntryWrapper key={cert.id} variant={variant} dateRange={issued}>
                  <div className="flex items-baseline justify-between gap-2 text-[0.93em]">
                    <span>
                      <strong style={{ color: design.primaryColor }}>
                        {cert.name || 'Certification'}
                      </strong>
                      {cert.issuer ? ` · ${cert.issuer}` : ''}
                    </span>
                    {variant !== 'date-rail' && issued && (
                      <span className="shrink-0 text-[0.88em] opacity-75">{issued}</span>
                    )}
                  </div>
                </EntryWrapper>
              );
            })}
          </div>
        </section>
      );

    case 'achievements':
      return (
        <section key={sectionKey} data-section="achievements">
          <SectionHeading title={SECTION_TITLES.achievements} design={design} />
          <div style={gapStyle}>
            {content.achievements.map((ach) => {
              const dt = formatResumeDate(ach.date, design.dateFormat);
              return (
                <EntryWrapper key={ach.id} variant={variant} dateRange={dt}>
                  <EntryHeader
                    title={ach.title || 'Achievement'}
                    subtitle={ach.issuer}
                    dateRange={dt}
                    design={design}
                    hideDate={variant === 'date-rail'}
                  />
                  {ach.description && <p className="text-[0.92em]">{ach.description}</p>}
                </EntryWrapper>
              );
            })}
          </div>
        </section>
      );

    case 'publications':
      return (
        <section key={sectionKey} data-section="publications">
          <SectionHeading title={SECTION_TITLES.publications} design={design} />
          <div style={gapStyle}>
            {content.publications.map((pub) => {
              const rel = formatResumeDate(pub.releaseDate, design.dateFormat);
              return (
                <EntryWrapper key={pub.id} variant={variant} dateRange={rel}>
                  <div className="space-y-0.5 text-[0.93em]">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-semibold" style={{ color: design.primaryColor }}>
                        {pub.title || 'Publication'}
                      </p>
                      {variant !== 'date-rail' && rel && (
                        <span className="shrink-0 text-[0.88em] opacity-75">{rel}</span>
                      )}
                    </div>
                    <p className="opacity-85">
                      {pub.authors.filter(Boolean).join(', ')}
                      {pub.publisher ? (
                        <span className="italic">
                          {pub.authors.length > 0 ? ' — ' : ''}
                          {pub.publisher}
                        </span>
                      ) : null}
                    </p>
                    {pub.summary && <p className="text-[0.92em] opacity-90">{pub.summary}</p>}
                  </div>
                </EntryWrapper>
              );
            })}
          </div>
        </section>
      );

    case 'languages':
      return (
        <section key={sectionKey} data-section="languages">
          <SectionHeading title={SECTION_TITLES.languages} design={design} />
          {variant === 'sidebar' ? (
            <div className="space-y-1 text-[0.9em]">
              {content.languages.map((lang) => (
                <div key={lang.id} className="flex justify-between gap-2">
                  <span className="font-medium" style={{ color: design.primaryColor }}>
                    {lang.language}
                  </span>
                  <span className="opacity-75">{lang.proficiency}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[0.93em]">
              {content.languages
                .map((l) =>
                  [l.language, l.proficiency ? `(${l.proficiency})` : ''].filter(Boolean).join(' '),
                )
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
        </section>
      );

    case 'customSections':
      return (
        <div key={sectionKey} data-section="customSections" style={{ display: 'flex', flexDirection: 'column', gap: `${design.sectionSpacingPt}pt` }}>
          {content.customSections.map((section) => (
            <section key={section.id}>
              <SectionHeading title={section.title || 'Custom Section'} design={design} />
              <div style={gapStyle}>
                {section.items.map((item) => (
                  <EntryWrapper key={item.id} variant={variant} dateRange={item.dateRange}>
                    <EntryHeader
                      title={item.title || 'Item'}
                      subtitle={item.subtitle}
                      dateRange={item.dateRange}
                      location={item.location}
                      design={design}
                      hideDate={variant === 'date-rail'}
                    />
                    {item.description && <p className="text-[0.93em]">{item.description}</p>}
                    <BulletList items={item.highlights} design={design} marker={bulletMarker} />
                  </EntryWrapper>
                ))}
              </div>
            </section>
          ))}
        </div>
      );
  }
}
