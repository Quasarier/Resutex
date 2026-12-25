import {
  collectContactEntries,
  getPageWidthClass,
  getSheetStyle,
  getVisibleOrderedSections,
} from '@/features/templates/primitiveHelpers';
import { renderSectionContent } from '@/features/templates/primitives';
import type { ResumeContent, ResumeDesign } from '@/schemas/resume';

interface TemplateProps {
  content: ResumeContent;
  design: ResumeDesign;
}

/**
 * Academic: Curriculum Vitae layout with aligned left date-rail column.
 */
export function AcademicTemplate({ content, design }: TemplateProps) {
  const pi = content.personalInfo;
  const contacts = collectContactEntries(content);
  const sections = getVisibleOrderedSections(design);

  return (
    <div
      data-template="academic"
      data-layout="date-rail"
      data-page-size={design.pageSize}
      data-density={design.density}
      data-heading-style={design.headingStyle}
      className={`mx-auto min-h-[560px] w-full ${getPageWidthClass(design.pageSize)} bg-white shadow-sm`}
      style={getSheetStyle(design)}
    >
      <header className="mb-5 border-b pb-3" style={{ borderColor: design.primaryColor }}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2
              className="font-bold tracking-tight"
              style={{ color: design.primaryColor, fontSize: `${design.fontSizePt * 1.95}pt` }}
            >
              {pi.fullName || 'Your Name'}
            </h2>
            {pi.headline && (
              <p className="mt-0.5 text-[0.98em] opacity-80">{pi.headline}</p>
            )}
          </div>
          <span
            className="text-[0.8em] font-semibold uppercase tracking-[0.2em]"
            style={{ color: design.accentColor }}
          >
            Curriculum Vitae
          </span>
        </div>
        {contacts.length > 0 && (
          <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-0.5 text-[0.85em] opacity-80">
            {contacts.map((c, idx) => (
              <span key={idx}>
                <strong className="opacity-70">{c.label}:</strong> {c.value}
              </span>
            ))}
          </div>
        )}
      </header>

      <div style={{ display: 'flex', flexDirection: 'column', gap: `${design.sectionSpacingPt}pt` }}>
        {sections.map((key) => renderSectionContent(key, content, design, 'date-rail'))}
      </div>
    </div>
  );
}
