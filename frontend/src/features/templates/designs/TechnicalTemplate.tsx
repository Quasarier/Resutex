import { FONT_STACKS } from '@/features/templates/designTokens';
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
 * Technical: Engineering-focused layout with left-stripe header, monospace links,
 * 2-column skill matrix, and project technology tags.
 */
export function TechnicalTemplate({ content, design }: TemplateProps) {
  const pi = content.personalInfo;
  const contacts = collectContactEntries(content);
  const sections = getVisibleOrderedSections(design);

  return (
    <div
      data-template="technical"
      data-layout="technical-grid"
      data-page-size={design.pageSize}
      data-density={design.density}
      data-heading-style={design.headingStyle}
      className={`mx-auto min-h-[560px] w-full ${getPageWidthClass(design.pageSize)} bg-white shadow-sm`}
      style={getSheetStyle(design)}
    >
      <header
        className="mb-4 border-l-4 pl-3"
        style={{ borderColor: design.accentColor }}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            className="font-bold tracking-tight"
            style={{ color: design.primaryColor, fontSize: `${design.fontSizePt * 1.9}pt` }}
          >
            {pi.fullName || 'Your Name'}
          </h2>
          {pi.headline && (
            <span
              className="rounded px-2 py-0.5 text-[0.82em] font-medium"
              style={{
                fontFamily: FONT_STACKS['jetbrains-mono'],
                backgroundColor: `${design.accentColor}14`,
                color: design.accentColor,
              }}
            >
              {pi.headline}
            </span>
          )}
        </div>
        {contacts.length > 0 && (
          <div
            className="mt-2 flex flex-wrap gap-1.5 text-[0.78em]"
            style={{ fontFamily: FONT_STACKS['jetbrains-mono'] }}
          >
            {contacts.map((c, idx) => (
              <span
                key={idx}
                className="rounded border px-1.5 py-0.5 opacity-85"
                style={{ borderColor: `${design.primaryColor}25` }}
              >
                {c.value}
              </span>
            ))}
          </div>
        )}
      </header>

      <div style={{ display: 'flex', flexDirection: 'column', gap: `${design.sectionSpacingPt}pt` }}>
        {sections.map((key) => renderSectionContent(key, content, design, 'technical'))}
      </div>
    </div>
  );
}
