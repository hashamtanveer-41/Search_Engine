// QuickAddField: one line to add an item fast, read as it is typed: "Ship the archive @priya !high"
// is the item's text, and the line shows under it what it understood (chips: Priya, High) and what it
// could not find (warn chips: "No one called @sam"). Enter adds it (the field keeps the text until
// the caller empties it); Ctrl or ⌘ + Enter, or More options, opens the full form with what was
// typed; Escape empties it. A line above can say where the item will go.
//
//   <QuickAddField aria-label="Add a task" value={text} onValueChange={setText} parse={readTask} onSubmit={add} onMore={openForm} />
import * as React from 'react';
import { CornerDownLeft, Maximize2, Plus } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from '../base/button';
import { Chip } from '../base/chip';
import { Input } from '../base/input';
import { Kbd } from '../base/kbd';

export interface QuickAddToken { key: string; label: string }
export interface QuickAddParse { tokens: readonly QuickAddToken[]; unknown?: readonly QuickAddToken[] }

export interface QuickAddFieldProps extends Omit<React.ComponentProps<'input'>, 'value' | 'onChange' | 'onSubmit'> {
  value: string;
  onValueChange(value: string): void;
  /** Reads the line, as it is typed. */
  parse(text: string): QuickAddParse;
  onSubmit(text: string): void;
  /** The full form, with what was typed. */
  onMore?(text: string): void;
  /** Where the next item goes, above the field. */
  context?: React.ReactNode;
  /** Why the last add failed, under the field. */
  error?: React.ReactNode;
}

function QuickAddField({ value, onValueChange, parse, onSubmit, onMore, context, error, className, disabled, onKeyDown, placeholder = 'Add an item', ...props }: QuickAddFieldProps) {
  const read = React.useMemo(() => parse(value), [parse, value]);
  const unknown = read.unknown ?? [];
  return (
    <div data-slot="quick-add-field" className={cn('@container/quick-add grid gap-1.5', className)}>
      {context && <div className="text-xs text-muted-foreground">{context}</div>}
      <div className="relative">
        <Plus aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input {...props} value={value} disabled={disabled} placeholder={placeholder} aria-invalid={!!error || undefined}
          onChange={(e) => onValueChange(e.target.value)} className={cn('ps-8', onMore ? 'pe-16 @sm/quick-add:pe-28' : 'pe-10')}
          onKeyDown={(e) => {
            onKeyDown?.(e);
            if (e.defaultPrevented) return;
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if ((e.metaKey || e.ctrlKey) && onMore) onMore(value);
              else if (value.trim()) onSubmit(value);
            } else if (e.key === 'Escape' && value) {
              e.preventDefault();
              e.stopPropagation();
              onValueChange('');
            }
          }} />
        <div className="absolute top-1/2 right-1.5 flex -translate-y-1/2 items-center gap-1">
          {/* Narrow (a phone), More options is its icon, so the field keeps its room for what is typed. */}
          {onMore && <Button type="button" variant="ghost" size="xs" disabled={disabled} aria-label="More options" title="More options" onClick={() => onMore(value)}><Maximize2 className="@sm/quick-add:hidden" /><span className="hidden @sm/quick-add:inline">More options</span></Button>}
          <Kbd aria-hidden className="hidden sm:inline-flex"><CornerDownLeft className="size-3" /></Kbd>
        </div>
      </div>
      {(read.tokens.length > 0 || unknown.length > 0) && (
        <div data-slot="quick-add-read" aria-live="polite" className="flex flex-wrap gap-1">
          {read.tokens.map((t) => <Chip key={t.key} tone="info" size="sm">{t.label}</Chip>)}
          {unknown.map((t) => <Chip key={t.key} tone="warn" size="sm">{t.label}</Chip>)}
        </div>
      )}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

export { QuickAddField };
