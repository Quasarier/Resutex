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
 * Classic: Traditional single-column centered header with hairline accent divider.
 */
export function ClassicTemplate({ content, design }: TemplateProps) {
  const pi = content.personalInfo;
  const contacts = collectContactEntries(content);
  const sections = getVisibleOrderedSections(design);

  return (
    <div
      data-template="classic"
      data-layout="single-column-centered"
      data-page-size={design.pageSize}
      data-density={design.density}
      data-heading-style={design.headingStyle}
      className={`mx-auto min-h-[560px] w-full ${getPageWidthClass(design.pageSize)} bg-white shadow-sm`}
      style={getSheetStyle(design)}
    >
      <header
        className="mb-5 border-b-2 pb-3 text-center"
        style={{ borderColor: design.accentColor }}
      >
        <h2
          className="font-bold tracking-tight"
          style={{ color: design.primaryColor, fontSize: `${design.fontSizePt * 2.1}pt` }}
        >
          {pi.fullName || 'Your Name'}
        </h2>
        {pi.headline && (
          <p className="mt-0.5 text-[1.02em] italic opacity-85" style={{ color: design.accentColor }}>
            {pi.headline}
          </p>
        )}
        {contacts.length > 0 && (
          <p className="mt-1.5 flex flex-wrap justify-center gap-x-3 gap-y-0.5 text-[0.86em] opacity-80">
            {contacts.map((c, idx) => (
              <span key={idx}>{c.value}</span>
            ))}
          </p>
        )}
      </header>

      <div style={{ display: 'flex', flexDirection: 'column', gap: `${design.sectionSpacingPt}pt` }}>
        {sections.map((key) => renderSectionContent(key, content, design, 'standard'))}
      </div>
    </div>
  );
}
