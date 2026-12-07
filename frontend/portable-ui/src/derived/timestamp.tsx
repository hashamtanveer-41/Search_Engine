// Timestamp: a moment, in words that fit where it is: "3 min ago" in a list, "29 Nov 2026" on a
// record, "13:05" in a log. The other form shows in its tooltip, and it is a <time> with the exact
// moment for machines. Relative ones keep themselves current: one clock (useNow) ticks for every
// timestamp on the page, each minute (each second while under a minute old).
//
//   <Timestamp value={run.started_at} />
//   <Timestamp value={doc.updated} format="date" />
import * as React from 'react';
import { cn } from '../lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from '../base/tooltip';

export type TimestampFormat = 'relative' | 'date' | 'datetime' | 'time' | 'seconds';

export interface TimestampProps extends Omit<React.ComponentProps<'time'>, 'children'> {
  /** An ISO string, epoch milliseconds or a Date. Missing or invalid shows `empty`. */
  value: string | number | Date | null | undefined;
  format?: TimestampFormat;
  /** For a missing or invalid value. */
  empty?: string;
  /** The other form in a tooltip. */
  tooltip?: boolean;
  /** A `now` the caller already has (one useNow for a whole list). */
  now?: number;
  /** The locale to write it in; the browser's by default. */
  locale?: string;
}

// ------------------------------------------------------------------ one clock for the page

const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
function tick() { for (const f of listeners) f(); }
function subscribe(f: () => void) {
  listeners.add(f);
  if (!timer) timer = setInterval(tick, 1000);
  return () => { listeners.delete(f); if (!listeners.size && timer) { clearInterval(timer); timer = undefined; } };
}

/** The time now, redrawn each second (`every='second'`) or each minute. */
export function useNow(every: 'second' | 'minute' = 'minute'): number {
  const step = every === 'second' ? 1000 : 60_000;
  const read = React.useCallback(() => Math.floor(Date.now() / step) * step, [step]);
  // One interval serves both: a minute's reader is only redrawn when its minute changes.
  return React.useSyncExternalStore(subscribe, read, read);
}

// ------------------------------------------------------------------ words

const DAY = 86_400_000;

// Made once per locale and form: an Intl formatter costs far more to make than to use, and a list draws a time on every row
// (the Docs list made 40 of them on each visit).
const relativeFormats = new Map<string, Intl.RelativeTimeFormat>();
const dateFormats = new Map<string, Intl.DateTimeFormat>();
function relativeFormat(locale?: string): Intl.RelativeTimeFormat {
  const key = locale ?? '';
  let f = relativeFormats.get(key);
  if (!f) relativeFormats.set(key, (f = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' })));
  return f;
}
function dateFormat(locale: string | undefined, format: Exclude<TimestampFormat, 'relative'>): Intl.DateTimeFormat {
  const key = `${locale ?? ''}|${format}`;
  let f = dateFormats.get(key);
  if (!f) dateFormats.set(key, (f = new Intl.DateTimeFormat(locale, FORMATS[format])));
  return f;
}

/** How long ago (or ahead) `at` is from `now`, in the largest unit that is at least one. */
export function relativeTime(at: number, now: number, locale?: string): string {
  const d = at - now;
  const a = Math.abs(d);
  if (a < 45_000) return d <= 0 ? 'just now' : 'in a moment';
  const rtf = relativeFormat(locale);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [['year', 365 * DAY], ['month', 30 * DAY], ['week', 7 * DAY], ['day', DAY], ['hour', 3_600_000], ['minute', 60_000]];
  for (const [unit, ms] of units) if (a >= ms) return rtf.format(Math.round(d / ms), unit);
  return rtf.format(Math.round(d / 60_000), 'minute');
}

const FORMATS: Record<Exclude<TimestampFormat, 'relative'>, Intl.DateTimeFormatOptions> = {
  date: { day: 'numeric', month: 'short', year: 'numeric' },
  datetime: { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' },
  time: { hour: '2-digit', minute: '2-digit' },
  seconds: { hour: '2-digit', minute: '2-digit', second: '2-digit' },
};

export function formatTime(at: number, format: Exclude<TimestampFormat, 'relative'>, locale?: string): string {
  return dateFormat(locale, format).format(at);
}

function toMs(value: TimestampProps['value']): number | null {
  if (value === null || value === undefined || value === '') return null;
  const ms = value instanceof Date ? value.getTime() : typeof value === 'number' ? value : Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

function Timestamp({ value, format = 'relative', empty = '—', tooltip = true, now, locale, className, ...props }: TimestampProps) {
  const at = toMs(value);
  const young = at !== null && Math.abs(Date.now() - at) < 60_000;
  const clock = useNow(format === 'relative' && young ? 'second' : 'minute');
  if (at === null) return <span data-slot="timestamp" className={cn('text-muted-foreground', className)}>{empty}</span>;
  const shown = format === 'relative' ? relativeTime(at, now ?? clock, locale) : formatTime(at, format, locale);
  const other = format === 'relative' ? formatTime(at, 'datetime', locale) : relativeTime(at, now ?? clock, locale);
  // one line always: wrapped ("49 min." at a line's end, "ago" on the next), its tooltip sat between the two lines, over the row
  // above
  const time = (
    <time data-slot="timestamp" dateTime={new Date(at).toISOString()} className={cn('whitespace-nowrap tabular-nums', tooltip && 'rounded-sm outline-none ui-focus', className)}
      tabIndex={tooltip ? 0 : undefined} {...props}>
      {shown}
    </time>
  );
  if (!tooltip) return time;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{time}</TooltipTrigger>
      <TooltipContent>{other}</TooltipContent>
    </Tooltip>
  );
}

export { Timestamp };
