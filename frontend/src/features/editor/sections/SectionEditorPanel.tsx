import { Eye, EyeOff } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SECTION_METADATA, type ResumeSectionKey } from '@/features/editor/sectionMeta';
import { AchievementsSection } from '@/features/editor/sections/AchievementsSection';
import { CertificationsSection } from '@/features/editor/sections/CertificationsSection';
import { CustomSectionsEditor } from '@/features/editor/sections/CustomSectionsEditor';
import { EducationSection } from '@/features/editor/sections/EducationSection';
import { InternshipsSection } from '@/features/editor/sections/InternshipsSection';
import { LanguagesSection } from '@/features/editor/sections/LanguagesSection';
import { PersonalInfoSection } from '@/features/editor/sections/PersonalInfoSection';
import { ProjectsSection } from '@/features/editor/sections/ProjectsSection';
import { PublicationsSection } from '@/features/editor/sections/PublicationsSection';
import { SkillsSection } from '@/features/editor/sections/SkillsSection';
import { SummarySection } from '@/features/editor/sections/SummarySection';
import { WorkExperienceSection } from '@/features/editor/sections/WorkExperienceSection';

interface SectionEditorPanelProps {
  activeSection: ResumeSectionKey;
  isHidden: boolean;
  onToggleVisibility: (section: ResumeSectionKey) => void;
}

export function SectionEditorPanel({
  activeSection,
  isHidden,
  onToggleVisibility,
}: SectionEditorPanelProps) {
  const meta = SECTION_METADATA[activeSection];

  const renderSection = () => {
    switch (activeSection) {
      case 'personalInfo':
        return <PersonalInfoSection />;
      case 'summary':
        return <SummarySection />;
      case 'education':
        return <EducationSection />;
      case 'workExperience':
        return <WorkExperienceSection />;
      case 'internships':
        return <InternshipsSection />;
      case 'projects':
        return <ProjectsSection />;
      case 'skills':
        return <SkillsSection />;
      case 'certifications':
        return <CertificationsSection />;
      case 'achievements':
        return <AchievementsSection />;
      case 'publications':
        return <PublicationsSection />;
      case 'languages':
        return <LanguagesSection />;
      case 'customSections':
        return <CustomSectionsEditor />;
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">{meta.label}</h2>
            {isHidden && <Badge variant="outline">Hidden in preview</Badge>}
          </div>
          <p className="text-sm text-muted-foreground">{meta.description}</p>
        </div>

        {meta.canHide && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onToggleVisibility(activeSection)}
          >
            {isHidden ? (
              <>
                <Eye className="h-4 w-4" aria-hidden="true" />
                Restore section
              </>
            ) : (
              <>
                <EyeOff className="h-4 w-4" aria-hidden="true" />
                Hide section
              </>
            )}
          </Button>
        )}
      </div>

      {isHidden && (
        <div className="rounded-md border border-dashed bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          This section is hidden from the preview, but all saved entries remain intact and can be
          restored at any time.
        </div>
      )}

      {renderSection()}
    </div>
  );
}
