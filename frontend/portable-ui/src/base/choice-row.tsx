// ChoiceRow: one choice out of a few, words in a row with a bar under the chosen one (a view: "As readers
// see it", "Text and comments", "What changed"; a period: Week, Term). It was Segmented; the tabs are drawn
// by it too (derived/tabs.tsx), so the two look and move the same (30 Nov 2026: one look, no pill
// inside a pill). The arrow keys, Home and End move between items and Space or Enter chooses; as a tab row
// (`role="tablist"`) the arrows choose as they move, as tabs do. A screen reader hears a choice of one, and
// it cannot be emptied: pressing the chosen item again keeps it. The bar slides between items on springs,
// and press-and-drag moves it (a finger too): the shared track (base/track.tsx). An item's `count` is a
// plain figure after its label, a little lighter.
//
//   <ChoiceRow aria-label="View" value={view} onValueChange={setView}>
//     <ChoiceRowItem value="lesson">As readers see it</ChoiceRowItem>
//     <ChoiceRowItem value="flagged" count={3}>Flagged</ChoiceRowItem>
//   </ChoiceRow>
import * as React from 'react';
import { cn } from '../lib/utils';
import { ITEM, LINE_BAR, TRACK, useTrack } from './track';
import { Count, type CountTone } from './count';

/** A single-choice value that cannot be emptied: controlled by `value` when given, else its own. */
export function useSingleChoice(value: string | undefined, defaultValue: string | undefined, onValueChange?: (value: string) => void) {
  const [own, setOwn] = React.useState(defaultValue ?? '');
  const current = value ?? own;
  const choose = (next: string) => {
    if (!next || next === current) return;
    if (value === undefined) setOwn(next);
    onValueChange?.(next);
  };
  return [current, choose] as const;
}

type ChoiceRowSize = 'sm' | 'default';
type ChoiceRowRole = 'radiogroup' | 'tablist';

interface RowContext { current: string; choose(v: string): void; size: ChoiceRowSize; role: ChoiceRowRole; disabled: boolean }
const Row = React.createContext<RowContext>({ current: '', choose: () => undefined, size: 'default', role: 'radiogroup', disabled: false });

const ITEMS = '[data-choice-item]:not(:disabled)';

export interface ChoiceRowProps extends Omit<React.ComponentProps<'div'>, 'defaultValue' | 'dir' | 'onChange' | 'role'> {
  value?: string;
  defaultValue?: string;
  onValueChange?(value: string): void;
  disabled?: boolean;
  size?: ChoiceRowSize;
  /** `tablist` for a row of tabs (derived/tabs.tsx): its items are tabs, and the arrows choose. */
  role?: ChoiceRowRole;
  /** The bar's data-slot (the tabs': `tabs-indicator`). */
  indicatorSlot?: string;
}

