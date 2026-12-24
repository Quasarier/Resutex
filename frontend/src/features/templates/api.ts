import { apiFetch } from '@/lib/api';
import type {
  ContentDensity,
  DateFormat,
  FontFamilyId,
  HeadingStyle,
  LocationFormat,
  ResumeDesign,
  TemplateId,
} from '@/schemas/resume';

export interface FontOption {
  id: FontFamilyId;
  label: string;
  category: 'sans' | 'serif' | 'mono';
  cssStack: string;
  description: string;
}

export interface NumericRange {
  min: number;
  max: number;
}

export interface DesignConstraints {
  fontSizePt: NumericRange;
  headingScale: NumericRange;
  lineSpacing: NumericRange;
  sectionSpacingPt: NumericRange;
  marginsMm: NumericRange;
  pageSizes: Array<'A4' | 'Letter'>;
  headingStyles: HeadingStyle[];
  densities: ContentDensity[];
  dateFormats: DateFormat[];
  locationFormats: LocationFormat[];
}

export interface TemplateMetadata {
  id: TemplateId;
  name: string;
  tagline: string;
  description: string;
  category: string;
  layoutType: string;
  supportedPageSizes: Array<'A4' | 'Letter'>;
  recommendedFor: string[];
  supportedSettings: string[];
  defaultDesign: ResumeDesign;
}

export interface TemplateRegistryResponse {
  registryVersion: string;
  fonts: FontOption[];
  constraints: DesignConstraints;
  templates: TemplateMetadata[];
}

export function fetchTemplateRegistry(category?: string): Promise<TemplateRegistryResponse> {
  const qs =
    category && category !== 'All' ? `?category=${encodeURIComponent(category)}` : '';
  return apiFetch<TemplateRegistryResponse>(`/templates${qs}`, undefined, {
    skipRefresh: true,
  });
}

export function fetchTemplate(templateId: TemplateId): Promise<TemplateMetadata> {
  return apiFetch<TemplateMetadata>(
    `/templates/${encodeURIComponent(templateId)}`,
    undefined,
    { skipRefresh: true },
  );
}
