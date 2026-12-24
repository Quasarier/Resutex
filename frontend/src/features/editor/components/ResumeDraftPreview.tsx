import { useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  normalizeSectionOrder,
  type OrderableSectionKey,
} from '@/features/editor/sectionMeta';
import type { ResumeContent, ResumeDesign } from '@/schemas/resume';

interface ResumeDraftPreviewProps {
  content: ResumeContent;
  design: ResumeDesign;
}

function formatDateRange(start: string, end: string, current: boolean): string {
  const s = start.trim();
  const e = current ? 'Present' : end.trim();
  if (s && e) return `${s} – ${e}`;
  return s || e || '';
}

function hasVisibleContent(content: ResumeContent, hiddenSet: Set<string>): boolean {
  const pi = content.personalInfo;
  if (pi.fullName.trim() || pi.headline.trim() || pi.email.trim() || pi.phone.trim()) {
    return true;
  }
  if (!hiddenSet.has('summary') && content.summary.text.trim()) return true;
  const listKeys: Array<Exclude<OrderableSectionKey, 'summary'>> = [
    'education',
    'workExperience',
    'internships',
    'projects',
    'skills',
    'certifications',
    'achievements',
    'publications',
    'languages',
    'customSections',
  ];
  return listKeys.some((key) => !hiddenSet.has(key) && content[key].length > 0);
}

