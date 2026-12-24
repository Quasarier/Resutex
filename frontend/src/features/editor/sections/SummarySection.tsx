import { useFormContext } from 'react-hook-form';

import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { EditorContentValues } from '@/features/editor/editorSchema';

export function SummarySection() {
  const { register, watch } = useFormContext<EditorContentValues>();
  const text = watch('summary.text') ?? '';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor="summary-text">Professional summary</Label>
        <span className="text-xs text-muted-foreground">{text.length} characters</span>
      </div>
      <Textarea
        id="summary-text"
        rows={6}
        placeholder="Summarize your core expertise, scope of impact, and what differentiates your work."
        {...register('summary.text')}
      />
      <p className="text-xs text-muted-foreground">
        Keep it concise (2–4 sentences) and focused on concrete domain strengths.
      </p>
    </div>
  );
}
