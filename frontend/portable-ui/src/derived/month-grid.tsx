// MonthGrid: one month of days to pick one from (DatePicker's, or alone on a page): the month and
// year with previous and next, the days of the week, and the days, today ringed, the chosen one
// filled, the ones out of bounds faded. Arrows move a day or a week, Page Up and Down a month (with
// Shift, a year), Home and End to the week's ends, Enter or Space picks. Dates are calendar dates,
// `YYYY-MM-DD`, with no time zone: what is picked is the day the person sees.
//
//   <MonthGrid value={day} onSelect={setDay} min="2026-01-01" />
import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from '../base/button';

// ------------------------------------------------------------------ calendar dates

const DAY = 86_400_000;
/** `YYYY-MM-DD` as days since 1970 (UTC midnight), or null. */
export function dayNumber(iso: string | undefined | null): number | null {
  const m = iso ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso) : null;
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  return new Date(t).getUTCDate() === +m[3] ? t / DAY : null;
}
export const isoDay = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);
/** Today in the person's own calendar. */
export function todayIso(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
/** The same day `months` later, kept within that month (31 Jan + 1 month is 28 or 29 Feb). */
export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return isoDay(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), Math.min(d, last)) / DAY);
}

export interface MonthGridProps extends Omit<React.ComponentProps<'div'>, 'onSelect'> {
  value?: string;
  onSelect(day: string): void;
  min?: string;
  max?: string;
  /** The day the grid opens on and moves from (default: the value, else today). */
  defaultFocus?: string;
  /** 1: Monday (default); 0: Sunday. */
  weekStartsOn?: 0 | 1;
  locale?: string;
  /** Take the focus when drawn (a popover opening). */
  autoFocus?: boolean;
}

function MonthGrid({ value, onSelect, min, max, defaultFocus, weekStartsOn = 1, locale, autoFocus = false, className, ...props }: MonthGridProps) {
  const today = todayIso();
  const [focus, setFocus] = React.useState(() => (dayNumber(defaultFocus) !== null ? defaultFocus! : dayNumber(value) !== null ? value! : today));
  const grid = React.useRef<HTMLTableElement>(null);
  const moved = React.useRef(autoFocus);
  React.useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    grid.current?.querySelector<HTMLElement>(`[data-day="${focus}"]`)?.focus();
  }, [focus]);
  const lo = dayNumber(min), hi = dayNumber(max);
  const out = (n: number) => (lo !== null && n < lo) || (hi !== null && n > hi);
  const [y, m] = focus.split('-').map(Number);
  const first = Date.UTC(y, m - 1, 1) / DAY;
  const lead = (new Date(first * DAY).getUTCDay() - weekStartsOn + 7) % 7;
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => first + i)];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
  const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...o });
  const names = Array.from({ length: 7 }, (_, i) => fmt({ weekday: 'short' }).format(new Date((3 + weekStartsOn + i) * DAY)));
  const go = (iso: string) => { moved.current = true; setFocus(iso); };
  const keys = (e: React.KeyboardEvent) => {
    const n = dayNumber(focus)!;
    const weekday = (new Date(n * DAY).getUTCDay() - weekStartsOn + 7) % 7;
    const k: Record<string, () => void> = {
      ArrowLeft: () => go(isoDay(n - 1)), ArrowRight: () => go(isoDay(n + 1)), ArrowUp: () => go(isoDay(n - 7)), ArrowDown: () => go(isoDay(n + 7)),
      PageUp: () => go(addMonths(focus, e.shiftKey ? -12 : -1)), PageDown: () => go(addMonths(focus, e.shiftKey ? 12 : 1)),
      Home: () => go(isoDay(n - weekday)), End: () => go(isoDay(n + 6 - weekday)),
      Enter: () => { if (!out(n)) onSelect(focus); }, ' ': () => { if (!out(n)) onSelect(focus); },
    };
    if (!k[e.key]) return;
    e.preventDefault();
    k[e.key]();
  };
  const title = fmt({ month: 'long', year: 'numeric' }).format(new Date(first * DAY));
  return (
    <div data-slot="month-grid" className={cn('grid w-fit gap-2', className)} {...props}>
      <div className="flex items-center gap-1">
        <span aria-live="polite" className="flex-1 ps-1.5 text-sm font-semibold">{title}</span>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Previous month" onClick={() => setFocus(addMonths(focus, -1))}><ChevronLeft /></Button>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Next month" onClick={() => setFocus(addMonths(focus, 1))}><ChevronRight /></Button>
      </div>
      <table ref={grid} role="grid" aria-label={title} onKeyDown={keys} className="border-collapse">
        <thead>
          <tr>{names.map((d) => <th key={d} scope="col" abbr={d} className="size-8 p-0 text-[11px] font-medium text-muted-foreground">{d.slice(0, 2)}</th>)}</tr>
        </thead>
        <tbody>
          {weeks.map((w, i) => (
            <tr key={i}>
              {w.map((n, j) => {
                if (n === null) return <td key={j} className="p-0" />;
                const iso = isoDay(n);
                const chosen = iso === value, isToday = iso === today, off = out(n);
                return (
                  <td key={j} className="p-0" role="gridcell" aria-selected={chosen || undefined}>
                    <button type="button" data-day={iso} tabIndex={iso === focus ? 0 : -1} disabled={off} aria-current={isToday ? 'date' : undefined}
                      aria-label={fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(n * DAY))}
                      onClick={() => { setFocus(iso); onSelect(iso); }} onFocus={() => setFocus(iso)}
                      className={cn('grid size-8 place-items-center rounded-md text-sm tabular-nums outline-none ui-focus pointer-coarse:size-10',
                        chosen ? 'bg-primary font-semibold text-primary-foreground' : 'hover:bg-accent',
                        isToday && !chosen && 'font-semibold text-info ring-1 ring-info-line ring-inset',
                        off && 'pointer-events-none opacity-35')}>
                      {new Date(n * DAY).getUTCDate()}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export { MonthGrid };
