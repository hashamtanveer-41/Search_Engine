// SearchMenu: a search field whose results open under it as a dropdown joined to it (30 Nov 2026:
// "promote this one and expand like dropdown"), over the page rather than pushing it down. Built from
// SearchInput, the base Popover and TextHighlight: typing opens it with what matches (each result's
// words that matched marked), Up and Down move through them, Enter picks one, Escape closes it (and a
// second Escape clears the field). It is a combobox: the field owns the list and says which is active.
//
// What a jump-to search needs as well (The app's "Search or jump to", 2 Dec 2026):
//  - groups: items with a `group` are drawn under its heading ("Recent", "In Built Ahead Docs"), in the order given;
//  - suggestions: what the menu holds while the field is empty, opened by focusing it;
//  - a footer under the list (the keys to use: <Keys>, hidden on touch by the caller);
//  - a menu wider than the field, aligned to either end of it (`menuClassName`, `align`), spaced from it rather than joined;
//  - `inline`: the list drawn under the field in the page itself, always shown (in a sheet or a dialog, where a dropdown has no room).
//
//   <SearchMenu label="Find a task" items={tasks} value={q} onValueChange={setQ} onPick={(t) => open(t.id)} />
import * as React from 'react';
import { cn } from '../lib/utils';
import { Popover, PopoverAnchor, PopoverContent } from '../base/popover';
import { SearchInput } from './search-input';
import { TextHighlight } from './text-highlight';

export interface SearchMenuItem {
  id: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  /** The heading it is drawn under; items of a group come together, in the order given. */
  group?: string;
  /** Drawn at the end of its row, quieter (what kind it is). */
  meta?: React.ReactNode;
}

export interface SearchMenuProps<T extends SearchMenuItem> extends Omit<React.ComponentProps<'div'>, 'onChange'> {
  label: string;
  placeholder?: string;
  items: readonly T[];
  value: string;
  onValueChange(value: string): void;
  onPick(item: T): void;
  /** Which items match; by default the label holds every word typed. */
  filter?(item: T, query: string): boolean;
  /** At most this many results. */
  max?: number;
  empty?: React.ReactNode;
  /** Shown while the field is empty, once it has the focus (recent ones, where you are). */
  suggestions?: readonly T[];
  /** Under the list: the keys to use, a hint. */
  footer?: React.ReactNode;
  /** Classes for the footer (hidden on touch, where there are no keys). */
  footerClassName?: string;
  /** Classes for the dropdown (wider than a narrow field, say). */
  menuClassName?: string;
  /** Which end of the field a wider menu lines up with. */
  align?: 'start' | 'end';
  /** The menu is joined to the field (as wide, the corners squared into it); off for a wider menu, which sits just below. */
  joined?: boolean;
  /** The list in the page under the field, always shown, instead of a dropdown. */
  inline?: boolean;
  /** The field itself, to focus it from a shortcut. */
  inputRef?: React.Ref<HTMLInputElement>;
  autoFocus?: boolean;
  /** Classes for the field's input. */
  inputClassName?: string;
  /** Beside the field, inline (a Cancel on a phone). */
  beside?: React.ReactNode;
}

const holdsAll = (item: SearchMenuItem, q: string) => q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => item.label.toLowerCase().includes(w));
const NONE: readonly never[] = [];

