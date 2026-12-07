// MultiSelect: several things chosen from a known list (assignees, labels): each chosen one is a chip
// in the field with an × to take it off, and typing in the field finds more (a Combobox under it).
// Backspace in an empty field takes off the last one. TagInput: the same for free words (tags): what is
// typed becomes a chip on Enter or a comma, checked first (`validate`), never twice.
//
//   <MultiSelect aria-label="Assignees" values={who} onValuesChange={setWho} options={people} />
//   <TagInput aria-label="Tags" tags={tags} onTagsChange={setTags} suggestions={known} lower />
import * as React from 'react';
import { X } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from '../base/button';
import { Chip } from '../base/chip';
import { Combobox } from './combobox';

export interface MultiSelectOption<V extends string = string> { value: V; label: string; detail?: React.ReactNode }

/** A chosen thing in the field, with its × (which says what it takes off). */
function Picked({ label, onRemove, wrong, disabled }: { label: string; onRemove(): void; wrong?: boolean; disabled?: boolean }) {
  return (
    <Chip data-slot="picked" tone={wrong ? 'bad' : 'neutral'} className="h-6 max-w-full gap-0.5 pe-0.5">
      <span className="truncate">{label}</span>
      <Button type="button" variant="ghost" size="icon-xs" aria-label={`Remove ${label}`} disabled={disabled} onClick={onRemove}
        className="size-5 text-muted-foreground hover:text-foreground">
        <X aria-hidden />
      </Button>
    </Chip>
  );
}

/** The field: chips, then the box that is typed in. A press anywhere in it puts the focus in the box. */
function Frame({ disabled, invalid, children, className }: { disabled?: boolean; invalid?: boolean; children: React.ReactNode; className?: string }) {
  const box = React.useRef<HTMLDivElement>(null);
  return (
    <div ref={box} data-slot="multi-select" aria-disabled={disabled || undefined} aria-invalid={invalid || undefined}
      onMouseDown={(e) => { if (e.target === box.current) { e.preventDefault(); box.current?.querySelector('input')?.focus(); } }}
      className={cn('flex min-h-8 w-full min-w-0 flex-wrap items-center gap-1 rounded-md border border-input bg-(--field) px-1 py-1 text-sm',
        'border-b-(--input-edge) focus-within:border-b-ring focus-within:shadow-[inset_0_-1px_0_var(--ring)] aria-invalid:border-b-destructive aria-disabled:opacity-50',
        className)}>
      {children}
    </div>
  );
}

const BARE = 'h-6 min-w-24 flex-1 border-0 bg-transparent! px-1.5 shadow-none! focus-visible:ring-0 pointer-coarse:h-8 [background-size:0_0]!';

export interface MultiSelectProps<V extends string = string> {
  values: readonly V[];
  onValuesChange(values: V[]): void;
  options: readonly MultiSelectOption<V>[];
  /** Chosen ones leave the list (default); false: they stay. */
  hideSelected?: boolean;
  /** The field takes no more once this many are chosen, and says why. */
  maxSelected?: number;
  placeholder?: string;
  emptyText?: React.ReactNode;
  disabled?: boolean;
  'aria-label'?: string;
  id?: string;
  className?: string;
}

function MultiSelect<V extends string = string>({ values, onValuesChange, options, hideSelected = true, maxSelected, placeholder = 'Add…', emptyText = 'No matches', disabled, className, ...props }: MultiSelectProps<V>) {
  const [query, setQuery] = React.useState('');
  const byValue = new Map(options.map((o) => [o.value as string, o]));
  const full = maxSelected !== undefined && values.length >= maxSelected;
  const shown = options.filter((o) => !hideSelected || !values.includes(o.value));
  const take = (v: string) => {
    if (!byValue.has(v) || full) return;
    onValuesChange(values.includes(v as V) ? values.filter((x) => x !== v) : [...values, v as V]);
    setQuery('');
  };
  return (
    <div className={cn('grid gap-1', className)}>
      <Frame disabled={disabled}>
        {values.map((v) => <Picked key={v} label={byValue.get(v)?.label ?? v} disabled={disabled} onRemove={() => onValuesChange(values.filter((x) => x !== v))} />)}
        <Combobox {...props} value={query} onValueChange={setQuery} disabled={disabled || full} placeholder={full ? '' : placeholder}
          options={shown.map((o) => ({ value: o.value, label: o.label, detail: o.detail }))}
          filter={(v, q) => (byValue.get(v)?.label ?? v).toLocaleLowerCase().includes(q.trim().toLocaleLowerCase())}
          onChoose={take} emptyText={emptyText} className="w-auto flex-1" inputClassName={BARE}
          onKeyDown={(e) => { if (e.key === 'Backspace' && !query && values.length) { e.preventDefault(); onValuesChange(values.slice(0, -1)); } }} />
      </Frame>
      {full && <p className="text-xs text-muted-foreground">At most {maxSelected}: take one off to choose another.</p>}
    </div>
  );
}

export interface TagInputProps {
  tags: readonly string[];
  onTagsChange(tags: string[]): void;
  /** Keys that make a chip of what is typed. */
  commitKeys?: readonly ('Enter' | ',' | 'Tab')[];
  /** Fold to lower case. */
  lower?: boolean;
  /** A reason to refuse a tag, or null. */
  validate?(tag: string): string | null;
  maxTags?: number;
  suggestions?: readonly string[];
  placeholder?: string;
  disabled?: boolean;
  'aria-label'?: string;
  id?: string;
  className?: string;
}

function TagInput({ tags, onTagsChange, commitKeys = ['Enter', ','], lower = false, validate, maxTags, suggestions = [], placeholder = 'Add a tag', disabled, className, ...props }: TagInputProps) {
  const [text, setText] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const full = maxTags !== undefined && tags.length >= maxTags;
  const commit = (raw: string) => {
    const tag = (lower ? raw.toLocaleLowerCase() : raw).trim().replace(/,$/, '').trim();
    if (!tag) return;
    if (tags.some((t) => t.toLocaleLowerCase() === tag.toLocaleLowerCase())) { setText(''); return; }
    const why = validate?.(tag) ?? null;
    if (why) { setError(why); return; }
    setError(null);
    onTagsChange([...tags, tag]);
    setText('');
  };
  return (
    <div className={cn('grid gap-1', className)}>
      <Frame disabled={disabled} invalid={!!error}>
        {tags.map((t) => <Picked key={t} label={t} wrong={!!validate?.(t)} disabled={disabled} onRemove={() => onTagsChange(tags.filter((x) => x !== t))} />)}
        <Combobox {...props} value={text} onValueChange={(v) => { setText(v); setError(null); }} disabled={disabled || full} placeholder={full ? '' : placeholder}
          options={suggestions.filter((s) => !tags.includes(s))} allowCreate onChoose={commit} className="w-auto flex-1" inputClassName={BARE}
          aria-invalid={!!error || undefined}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !text && tags.length) { e.preventDefault(); onTagsChange(tags.slice(0, -1)); return; }
            if ((commitKeys as readonly string[]).includes(e.key) && e.key !== 'Enter' && text.trim()) { e.preventDefault(); commit(text); }
          }} />
      </Frame>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      {full && !error && <p className="text-xs text-muted-foreground">At most {maxTags} tags.</p>}
    </div>
  );
}

export { MultiSelect, TagInput };
