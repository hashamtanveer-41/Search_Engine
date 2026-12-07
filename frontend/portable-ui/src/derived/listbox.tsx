// Listbox: a list to pick from that stays on the page (not a menu that opens): members, stages,
// branches. Each option can carry something before it (a dot, an avatar), a line under it and a count
// at its end, and options can sit in groups. ↑ ↓ Home End move, typing jumps to the option that starts
// so, Enter or Space picks. With `multiple`, every value given is ticked and a pick leaves the list as
// it is (the caller toggles). The focus moves along the options themselves (one tab stop for the list).
//
//   <Listbox label="Assignee" options={people} value={who} onSelect={setWho} />
import * as React from 'react';
import { Check } from 'lucide-react';
import { cn } from '../lib/utils';
import { CheckboxMark } from '../base/checkbox';

export interface ListboxOption<V extends string = string> {
  value: V;
  label: string;
  /** Drawn in place of the label (the part a search matched); the label stays what typing finds. */
  labelContent?: React.ReactNode;
  description?: React.ReactNode;
  leading?: React.ReactNode;
  /** Muted, at the end, in figures: a count. */
  hint?: React.ReactNode;
  group?: string;
  disabled?: boolean;
}

export interface ListboxProps<V extends string = string> extends Omit<React.ComponentProps<'ul'>, 'onSelect'> {
  options: readonly ListboxOption<V>[];
  /** The list's name. */
  label: string;
  value?: V | readonly V[];
  multiple?: boolean;
  onSelect(value: V): void;
  /** What it says with no options. */
  emptyText?: React.ReactNode;
  /** The tallest it grows before it scrolls, in px. */
  maxHeight?: number;
}

function Listbox<V extends string = string>({ options, label, value, multiple = false, onSelect, emptyText = 'Nothing to choose', maxHeight, className, style, ...props }: ListboxProps<V>) {
  const chosen = new Set<string>(value === undefined ? [] : typeof value === 'string' ? [value] : value);
  const usable = options.map((o, i) => (o.disabled ? -1 : i)).filter((i) => i >= 0);
  const first = options.findIndex((o) => chosen.has(o.value) && !o.disabled);
  const [active, setActive] = React.useState(first >= 0 ? first : (usable[0] ?? -1));
  const list = React.useRef<HTMLUListElement>(null);
  const typed = React.useRef({ text: '', at: 0 });
  const id = React.useId();
  const move = (i: number) => {
    if (i < 0) return;
    setActive(i);
    list.current?.querySelector<HTMLElement>(`[data-index="${i}"]`)?.focus();
  };
  const step = (by: 1 | -1) => {
    const at = usable.indexOf(active);
    move(usable[Math.max(0, Math.min(usable.length - 1, at + by))] ?? -1);
  };
  const keys = (e: React.KeyboardEvent) => {
    const k: Record<string, () => void> = {
      ArrowDown: () => step(1), ArrowUp: () => step(-1), Home: () => move(usable[0] ?? -1), End: () => move(usable.at(-1) ?? -1),
      Enter: () => { if (active >= 0) onSelect(options[active].value); }, ' ': () => { if (active >= 0) onSelect(options[active].value); },
    };
    if (k[e.key]) { e.preventDefault(); k[e.key](); return; }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // Letters typed in quick succession are one word: jump to the first option that starts with it.
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : '') + e.key.toLowerCase(), at: now };
      const hit = usable.find((i) => options[i].label.toLowerCase().startsWith(typed.current.text));
      if (hit !== undefined) move(hit);
    }
  };
  if (!options.length) return <p data-slot="listbox-empty" className="px-3 py-6 text-center text-sm text-muted-foreground">{emptyText}</p>;
  let group: string | undefined;
  return (
    <ul ref={list} role="listbox" aria-label={label} aria-multiselectable={multiple || undefined} data-slot="listbox" onKeyDown={keys}
      className={cn('grid gap-px overflow-y-auto p-1', className)} style={{ maxHeight, ...style }} {...props}>
      {options.map((o, i) => {
        const head = o.group !== group ? (group = o.group) : undefined;
        const on = chosen.has(o.value);
        return (
          <React.Fragment key={o.value}>
            {head && <li role="presentation" className="px-2 pt-2 pb-1 text-xs font-medium text-muted-foreground first:pt-1">{head}</li>}
            <li role="option" id={`${id}-${i}`} data-index={i} aria-selected={on} aria-disabled={o.disabled || undefined} tabIndex={i === active ? 0 : -1}
              data-slot="listbox-option" onClick={() => { if (o.disabled) return; setActive(i); onSelect(o.value); }} onFocus={() => setActive(i)}
              className={cn('flex min-h-8 cursor-default items-center gap-2.5 rounded-md px-2 py-1.5 text-sm outline-none select-none pointer-coarse:min-h-11',
                'hover:bg-accent focus-visible:bg-accent aria-disabled:pointer-events-none aria-disabled:opacity-50', on && !multiple && 'bg-accent font-medium')}>
              {multiple && (
                // the row is the control: the kit's checkbox look (guard hand-checkbox)
                <CheckboxMark checked={on} />
              )}
              {o.leading && <span className="flex shrink-0 items-center">{o.leading}</span>}
              <span className="grid min-w-0 flex-1">
                <span className="truncate">{o.labelContent ?? o.label}</span>
                {o.description && <span className="truncate text-xs text-muted-foreground">{o.description}</span>}
              </span>
              {o.hint !== undefined && <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{o.hint}</span>}
              {on && !multiple && <Check aria-hidden className="size-4 shrink-0" />}
            </li>
          </React.Fragment>
        );
      })}
    </ul>
  );
}

export { Listbox };
