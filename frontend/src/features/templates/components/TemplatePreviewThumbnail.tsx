import { TemplateRenderer } from '@/features/templates/designs/TemplateRenderer';
import type { ResumeContent, ResumeDesign } from '@/schemas/resume';

interface TemplatePreviewThumbnailProps {
  content: ResumeContent;
  design: ResumeDesign;
  heightClass?: string;
}

export function TemplatePreviewThumbnail({
  content,
  design,
  heightClass = 'h-60',
}: TemplatePreviewThumbnailProps) {
  return (
    <div
      className={`relative w-full overflow-hidden rounded-md border bg-slate-100 dark:bg-slate-900/80 ${heightClass}`}
      aria-hidden="true"
    >
      <div
        className="pointer-events-none origin-top-left"
        style={{
          width: '680px',
          transform: 'scale(0.38)',
        }}
      >
        <TemplateRenderer content={content} design={design} />
      </div>
    </div>
  );
}
