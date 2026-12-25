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
 * Minimal: High-whitespace editorial Swiss layout with quiet left-aligned typography.
 */
export function MinimalTemplate({ content, design }: TemplateProps) {
  const pi = content.personalInfo;
  const contacts = collectContactEntries(content);
  const sections = getVisibleOrderedSections(design);

  return (
    <div
      data-template="minimal"
      data-layout="editorial-minimal"
      data-page-size={design.pageSize}
      data-density={design.density}
      data-heading-style={design.headingStyle}
      className={`mx-auto min-h-[560px] w-full ${getPageWidthClass(design.pageSize)} bg-white shadow-sm`}
      style={getSheetStyle(design)}
    >
      <header className="mb-7 space-y-2">
        <h2
          className="font-light tracking-tight"
          style={{ color: design.primaryColor, fontSize: `${design.fontSizePt * 2.25}pt` }}
        >
          {pi.fullName || 'Your Name'}
        </h2>
        {pi.headline && (
          <p className="text-[1em] font-normal tracking-wide opacity-65">{pi.headline}</p>
        )}
        {contacts.length > 0 && (
          <p className="flex flex-wrap gap-x-4 gap-y-0.5 pt-1 text-[0.84em] opacity-60">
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
