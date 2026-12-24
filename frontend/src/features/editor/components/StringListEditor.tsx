import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface StringListEditorProps {
  label: string;
  items: string[];
  onChange: (nextItems: string[]) => void;
  placeholder?: string;
  addLabel?: string;
  idPrefix: string;
}

export function StringListEditor({
  label,
  items,
  onChange,
  placeholder = 'Add item…',
  addLabel = 'Add item',
  idPrefix,
}: StringListEditorProps) {
  const handleAdd = () => {
    onChange([...items, '']);
  };

  const handleUpdate = (index: number, value: string) => {
    const next = [...items];
    next[index] = value;
    onChange(next);
  };

  const handleRemove = (index: number) => {
    onChange(items.filter((_, idx) => idx !== index));
  };

  const handleMove = (from: number, to: number) => {
    if (to < 0 || to >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(from, 1);
    if (moved !== undefined) {
      next.splice(to, 0, moved);
      onChange(next);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>{label}</Label>
        <Button type="button" variant="outline" size="sm" onClick={handleAdd}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {addLabel}
        </Button>
      </div>

      {items.length === 0 ? (
        <p className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
          No entries added yet.
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((item, index) => (
            <li key={`${idPrefix}-${index}`} className="flex items-center gap-1.5">
              <Input
                id={`${idPrefix}-${index}`}
                aria-label={`${label} ${index + 1}`}
                value={item}
                placeholder={placeholder}
                onChange={(event) => handleUpdate(index, event.target.value)}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 w-8 shrink-0 p-0 text-muted-foreground"
                disabled={index === 0}
                onClick={() => handleMove(index, index - 1)}
                aria-label={`Move ${label} ${index + 1} up`}
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 w-8 shrink-0 p-0 text-muted-foreground"
                disabled={index >= items.length - 1}
                onClick={() => handleMove(index, index + 1)}
                aria-label={`Move ${label} ${index + 1} down`}
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 w-8 shrink-0 p-0 text-muted-foreground hover:text-destructive"
                onClick={() => handleRemove(index)}
                aria-label={`Remove ${label} ${index + 1}`}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
