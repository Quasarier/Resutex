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
 * Compact: Space-efficient single-page layout with split two-column header and condensed rhythm.
 */
export function CompactTemplate({ content, design }: TemplateProps) {
  const pi = content.personalInfo;
  const contacts = collectContactEntries(content);
  const sections = getVisibleOrderedSections(design);

  return (
    <div
      data-template="compact"
      data-layout="compact-split-header"
      data-page-size={design.pageSize}
      data-density={design.density}
      data-heading-style={design.headingStyle}
      className={`mx-auto min-h-[560px] w-full ${getPageWidthClass(design.pageSize)} bg-white shadow-sm`}
      style={getSheetStyle(design)}
    >
      <header
        className="mb-3 grid grid-cols-[1.2fr_1fr] items-end gap-3 border-b pb-2"
        style={{ borderColor: design.primaryColor }}
      >
        <div>
          <h2
            className="font-extrabold uppercase tracking-tight"
            style={{ color: design.primaryColor, fontSize: `${design.fontSizePt * 1.8}pt` }}
          >
            {pi.fullName || 'Your Name'}
          </h2>
          {pi.headline && (
            <p className="text-[0.9em] font-semibold" style={{ color: design.accentColor }}>
              {pi.headline}
            </p>
          )}
        </div>
        {contacts.length > 0 && (
          <div className="space-y-0.5 text-right text-[0.78em] leading-tight opacity-80">
            {contacts.map((c, idx) => (
              <p key={idx} className="truncate">
                {c.value}
              </p>
            ))}
          </div>
        )}
      </header>

      <div style={{ display: 'flex', flexDirection: 'column', gap: `${design.sectionSpacingPt}pt` }}>
        {sections.map((key) => renderSectionContent(key, content, design, 'compact'))}
      </div>
    </div>
  );
}