function SearchMenu<T extends SearchMenuItem>({
  label, placeholder = label, items, value, onValueChange, onPick, filter = holdsAll, max = 8, empty = 'Nothing matches.', suggestions = NONE, footer, footerClassName,
  menuClassName, align = 'start', joined = true, inline = false, inputRef, autoFocus, inputClassName, beside, className, ...props
}: SearchMenuProps<T>) {
  const id = React.useId();
  const [open, setOpen] = React.useState(false);
  const [at, setAt] = React.useState(0);
  const field = React.useRef<HTMLDivElement>(null);
  const list = React.useRef<HTMLUListElement>(null);
  const q = value.trim();
  const found = React.useMemo(() => (q ? items.filter((i) => filter(i, q)).slice(0, max) : suggestions), [items, q, filter, max, suggestions]);
  const has = q !== '' || suggestions.length > 0;
  const shown = inline || (open && has);
  const active = Math.min(at, Math.max(0, found.length - 1));
  const pick = (item: T) => { onPick(item); setOpen(false); };
  // The active row stays in sight as the arrows move through a list that scrolls.
  React.useEffect(() => { list.current?.querySelector('[data-active]')?.scrollIntoView?.({ block: 'nearest' }); }, [active, shown]);

  const input = (
    <SearchInput ref={inputRef} aria-label={label} placeholder={placeholder} value={value} autoFocus={autoFocus}
      role="combobox" aria-expanded={shown} aria-controls={shown ? `${id}-list` : undefined} aria-autocomplete="list"
      aria-activedescendant={shown && found.length ? `${id}-${active}` : undefined}
      onValueChange={(v) => { onValueChange(v); setAt(0); setOpen(v.trim() !== '' || suggestions.length > 0); }}
      onFocus={() => { if (has) setOpen(true); }}
      onClick={() => { if (has) setOpen(true); }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && shown && !inline) { e.preventDefault(); e.stopPropagation(); setOpen(false); return; }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          if (!shown) { setOpen(has); return; }
          if (found.length) setAt((active + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length);
        } else if (e.key === 'Enter' && shown && found[active]) { e.preventDefault(); pick(found[active]); }
      }}
      // Joined: while the list is open the field's lower corners square off into it.
      inputClassName={cn(shown && joined && !inline && 'rounded-b-none', inputClassName)} />
  );

  const results = (
    <>
      {found.length === 0 ? <p className="px-3 py-3 text-sm text-muted-foreground">{empty}</p> : (
        <ul ref={list} id={`${id}-list`} role="listbox" aria-label={label} className="grid min-h-0 content-start gap-px overflow-y-auto overscroll-contain p-1">
          {found.map((item, i) => {
            const head = item.group && item.group !== found[i - 1]?.group;
            return (
              <React.Fragment key={item.id}>
                {/* A heading is not an option: the arrows pass over it, a screen reader hears it with the first of its group. */}
                {head && <li role="presentation" data-slot="search-menu-group" className="px-2 pt-2 pb-1 text-xs font-medium text-muted-foreground first:pt-1">{item.group}</li>}
                <li id={`${id}-${i}`} role="option" aria-selected={i === active} data-active={i === active || undefined}
                  onPointerMove={() => setAt(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(item)}
                  className="flex min-h-8 cursor-default items-center gap-2.5 rounded-md px-2 py-1 text-sm data-active:bg-accent pointer-coarse:min-h-11 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground">
                  {item.icon}
                  <span className="grid min-w-0 flex-1">
                    <TextHighlight fit text={item.label} query={q} />
                    {item.description && <span className="truncate text-xs text-muted-foreground">{item.description}</span>}
                  </span>
                  {item.meta && <span className="shrink-0 text-xs text-muted-foreground">{item.meta}</span>}
                </li>
              </React.Fragment>
            );
          })}
        </ul>
      )}
      {footer && <div data-slot="search-menu-footer" className={cn('flex min-w-0 shrink-0 items-center gap-3 border-t px-3 py-2 text-xs text-muted-foreground', footerClassName)}>{footer}</div>}
    </>
  );

  if (inline) {
    return (
      <div ref={field} data-slot="search-menu" data-inline="" className={cn('grid min-h-0 w-full min-w-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-1', className)} {...props}>
        {beside ? <div className="flex min-w-0 items-center gap-2">{input}{beside}</div> : input}
        {results}
      </div>
    );
  }
  return (
    <Popover open={shown} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div ref={field} data-slot="search-menu" data-open={shown || undefined} className={cn('w-full min-w-0', className)} {...props}>{input}</div>
      </PopoverAnchor>
      <PopoverContent align={align} sideOffset={joined ? -1 : 4} onOpenAutoFocus={(e) => e.preventDefault()} onCloseAutoFocus={(e) => e.preventDefault()}
        onInteractOutside={(e) => { if (field.current?.contains(e.target as Node)) e.preventDefault(); }}
        className={cn('flex max-h-(--radix-popover-content-available-height) flex-col p-0', joined ? 'w-(--radix-popover-trigger-width) rounded-t-none' : 'w-(--radix-popover-trigger-width)', menuClassName)}>
        {results}
      </PopoverContent>
    </Popover>
  );
}

export { SearchMenu };
