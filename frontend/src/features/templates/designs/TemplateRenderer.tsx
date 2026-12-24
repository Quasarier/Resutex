import { AcademicTemplate } from '@/features/templates/designs/AcademicTemplate';
import { ClassicTemplate } from '@/features/templates/designs/ClassicTemplate';
import { CompactTemplate } from '@/features/templates/designs/CompactTemplate';
import { MinimalTemplate } from '@/features/templates/designs/MinimalTemplate';
import { ModernTemplate } from '@/features/templates/designs/ModernTemplate';
import { TechnicalTemplate } from '@/features/templates/designs/TechnicalTemplate';
import { normalizeFullDesign } from '@/features/templates/designTokens';
import type { ResumeContent, ResumeDesign } from '@/schemas/resume';

interface TemplateRendererProps {
  content: ResumeContent;
  design: ResumeDesign;
}

export function TemplateRenderer({ content, design }: TemplateRendererProps) {
  const normalized = normalizeFullDesign(design);

  switch (normalized.templateId) {
    case 'academic':
      return <AcademicTemplate content={content} design={normalized} />;
    case 'modern':
      return <ModernTemplate content={content} design={normalized} />;
    case 'minimal':
      return <MinimalTemplate content={content} design={normalized} />;
    case 'technical':
      return <TechnicalTemplate content={content} design={normalized} />;
    case 'compact':
      return <CompactTemplate content={content} design={normalized} />;
    case 'classic':
    default:
      return <ClassicTemplate content={content} design={normalized} />;
  }
}
