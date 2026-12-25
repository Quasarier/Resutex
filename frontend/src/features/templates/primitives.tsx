import type { CSSProperties, ReactNode } from 'react';

import type { OrderableSectionKey } from '@/features/editor/sectionMeta';
import {
  FONT_STACKS,
  formatDateRange,
  formatResumeDate,
  getDensityMetrics,
} from '@/features/templates/designTokens';
import {
  SECTION_TITLES,
  hasSectionData,
  type SectionVariant,
} from '@/features/templates/primitiveHelpers';
import {
  BulletList,
  EntryHeader,
  EntryWrapper,
  SectionHeading,
} from '@/features/templates/SectionComponents';
import type { ResumeContent, ResumeDesign } from '@/schemas/resume';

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
