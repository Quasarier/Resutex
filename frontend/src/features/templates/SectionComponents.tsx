import type { ReactNode } from 'react';

import { getDensityMetrics } from '@/features/templates/designTokens';
import type { SectionVariant } from '@/features/templates/primitiveHelpers';
import type { ResumeDesign } from '@/schemas/resume';

export function EntryWrapper({
  variant,
  dateRange,
  children,
}: {
  variant: SectionVariant;
  dateRange?: string;
  children: ReactNode;
}) {
  if (variant === 'date-rail') {
    return (
      <div className="grid grid-cols-[88px_1fr] gap-3">
        <div className="pt-0.5 text-[0.86em] font-medium opacity-70">{dateRange || '—'}</div>
        <div className="min-w-0 space-y-1">{children}</div>
      </div>
    );
  }
  return <div className="space-y-1">{children}</div>;
}

export function SectionHeading({
  title,
  design,
  className = '',
}: {
  title: string;
  design: ResumeDesign;
  className?: string;
}) {
  const headingSize = `${Math.max(0.85, Math.min(1.25, design.headingScale * 0.78))}em`;

  switch (design.headingStyle) {
    case 'uppercase_rule':
      return (
        <h3
          className={`mb-2 border-b pb-0.5 font-bold uppercase tracking-[0.12em] ${className}`}
          style={{
            color: design.primaryColor,
            borderColor: design.accentColor,
            fontSize: headingSize,
          }}
        >
          {title}
        </h3>
      );
    case 'left_bar':
      return (
        <h3
          className={`mb-2 border-l-[3px] pl-2 font-bold tracking-tight ${className}`}
          style={{
            color: design.primaryColor,
            borderColor: design.accentColor,
            fontSize: headingSize,
          }}
        >
          {title}
        </h3>
      );
    case 'pill':
      return (
        <h3 className={`mb-2 ${className}`}>
          <span
            className="inline-block rounded px-2 py-0.5 font-semibold uppercase tracking-wider text-white"
            style={{
              backgroundColor: design.accentColor,
              fontSize: `calc(${headingSize} * 0.88)`,
            }}
          >
            {title}
          </span>
        </h3>
      );
    case 'clean':
      return (
        <h3
          className={`mb-2 font-semibold uppercase tracking-[0.16em] ${className}`}
          style={{
            color: design.accentColor,
            fontSize: `calc(${headingSize} * 0.85)`,
          }}
        >
          {title}
        </h3>
      );
    case 'underline':
    default:
      return (
        <h3
          className={`mb-2 border-b pb-1 font-semibold tracking-tight ${className}`}
          style={{
            color: design.primaryColor,
            borderColor: `${design.accentColor}66`,
            fontSize: headingSize,
          }}
        >
          {title}
        </h3>
      );
  }
}

export function BulletList({
  items,
  design,
  marker = 'disc',
}: {
  items: string[];
  design: ResumeDesign;
  marker?: 'disc' | 'dash';
}) {
  const cleaned = items.map((i) => i.trim()).filter(Boolean);
  if (cleaned.length === 0) return null;
  const density = getDensityMetrics(design.density);
  return (
    <ul
      className={marker === 'disc' ? 'list-disc pl-4' : 'space-y-0.5 pl-0'}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: `${density.bulletGapPx}px`,
        fontSize: '0.94em',
      }}
    >
      {cleaned.map((item, idx) => (
        <li key={idx} className={marker === 'dash' ? 'flex gap-1.5' : undefined}>
          {marker === 'dash' && (
            <span style={{ color: design.accentColor }} aria-hidden="true">
              –
            </span>
          )}
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function EntryHeader({
  title,
  subtitle,
  dateRange,
  location,
  design,
  hideDate = false,
}: {
  title: string;
  subtitle?: string;
  dateRange?: string;
  location?: string;
  design: ResumeDesign;
  hideDate?: boolean;
}) {
  const showDate = !hideDate && Boolean(dateRange);
  const showLocation = Boolean(location);

  if (design.locationFormat === 'below') {
    return (
      <div className="space-y-0.5">
        <div className="flex items-baseline justify-between gap-2">
          <p className="font-semibold" style={{ color: design.primaryColor }}>
            {title}
          </p>
          {showDate && <span className="shrink-0 text-[0.88em] opacity-75">{dateRange}</span>}
        </div>
        {subtitle && <p className="text-[0.93em] font-medium opacity-90">{subtitle}</p>}
        {showLocation && <p className="text-[0.86em] opacity-70">{location}</p>}
      </div>
    );
  }

  if (design.locationFormat === 'inline') {
    return (
      <div className="space-y-0.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2">
          <p className="font-semibold" style={{ color: design.primaryColor }}>
            {title}
          </p>
          {showDate && <span className="shrink-0 text-[0.88em] opacity-75">{dateRange}</span>}
        </div>
        {(subtitle || showLocation) && (
          <p className="text-[0.92em] opacity-85">
            {[subtitle, location].filter(Boolean).join(' · ')}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-0.5">
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-semibold" style={{ color: design.primaryColor }}>
          {title}
        </p>
        {showDate && <span className="shrink-0 text-[0.88em] opacity-75">{dateRange}</span>}
      </div>
      {(subtitle || showLocation) && (
        <div className="flex items-baseline justify-between gap-2 text-[0.92em]">
          <span className="italic opacity-90">{subtitle}</span>
          {showLocation && <span className="shrink-0 text-[0.92em] opacity-70">{location}</span>}
        </div>
      )}
    </div>
  );
}
