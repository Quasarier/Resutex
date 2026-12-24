import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, UserRound } from 'lucide-react';

import { SortableListWrapper } from '@/features/editor/components/SortableListWrapper';
import {
  SECTION_METADATA,
  getSectionCount,
  type OrderableSectionKey,
  type ResumeSectionKey,
} from '@/features/editor/sectionMeta';
import { cn } from '@/lib/utils';
import type { ResumeContent } from '@/schemas/resume';

interface SectionNavProps {
  sectionOrder: OrderableSectionKey[];
  hiddenSections: string[];
  activeSection: ResumeSectionKey;
  content: ResumeContent;
  errorSections: Partial<Record<ResumeSectionKey, boolean>>;
  onSelect: (section: ResumeSectionKey) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onToggleVisibility: (section: OrderableSectionKey) => void;
}

interface SortableNavItemProps {
  sectionKey: OrderableSectionKey;
  index: number;
  total: number;
  isActive: boolean;
  isHidden: boolean;
  hasError: boolean;
  count: number | null;
  onSelect: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onToggleVisibility: () => void;
}

function SortableNavItem({
  sectionKey,
  index,
  total,
  isActive,
  isHidden,
  hasError,
  count,
  onSelect,
  onMoveUp,
  onMoveDown,
  onToggleVisibility,
}: SortableNavItemProps) {
  const meta = SECTION_METADATA[sectionKey];
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: sectionKey,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group flex items-center gap-1 rounded-md px-1.5 py-1 text-sm transition-colors',
        isActive ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-accent',
        isDragging && 'z-20 bg-card shadow-md ring-2 ring-primary/30',
        isHidden && 'opacity-60',
      )}
    >
      <button
        type="button"
        className="cursor-grab touch-none rounded p-0.5 text-muted-foreground hover:text-foreground active:cursor-grabbing"
        aria-label={`Drag to reorder ${meta.label}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={onSelect}
        aria-current={isActive ? 'true' : undefined}
        className={cn(
          'flex min-w-0 flex-1 items-center justify-between gap-1.5 py-1 text-left',
          isActive && 'font-medium text-primary',
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate">{meta.shortLabel}</span>
          {hasError && (
            <span
              className="h-2 w-2 shrink-0 rounded-full bg-destructive"
              aria-label={`${meta.label} has validation errors`}
            />
          )}
        </span>
        {count !== null && (
          <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
            {count}
          </span>
        )}
      </button>

      <div className="flex shrink-0 items-center">
        <button
          type="button"
          onClick={onMoveUp}
          disabled={index === 0}
          className="rounded p-0.5 hover:bg-background disabled:opacity-30"
          aria-label={`Move ${meta.label} section up`}
        >
          <ArrowUp className="h-3 w-3" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onMoveDown}
          disabled={index >= total - 1}
          className="rounded p-0.5 hover:bg-background disabled:opacity-30"
          aria-label={`Move ${meta.label} section down`}
        >
          <ArrowDown className="h-3 w-3" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onToggleVisibility}
          className="rounded p-0.5 hover:bg-background"
          aria-label={isHidden ? `Restore ${meta.label} section` : `Hide ${meta.label} section`}
        >
          {isHidden ? (
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}

export function SectionNav({
  sectionOrder,
  hiddenSections,
  activeSection,
  content,
  errorSections,
  onSelect,
  onReorder,
  onToggleVisibility,
}: SectionNavProps) {
  const hiddenSet = new Set(hiddenSections);

  return (
    <nav aria-label="Resume sections" className="space-y-3">
      <div className="space-y-1">
        <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Core
        </p>
        <button
          type="button"
          onClick={() => onSelect('personalInfo')}
          aria-current={activeSection === 'personalInfo' ? 'true' : undefined}
          className={cn(
            'flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm transition-colors',
            activeSection === 'personalInfo'
              ? 'bg-primary/10 font-medium text-primary'
              : 'text-muted-foreground hover:bg-accent hover:text-foreground',
          )}
        >
          <UserRound className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">Personal Info</span>
          {errorSections.personalInfo && (
            <span
              className="ml-auto h-2 w-2 shrink-0 rounded-full bg-destructive"
              aria-label="Personal Information has validation errors"
            />
          )}
        </button>
      </div>

      <div className="space-y-1.5 border-t pt-3">
        <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Sections (Drag to reorder)
        </p>
        <SortableListWrapper ids={sectionOrder} onReorder={onReorder}>
          <div className="space-y-1">
            {sectionOrder.map((key, index) => (
              <SortableNavItem
                key={key}
                sectionKey={key}
                index={index}
                total={sectionOrder.length}
                isActive={activeSection === key}
                isHidden={hiddenSet.has(key)}
                hasError={Boolean(errorSections[key])}
                count={getSectionCount(content, key)}
                onSelect={() => onSelect(key)}
                onMoveUp={() => onReorder(index, index - 1)}
                onMoveDown={() => onReorder(index, index + 1)}
                onToggleVisibility={() => onToggleVisibility(key)}
              />
            ))}
          </div>
        </SortableListWrapper>
      </div>
    </nav>
  );
}