function ChoiceRow({ value, defaultValue, onValueChange, size = 'default', role = 'radiogroup', disabled = false, indicatorSlot, className, children, ref, onPointerDown, onKeyDown, ...props }: ChoiceRowProps) {
  const [current, choose] = useSingleChoice(value, defaultValue, onValueChange);
  const slot = (props as { 'data-slot'?: string })['data-slot'] ?? 'choice-row';
  const track = useTrack<HTMLDivElement>({
    items: '[data-choice-item]',
    chosen: '[data-chosen]',
    pick: (item) => { if (item.dataset.value) choose(item.dataset.value); },
    onPointerDown,
  });
  const setRoot = React.useCallback((el: HTMLDivElement | null) => {
    track.ref.current = el;
    if (typeof ref === 'function') return ref(el);
    if (ref) (ref as React.RefObject<HTMLDivElement | null>).current = el;
  }, [ref, track.ref]);
  // With nothing chosen, the first item is where Tab lands (the chosen one is, otherwise).
  React.useLayoutEffect(() => {
    const root = track.ref.current;
    if (!root || root.querySelector('[data-chosen]')) return;
    root.querySelector<HTMLElement>(ITEMS)?.setAttribute('tabindex', '0');
  });
  const move = (e: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    const items = [...e.currentTarget.querySelectorAll<HTMLButtonElement>(ITEMS)];
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
    const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[e.key];
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : step ? (at + step + items.length) % items.length : -1;
    if (to < 0) return;
    e.preventDefault();
    items[to].focus();
    if (role === 'tablist' && items[to].dataset.value) choose(items[to].dataset.value);
  };

  return (
    <Row.Provider value={{ current, choose, size, role, disabled }}>
      <div
        {...props}
        ref={setRoot}
        role={role}
        aria-orientation={role === 'tablist' ? 'horizontal' : undefined}
        aria-disabled={disabled || undefined}
        data-slot={slot}
        onKeyDown={move}
        onPointerDown={track.onPointerDown}
        // Never wider than the room it has: on a narrow screen its items scroll inside it, and the page
        // does not scroll sideways (a playground card on a phone did, 17 Nov). A hairline under the row,
        // the bar on it under the chosen item.
        className={cn(TRACK, 'gap-4 rounded-none bg-transparent p-0 shadow-[inset_0_-1px_0_var(--border)]', size === 'sm' ? 'h-7' : 'h-8', className)}>
        {track.box && (
          <span ref={track.indicator} aria-hidden data-slot={indicatorSlot ?? `${slot}-indicator`} className={LINE_BAR}
            style={{ top: track.box.y + track.box.h - 2 }} />
        )}
        {children}
      </div>
    </Row.Provider>
  );
}

export interface ChoiceRowItemProps extends Omit<React.ComponentProps<'button'>, 'value'> {
  value: string;
  /** A number shown after the label (items waiting, results). */
  count?: number;
  /** Drawn before the label (a section's icon on a tab, 30 Nov 2026: "extend tab to have icons"). */
  icon?: React.ReactNode;
  /** The count as the kit's Count pill rather than a quiet figure (a section's waiting items). */
  countPill?: boolean;
  /** The pill's tone (a log source's errors in bad). */
  countTone?: CountTone;
}

function ChoiceRowItem({ value, count, icon, countPill = false, countTone, disabled, className, children, onClick, ...props }: ChoiceRowItemProps) {
  const row = React.useContext(Row);
  const on = row.current === value;
  const tab = row.role === 'tablist';
  return (
    <button
      type="button"
      role={tab ? 'tab' : 'radio'}
      aria-checked={tab ? undefined : on}
      aria-selected={tab ? on : undefined}
      tabIndex={on ? 0 : -1}
      disabled={disabled || row.disabled}
      data-slot="choice-row-item"
      data-choice-item=""
      data-value={value}
      data-chosen={on ? '' : undefined}
      data-state={tab ? (on ? 'active' : 'inactive') : (on ? 'on' : 'off')}
      {...props}
      onClick={(e) => { onClick?.(e); if (!e.defaultPrevented) row.choose(value); }}
      className={cn(
        ITEM,
        'h-full min-w-0 rounded-sm px-0.5 shadow-none',
        row.size === 'sm' ? 'text-xs' : 'text-sm',
        'data-chosen:text-foreground dark:data-chosen:text-foreground',
        // Focused, a ring inside the item: one outside it ran over its neighbours (29 Nov 2026).
        'ui-focus-inset focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/45',
        className,
      )}>
      {icon && <span aria-hidden data-slot="choice-row-icon" className="flex shrink-0">{icon}</span>}
      {children}
      {count !== undefined && (countPill
        ? <Count data-slot="choice-row-count" value={count} size="sm" ring={false} tone={countTone} className={on || countTone ? undefined : 'opacity-70'} />
        : <span data-slot="choice-row-count" className="tabular-nums opacity-60">{count}</span>)}
    </button>
  );
}

export { ChoiceRow, ChoiceRowItem };
