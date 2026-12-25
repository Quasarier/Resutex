import {
  collectContactEntries,
  getPageWidthClass,
  getSheetStyle,
  getVisibleOrderedSections,
} from '@/features/templates/primitiveHelpers';
import { renderSectionContent } from '@/features/templates/primitives';
import { SectionHeading } from '@/features/templates/SectionComponents';
import type { OrderableSectionKey } from '@/features/editor/sectionMeta';
import type { ResumeContent, ResumeDesign } from '@/schemas/resume';

interface TemplateProps {
  content: ResumeContent;
  design: ResumeDesign;
}

const SIDEBAR_KEYS = new Set<OrderableSectionKey>(['skills', 'languages', 'certifications']);

/**
 * Modern: Asymmetric two-column layout with tinted sidebar and bold accent header band.
 */
export function ModernTemplate({ content, design }: TemplateProps) {
  const pi = content.personalInfo;
  const contacts = collectContactEntries(content);
  const allVisible = getVisibleOrderedSections(design);
  const sidebarSections = allVisible.filter((key) => SIDEBAR_KEYS.has(key));
  const mainSections = allVisible.filter((key) => !SIDEBAR_KEYS.has(key));

  return (
    <div
      data-template="modern"
      data-layout="two-column-sidebar"
      data-page-size={design.pageSize}
      data-density={design.density}
      data-heading-style={design.headingStyle}
      className={`mx-auto min-h-[560px] w-full ${getPageWidthClass(design.pageSize)} overflow-hidden bg-white shadow-sm`}
      style={getSheetStyle(design)}
    >
      <header
        className="mb-4 rounded-sm px-4 py-3 text-white"
        style={{ backgroundColor: design.primaryColor, borderLeft: `5px solid ${design.accentColor}` }}
      >
        <h2
          className="font-bold tracking-tight"
          style={{ fontSize: `${design.fontSizePt * 1.95}pt` }}
        >
          {pi.fullName || 'Your Name'}
        </h2>
        {pi.headline && <p className="mt-0.5 text-[0.98em] opacity-85">{pi.headline}</p>}
      </header>

      <div className="grid grid-cols-[31%_1fr] gap-5">
        <aside
          data-column="sidebar"
          className="rounded-sm p-3"
          style={{ backgroundColor: `${design.accentColor}0F` }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: `${design.sectionSpacingPt}pt` }}>
            {contacts.length > 0 && (
              <section>
                <SectionHeading title="Contact" design={design} />
                <ul className="space-y-1 text-[0.86em] break-words">
                  {contacts.map((c, idx) => (
                    <li key={idx}>
                      <span className="block text-[0.82em] font-semibold uppercase opacity-60">
                        {c.label}
                      </span>
                      <span>{c.value}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {sidebarSections.map((key) => renderSectionContent(key, content, design, 'sidebar'))}
          </div>
        </aside>

        <div
          data-column="main"
          className="min-w-0"
          style={{ display: 'flex', flexDirection: 'column', gap: `${design.sectionSpacingPt}pt` }}
        >
          {mainSections.map((key) => renderSectionContent(key, content, design, 'standard'))}
        </div>
      </div>
    </div>
  );
}
