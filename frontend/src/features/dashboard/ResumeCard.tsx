import { Copy, ExternalLink, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  capitalize,
  formatRelativeDate,
  getStatusBadgeVariant,
} from '@/features/dashboard/format';
import type { ResumeSummary } from '@/features/resumes/api';

interface ResumeCardProps {
  resume: ResumeSummary;
  onRename: (resume: ResumeSummary) => void;
  onDuplicate: (resume: ResumeSummary) => void;
  onDelete: (resume: ResumeSummary) => void;
  duplicatingId?: string | null;
}

export function ResumeCard({
  resume,
  onRename,
  onDuplicate,
  onDelete,
  duplicatingId,
}: ResumeCardProps) {
  return (
    <Card className="group flex flex-col justify-between transition-shadow hover:shadow-md">
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 pb-3">
        <div className="min-w-0 space-y-1.5">
          <CardTitle className="truncate text-base leading-snug">
            <Link to={`/resumes/${resume.id}`} className="hover:text-primary hover:underline">
              {resume.title}
            </Link>
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={getStatusBadgeVariant(resume.status)}>
              {capitalize(resume.status)}
            </Badge>
            <span className="text-xs text-muted-foreground">
              {capitalize(resume.template_id)} · {resume.page_size}
            </span>
          </div>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 shrink-0 p-0 text-muted-foreground"
              aria-label={`Actions for ${resume.title}`}
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link to={`/resumes/${resume.id}`}>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                Open
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onRename(resume)}>
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Rename / Status
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => onDuplicate(resume)}
              disabled={duplicatingId === resume.id}
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              Duplicate
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => onDelete(resume)}
              className="text-destructive focus:bg-destructive/10 focus:text-destructive"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </CardHeader>

      <CardContent className="flex items-center justify-between pt-0 text-xs text-muted-foreground">
        <span>Updated {formatRelativeDate(resume.updated_at)}</span>
        <span>Rev {resume.revision}</span>
      </CardContent>
    </Card>
  );
}