export function ResumeDraftPreview({ content, design }: ResumeDraftPreviewProps) {
  const [zoom, setZoom] = useState(100);
  const hiddenSet = new Set(design.hiddenSections ?? []);
  const sectionOrder = normalizeSectionOrder(design.sectionOrder);
  const pi = content.personalInfo;

  const contactItems = [pi.email, pi.phone, pi.location, pi.website, pi.linkedin, pi.github]
    .map((item) => item.trim())
    .filter(Boolean);

  const renderSection = (key: OrderableSectionKey) => {
    if (hiddenSet.has(key)) return null;

    switch (key) {
      case 'summary':
        if (!content.summary.text.trim()) return null;
        return (
          <section key={key} className="space-y-1.5">
            <h3 className="border-b border-slate-300 pb-0.5 text-xs font-bold uppercase tracking-wider text-slate-800">
              Summary
            </h3>
            <p className="whitespace-pre-line text-xs leading-relaxed text-slate-700">
              {content.summary.text}
            </p>
          </section>
        );

      case 'education':
        if (content.education.length === 0) return null;
        return (
          <section key={key} className="space-y-2">
            <h3 className="border-b border-slate-300 pb-0.5 text-xs font-bold uppercase tracking-wider text-slate-800">
              Education
            </h3>
            {content.education.map((edu) => (
              <div key={edu.id} className="space-y-0.5 text-xs">
                <div className="flex justify-between gap-2 font-semibold text-slate-900">
                  <span>{edu.institution || 'Institution'}</span>
                  <span className="shrink-0 font-normal text-slate-600">
                    {formatDateRange(edu.startDate, edu.endDate, edu.current)}
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-slate-700">
                  <span>
                    {[edu.degree, edu.fieldOfStudy].filter(Boolean).join(' in ')}
                    {edu.gpa ? ` · GPA: ${edu.gpa}` : ''}
                  </span>
                  {edu.location && <span className="shrink-0 text-slate-500">{edu.location}</span>}
                </div>
                {edu.highlights.filter((h) => h.trim()).length > 0 && (
                  <ul className="list-disc space-y-0.5 pl-4 text-slate-700">
                    {edu.highlights
                      .filter((h) => h.trim())
                      .map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                  </ul>
                )}
              </div>
            ))}
          </section>
        );

      case 'workExperience':
        if (content.workExperience.length === 0) return null;
        return (
          <section key={key} className="space-y-2">
            <h3 className="border-b border-slate-300 pb-0.5 text-xs font-bold uppercase tracking-wider text-slate-800">
              Work Experience
            </h3>
            {content.workExperience.map((item) => (
              <div key={item.id} className="space-y-0.5 text-xs">
                <div className="flex justify-between gap-2 font-semibold text-slate-900">
                  <span>{item.position || 'Position'}</span>
                  <span className="shrink-0 font-normal text-slate-600">
                    {formatDateRange(item.startDate, item.endDate, item.current)}
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-slate-700">
                  <span className="font-medium">{item.company}</span>
                  {item.location && <span className="shrink-0 text-slate-500">{item.location}</span>}
                </div>
                {item.summary && <p className="text-slate-700">{item.summary}</p>}
                {item.highlights.filter((h) => h.trim()).length > 0 && (
                  <ul className="list-disc space-y-0.5 pl-4 text-slate-700">
                    {item.highlights
                      .filter((h) => h.trim())
                      .map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                  </ul>
                )}
              </div>
            ))}
          </section>
        );

      case 'internships':
        if (content.internships.length === 0) return null;
        return (
          <section key={key} className="space-y-2">
            <h3 className="border-b border-slate-300 pb-0.5 text-xs font-bold uppercase tracking-wider text-slate-800">
              Internships
            </h3>
            {content.internships.map((item) => (
              <div key={item.id} className="space-y-0.5 text-xs">
                <div className="flex justify-between gap-2 font-semibold text-slate-900">
                  <span>{item.role || 'Role'}</span>
                  <span className="shrink-0 font-normal text-slate-600">
                    {formatDateRange(item.startDate, item.endDate, item.current)}
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-slate-700">
                  <span className="font-medium">{item.company}</span>
                  {item.location && <span className="shrink-0 text-slate-500">{item.location}</span>}
                </div>
                {item.summary && <p className="text-slate-700">{item.summary}</p>}
                {item.highlights.filter((h) => h.trim()).length > 0 && (
                  <ul className="list-disc space-y-0.5 pl-4 text-slate-700">
                    {item.highlights
                      .filter((h) => h.trim())
                      .map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                  </ul>
                )}
              </div>
            ))}
          </section>
        );

      case 'projects':
        if (content.projects.length === 0) return null;
        return (
          <section key={key} className="space-y-2">
            <h3 className="border-b border-slate-300 pb-0.5 text-xs font-bold uppercase tracking-wider text-slate-800">
              Projects
            </h3>
            {content.projects.map((proj) => (
              <div key={proj.id} className="space-y-0.5 text-xs">
                <div className="flex justify-between gap-2 font-semibold text-slate-900">
                  <span>
                    {proj.name || 'Project'}
                    {proj.role ? ` — ${proj.role}` : ''}
                  </span>
                  <span className="shrink-0 font-normal text-slate-600">
                    {formatDateRange(proj.startDate, proj.endDate, false)}
                  </span>
                </div>
                {proj.technologies.filter((t) => t.trim()).length > 0 && (
                  <p className="text-[11px] font-medium text-slate-500">
                    {proj.technologies.filter((t) => t.trim()).join(' · ')}
                  </p>
                )}
                {proj.description && <p className="text-slate-700">{proj.description}</p>}
                {proj.highlights.filter((h) => h.trim()).length > 0 && (
                  <ul className="list-disc space-y-0.5 pl-4 text-slate-700">
                    {proj.highlights
                      .filter((h) => h.trim())
                      .map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                  </ul>
                )}
              </div>
            ))}
          </section>
        );

      case 'skills':
        if (content.skills.length === 0) return null;
        return (
          <section key={key} className="space-y-1.5">
            <h3 className="border-b border-slate-300 pb-0.5 text-xs font-bold uppercase tracking-wider text-slate-800">
              Technical Skills
            </h3>
            <div className="space-y-1 text-xs">
              {content.skills.map((group) => (
                <p key={group.id} className="text-slate-700">
                  <strong className="text-slate-900">{group.category || 'Category'}: </strong>
                  {group.items.filter((i) => i.trim()).join(', ')}
                </p>
              ))}
            </div>
          </section>
        );

      case 'certifications':
        if (content.certifications.length === 0) return null;
        return (
          <section key={key} className="space-y-1.5">
            <h3 className="border-b border-slate-300 pb-0.5 text-xs font-bold uppercase tracking-wider text-slate-800">
              Certifications
            </h3>
            {content.certifications.map((cert) => (
              <div key={cert.id} className="flex justify-between gap-2 text-xs">
                <span className="text-slate-800">
                  <strong>{cert.name || 'Certification'}</strong>
                  {cert.issuer ? ` · ${cert.issuer}` : ''}
                </span>
                {cert.issueDate && <span className="shrink-0 text-slate-500">{cert.issueDate}</span>}
              </div>
            ))}
          </section>
        );

      case 'achievements':
        if (content.achievements.length === 0) return null;
        return (
          <section key={key} className="space-y-1.5">
            <h3 className="border-b border-slate-300 pb-0.5 text-xs font-bold uppercase tracking-wider text-slate-800">
              Achievements
            </h3>
            {content.achievements.map((ach) => (
              <div key={ach.id} className="space-y-0.5 text-xs">
                <div className="flex justify-between gap-2 font-semibold text-slate-900">
                  <span>{ach.title || 'Achievement'}</span>
                  {ach.date && <span className="shrink-0 font-normal text-slate-500">{ach.date}</span>}
                </div>
                {ach.issuer && <p className="text-slate-600">{ach.issuer}</p>}
                {ach.description && <p className="text-slate-700">{ach.description}</p>}
              </div>
            ))}
          </section>
        );

      case 'publications':
        if (content.publications.length === 0) return null;
        return (
          <section key={key} className="space-y-1.5">
            <h3 className="border-b border-slate-300 pb-0.5 text-xs font-bold uppercase tracking-wider text-slate-800">
              Publications
            </h3>
            {content.publications.map((pub) => (
              <div key={pub.id} className="space-y-0.5 text-xs">
                <div className="flex justify-between gap-2 font-semibold text-slate-900">
                  <span>{pub.title || 'Publication'}</span>
                  {pub.releaseDate && (
                    <span className="shrink-0 font-normal text-slate-500">{pub.releaseDate}</span>
                  )}
                </div>
                <p className="text-slate-600">
                  {[pub.authors.filter(Boolean).join(', '), pub.publisher].filter(Boolean).join(' · ')}
                </p>
                {pub.summary && <p className="text-slate-700">{pub.summary}</p>}
              </div>
            ))}
          </section>
        );

      case 'languages':
        if (content.languages.length === 0) return null;
        return (
          <section key={key} className="space-y-1.5">
            <h3 className="border-b border-slate-300 pb-0.5 text-xs font-bold uppercase tracking-wider text-slate-800">
              Languages
            </h3>
            <p className="text-xs text-slate-700">
              {content.languages
                .map((l) => [l.language, l.proficiency ? `(${l.proficiency})` : ''].filter(Boolean).join(' '))
                .filter(Boolean)
                .join(' · ')}
            </p>
          </section>
        );

      case 'customSections':
        if (content.customSections.length === 0) return null;
        return (
          <div key={key} className="space-y-3">
            {content.customSections.map((section) => (
              <section key={section.id} className="space-y-1.5">
                <h3 className="border-b border-slate-300 pb-0.5 text-xs font-bold uppercase tracking-wider text-slate-800">
                  {section.title || 'Custom Section'}
                </h3>
                {section.items.map((item) => (
                  <div key={item.id} className="space-y-0.5 text-xs">
                    <div className="flex justify-between gap-2 font-semibold text-slate-900">
                      <span>{item.title || 'Item'}</span>
                      {item.dateRange && (
                        <span className="shrink-0 font-normal text-slate-500">{item.dateRange}</span>
                      )}
                    </div>
                    {(item.subtitle || item.location) && (
                      <p className="text-slate-600">
                        {[item.subtitle, item.location].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    {item.description && <p className="text-slate-700">{item.description}</p>}
                    {item.highlights.filter((h) => h.trim()).length > 0 && (
                      <ul className="list-disc space-y-0.5 pl-4 text-slate-700">
                        {item.highlights
                          .filter((h) => h.trim())
                          .map((h, i) => (
                            <li key={i}>{h}</li>
                          ))}
                      </ul>
                    )}
                  </div>
                ))}
              </section>
            ))}
          </div>
        );
    }
  };

  const empty = !hasVisibleContent(content, hiddenSet);

  return (
    <div className="flex h-full flex-col rounded-lg border bg-slate-100/80">
      <div className="flex items-center justify-between border-b bg-card px-3 py-2">
        <div className="flex items-center gap-2">
          <Badge variant="secondary">Draft Preview</Badge>
          <span className="text-xs text-muted-foreground">{design.pageSize}</span>
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            disabled={zoom <= 75}
            onClick={() => setZoom((z) => Math.max(75, z - 25))}
            aria-label="Zoom out preview"
          >
            <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <span className="w-10 text-center text-xs font-medium text-muted-foreground">
            {zoom}%
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            disabled={zoom >= 125}
            onClick={() => setZoom((z) => Math.min(125, z + 25))}
            aria-label="Zoom in preview"
          >
            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4">
        <article
          aria-label="Resume draft preview"
          className="mx-auto min-h-[520px] w-full max-w-[680px] origin-top rounded-sm border bg-white p-7 text-slate-900 shadow-sm transition-transform"
          style={{ transform: `scale(${zoom / 100})` }}
        >
          {empty ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center text-center text-sm text-slate-400">
              <p className="font-medium text-slate-500">Your resume preview will appear here</p>
              <p className="mt-1 max-w-xs text-xs">
                Start filling out Personal Info or adding entries in the left panel.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <header className="space-y-1 border-b border-slate-300 pb-3 text-center">
                <h2 className="text-xl font-bold tracking-tight text-slate-900">
                  {pi.fullName || 'Your Name'}
                </h2>
                {pi.headline && <p className="text-xs font-medium text-slate-600">{pi.headline}</p>}
                {(contactItems.length > 0 || pi.customLinks.length > 0) && (
                  <p className="flex flex-wrap justify-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-600">
                    {contactItems.map((item, idx) => (
                      <span key={idx}>{item}</span>
                    ))}
                    {pi.customLinks
                      .filter((link) => link.label.trim() || link.url.trim())
                      .map((link) => (
                        <span key={link.id}>{link.label.trim() || link.url.trim()}</span>
                      ))}
                  </p>
                )}
              </header>

              {sectionOrder.map((key) => renderSection(key))}
            </div>
          )}
        </article>
      </div>
    </div>
  );
}
