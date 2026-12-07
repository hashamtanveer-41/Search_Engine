// Calendar: things that happen on days (scheduled runs, deadlines), as a month or as an agenda (the days
// that have events, as a list), switched in its header by a choice row. Built from the base widgets
// (redesigned 30 Nov 2026, Murillo: "better calendar, use base widgets properly"): each event is a quiet
// button (a dot in its tone, the time, the title), named on hover by a tooltip when its tone means
// something; past what a day fits, "+N more" opens a popover with the whole day; a day's number is a
// button that chooses it. The month runs Monday to Sunday with the days of the months either side in
// grey, so the grid has no holes; weekends are a shade darker, today's number is filled, the chosen day
// lit. A missed event is struck through and quiet. MonthGrid is for picking a day; this is for seeing
// what falls on them. The title goes up a level: a month's title opens its year's months, a year's opens
// twelve years; a pick comes back down. A new month slides in from the side it comes from, a level change
// zooms, and the body is always the same size (six weeks, whatever the month or the view), so moving about
// never moves what is around it (30 Nov 2026). A page with views of its own (Day, Week, Month) puts its switch in the header in
// place of Month/Agenda (`switcher`), an event can carry its state's icon in place of the dot (`icon`), and `today` sets the day marked
// as today (a schedule's UTC day) (3 Dec 2026).
//
//   <Calendar label="Automation schedule" anchor="2026-11-29" events={runs} onOpenEvent={open} />
import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../lib/utils';
import { TONE_FILL, TONE_SOFT, TONE_TEXT, type Tone } from '../lib/tone';
import { Button } from '../base/button';
import { ChoiceRow, ChoiceRowItem } from '../base/choice-row';
import { Popover, PopoverContent, PopoverTrigger } from '../base/popover';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../base/tooltip';
import { addMonths, dayNumber, isoDay, todayIso } from './month-grid';

export interface CalendarEvent<T = unknown> {
  key: string;
  /** `YYYY-MM-DD`. */
  date: string;
  /** "09:30": shown, and sorts the day. */
  time?: string;
  title: string;
  tone?: Tone;
  /** Did not happen: struck through and quiet. */
  dashed?: boolean;
  /** What the tone means, in words: the event's tooltip. */
  description?: string;
  /** Drawn in place of the dot, in the event's tone (a run's StateIcon). */
  icon?: React.ReactNode;
  data?: T;
}

type Scale = 'month' | 'agenda';

export interface CalendarProps<T = unknown> extends Omit<React.ComponentProps<'div'>, 'onSelect'> {
  /** The scale it opens on; the header switches it (`onScaleChange` to hear of it, or hold it). */
  scale?: Scale;
  onScaleChange?(scale: Scale): void;
  /** A day in the month shown. */
  anchor: string;
  onAnchorChange?(anchor: string): void;
  events: readonly CalendarEvent<T>[];
  selected?: string;
  onSelectDay?(day: string): void;
  onOpenEvent?(event: CalendarEvent<T>): void;
  /** Events a day shows before "+N more". */
  maxPerCell?: number;
  label: string;
  locale?: string;
  /** The day marked as today (YYYY-MM-DD); the person's own by default. */
  today?: string;
  /** Stands in the header in place of the Month/Agenda switch: a page's own views (Day, Week, Month). */
  switcher?: React.ReactNode;
}

const DAY = 86_400_000;

/** One event: a quiet button, its tone a dot. */
function Event<T>({ e, onOpen, wide = false }: { e: CalendarEvent<T>; onOpen?(e: CalendarEvent<T>): void; wide?: boolean }) {
  const name = `${e.time ? `${e.time} ` : ''}${e.title}${e.description ? `, ${e.description}` : ''}`;
  const button = (
    <Button type="button" variant="ghost" size="xs" data-calendar-event aria-label={name} onClick={(ev) => { ev.stopPropagation(); onOpen?.(e); }}
      className={cn('w-full min-w-0 justify-start gap-1.5 px-1 font-normal', wide && 'h-8 px-2 text-sm', e.dashed && 'text-muted-foreground line-through decoration-mark')}>
      {e.icon ? <span aria-hidden className={cn('flex shrink-0 [&_svg]:size-3.5', TONE_TEXT[e.tone ?? 'neutral'], e.dashed && 'opacity-60')}>{e.icon}</span>
        : <span aria-hidden className={cn('size-1.5 shrink-0 rounded-full', TONE_FILL[e.tone ?? 'neutral'], e.dashed && 'opacity-50')} />}
      {e.time && <span className={cn('shrink-0 tabular-nums text-muted-foreground', wide && 'w-11')}>{e.time}</span>}
      <span className="truncate">{e.title}</span>
    </Button>
  );
  if (!e.description) return button;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent>{e.description}</TooltipContent>
    </Tooltip>
  );
}

type Level = 'days' | 'months' | 'years';
/** The body's height, whatever is shown: wide, six weeks of the month grid (a weekday row and six of 6.5rem); on a phone, six weeks of
 *  3.75rem (room for a day's number, its first event and "+N" without cutting it, 3 Dec 2026) and the chosen day's events under
 *  them. Fixed either way, so moving about never changes the calendar's size. */
const BODY_H = 'h-[calc(1.875rem+6*3.75rem+9rem)] @2xl/cal:h-[calc(1.875rem+6*6.5rem)]';

/** An event on a phone's day cell: a short label in its tone with the start of its title (30 Nov 2026: "show the events
 *  color or maybe some of the title"). */
function EventChip<T>({ e }: { e: CalendarEvent<T> }) {
  return (
    <span aria-hidden data-slot="calendar-chip" className={cn('block overflow-hidden rounded-sm border-s-2 px-0.5 text-[10px] leading-4 whitespace-nowrap', TONE_SOFT[e.tone ?? 'neutral'],
      e.dashed && 'line-through opacity-60')}>
      {e.title}
    </span>
  );
}

function Calendar<T = unknown>({ scale: initial = 'month', onScaleChange, anchor, onAnchorChange, events, selected, onSelectDay, onOpenEvent, maxPerCell = 3, label, locale, today: givenToday, switcher, className, ...props }: CalendarProps<T>) {
  const [own, setOwn] = React.useState(anchor);
  const [picked, setPicked] = React.useState<string | null>(null);
  const [scale, setScale] = React.useState<Scale>(initial);
  const [level, setLevel] = React.useState<Level>('days');
  // Which way the last move went, for the slide: forward from the right, back from the left; a level change zooms.
  const [motion, setMotion] = React.useState<{ key: number; how: 'next' | 'prev' | 'up' | 'down' }>({ key: 0, how: 'next' });
  const at = onAnchorChange ? anchor : own;
  const move = (to: string, how?: 'next' | 'prev') => {
    const dir = how ?? (to < at ? 'prev' : 'next');
    if (to.slice(0, 7) !== at.slice(0, 7)) setMotion((m) => ({ key: m.key + 1, how: dir }));
    if (onAnchorChange) onAnchorChange(to); else setOwn(to);
  };
  const goLevel = (l: Level, how: 'up' | 'down') => { setLevel(l); setMotion((m) => ({ key: m.key + 1, how })); };
  const today = givenToday ?? todayIso();
  const chosen = selected ?? picked;
  const choose = (d: string) => { setPicked(d); onSelectDay?.(d); };
  const atToday = level === 'days' && at.slice(0, 7) === today.slice(0, 7) && (chosen ?? today) === today;
  const byDay = new Map<string, CalendarEvent<T>[]>();
  for (const e of [...events].sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''))) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);
  const [y, m] = at.split('-').map(Number);
  const first = Date.UTC(y, m - 1, 1) / DAY;
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...o });
  const monthTitle = fmt({ month: 'long', year: 'numeric' }).format(new Date(first * DAY));
  const decade = Math.floor(y / 12) * 12;
  const title = level === 'days' ? monthTitle : level === 'months' ? String(y) : `${decade}–${decade + 11}`;
  const weekday = (d: string, width: 'short' | 'long' = 'short') => fmt({ weekday: width }).format(new Date(dayNumber(d)! * DAY));
  const longDay = (d: string) => fmt({ weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(dayNumber(d)! * DAY));
  const month = Array.from({ length: days }, (_, i) => isoDay(first + i));
  const step = (dir: 1 | -1) => {
    if (level === 'days') move(addMonths(at, dir), dir > 0 ? 'next' : 'prev');
    else move(addMonths(at, dir * (level === 'months' ? 12 : 144)), dir > 0 ? 'next' : 'prev');
  };
  const unit = level === 'days' ? 'month' : level === 'months' ? 'year' : 'twelve years';

  const head = (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-3 py-2">
      {/* The title goes up a level: the year's months, then twelve years. */}
      <Button variant="ghost" size="sm" className="-ms-2 min-w-0 justify-start px-2 text-sm font-semibold" disabled={level === 'years'}
        aria-label={level === 'years' ? title : `${title}: choose a ${level === 'days' ? 'month' : 'year'}`}
        onClick={() => goLevel(level === 'days' ? 'months' : 'years', 'up')}>
        <h3 className="truncate">{title}</h3>
      </Button>
      <span className="flex-1" />
      {/* Kept, out of sight, while months or years are shown: the header stays the same height (on a phone it has a line of its own). */}
      {switcher ? (
        <div aria-hidden={level !== 'days' || undefined} inert={level !== 'days' || undefined}
          className={cn('order-last basis-full @2xl/cal:order-none @2xl/cal:basis-auto', level !== 'days' && 'invisible')}>{switcher}</div>
      ) : (
        <ChoiceRow size="sm" aria-label="Show as" aria-hidden={level !== 'days' || undefined} inert={level !== 'days' || undefined}
          className={cn('order-last basis-full @2xl/cal:order-none @2xl/cal:basis-auto', level !== 'days' && 'invisible')} value={scale} onValueChange={(v) => { setScale(v as Scale); onScaleChange?.(v as Scale); }}>
          <ChoiceRowItem value="month">Month</ChoiceRowItem>
          <ChoiceRowItem value="agenda">Agenda</ChoiceRowItem>
        </ChoiceRow>
      )}
      <div className="flex items-center gap-1">
        {/* Today goes to today's month and chooses today; it is off while that is already what is shown (3 Dec 2026) */}
        <Button variant="outline" size="sm" disabled={atToday} onClick={() => { if (level !== 'days') goLevel('days', 'down'); move(today); choose(today); }}>Today</Button>
        <Button variant="ghost" size="icon-sm" aria-label={`Previous ${unit}`} onClick={() => step(-1)}><ChevronLeft /></Button>
        <Button variant="ghost" size="icon-sm" aria-label={`Next ${unit}`} onClick={() => step(1)}><ChevronRight /></Button>
      </div>
    </div>
  );

  // The body is one size whatever it shows; what is in it slides or zooms in as it changes.
  const enter = { next: 'slide-in-from-right-6', prev: 'slide-in-from-left-6', up: 'zoom-in-[1.04]', down: 'zoom-in-95' }[motion.how];
  const shell = (scaleName: Scale | Level, body: React.ReactNode) => (
    <TooltipProvider>
      <div data-slot="calendar" data-scale={scaleName} data-level={level} role="region" aria-label={`${label}, ${title}`} className={cn('@container/cal overflow-hidden rounded-lg border bg-card', className)} {...props}>
        {head}
        <div data-slot="calendar-body" className={cn('relative overflow-hidden', BODY_H)}>
          <div key={motion.key} className={cn('h-full animate-in fade-in-0 duration-150 ease-out motion-reduce:animate-none', enter)}>{body}</div>
        </div>
      </div>
    </TooltipProvider>
  );

  if (level === 'months') {
    const names = Array.from({ length: 12 }, (_, i) => fmt({ month: 'short' }).format(new Date(Date.UTC(y, i, 1))));
    return shell('months', (
      <div role="grid" aria-label={`Months of ${y}`} className="grid h-full grid-cols-3 grid-rows-4 gap-1.5 p-2 @2xl/cal:gap-2 @2xl/cal:p-3">
        {names.map((n, i) => {
          const iso = `${y}-${String(i + 1).padStart(2, '0')}-01`;
          const inIt = events.filter((e) => e.date.startsWith(iso.slice(0, 7))).sort((a, b) => (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? '')));
          const here = i + 1 === m;
          const now = today.slice(0, 7) === iso.slice(0, 7);
          return (
            // A tile per month: its name, its events' colours, and on a wide calendar the first two by title.
            <button type="button" key={n} aria-current={now ? 'date' : undefined}
              aria-label={`${fmt({ month: 'long' }).format(new Date(Date.UTC(y, i, 1)))}${inIt.length ? `, ${inIt.length} event${inIt.length === 1 ? '' : 's'}` : ''}`}
              className={cn('flex h-full min-w-0 flex-col items-stretch justify-start gap-1.5 overflow-hidden rounded-md border p-2 text-start outline-none ui-focus hover:bg-accent', here ? 'border-info-line bg-info-soft' : 'border-border')}
              onClick={() => { move(iso); goLevel('days', 'down'); }}>
              <span className="flex items-baseline justify-between gap-1">
                <span className={cn('text-sm font-medium', now && 'text-info')}>{n}</span>
                {inIt.length > 0 && <span className="text-[11px] text-muted-foreground tabular-nums">{inIt.length}</span>}
              </span>
              {inIt.length > 0 && (
                <span aria-hidden className="flex flex-wrap gap-1">
                  {inIt.slice(0, 8).map((e) => <span key={e.key} className={cn('size-1.5 rounded-full', TONE_FILL[e.tone ?? 'neutral'], e.dashed && 'opacity-40')} />)}
                </span>
              )}
              <span className="hidden min-w-0 gap-0.5 @2xl/cal:grid">
                {inIt.slice(0, 2).map((e) => <EventChip key={e.key} e={e} />)}
                {inIt.length > 2 && <span className="text-[11px] text-muted-foreground">+{inIt.length - 2} more</span>}
              </span>
            </button>
          );
        })}
      </div>
    ));
  }
  if (level === 'years') {
    return shell('years', (
      <div role="grid" aria-label={title} className="grid h-full grid-cols-3 grid-rows-4 gap-2 p-3">
        {Array.from({ length: 12 }, (_, i) => decade + i).map((yr) => (
          <Button key={yr} variant={yr === y ? 'secondary' : 'ghost'} className="h-full text-sm font-medium tabular-nums" aria-current={String(yr) === today.slice(0, 4) ? 'date' : undefined}
            onClick={() => { move(`${yr}-${String(m).padStart(2, '0')}-01`); goLevel('months', 'down'); }}>
            {yr}
          </Button>
        ))}
      </div>
    ));
  }

  if (scale === 'agenda') {
    const busy = month.filter((d) => byDay.has(d));
    return shell('agenda', busy.length === 0 ? <p className="grid h-full place-items-center px-3 text-sm text-muted-foreground">Nothing scheduled this month.</p> : (
      <ul className="h-full divide-y overflow-y-auto">
        {busy.map((d) => (
          <li key={d} className={cn('grid grid-cols-[3.5rem_minmax(0,1fr)] gap-3 px-3 py-2.5', d === selected && 'bg-accent')}>
            <Button variant="ghost" onClick={() => onSelectDay?.(d)} aria-current={d === today ? 'date' : undefined} aria-pressed={d === selected} aria-label={longDay(d)}
              className="grid h-auto justify-items-start gap-0 self-start px-1.5 py-1">
              <span className={cn('text-xl leading-6 font-semibold tabular-nums', d === today && 'text-info')}>{Number(d.slice(8))}</span>
              <span className="text-xs font-normal text-muted-foreground">{weekday(d)}</span>
            </Button>
            <div className="grid content-start gap-0.5">{byDay.get(d)!.map((e) => <Event key={e.key} e={e} onOpen={onOpenEvent} wide />)}</div>
          </li>
        ))}
      </ul>
    ));
  }

  // Monday first, always six weeks (the days either side in grey), so every month is the same height.
  const lead = (new Date(first * DAY).getUTCDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, i) => isoDay(first - lead + i));
  const names = Array.from({ length: 7 }, (_, i) => fmt({ weekday: 'short' }).format(new Date((4 + i) * DAY)));
  // The chosen day's events, under the month on a phone, where a day's cell has room only for the starts of their titles.
  const dayShown = chosen && chosen.slice(0, 7) === at.slice(0, 7) ? chosen : today.slice(0, 7) === at.slice(0, 7) ? today : month[0];
  const dayList = byDay.get(dayShown) ?? [];
  return shell('month', (
    <div className="flex h-full flex-col">
    <div role="grid" aria-label={monthTitle} className="grid min-h-0 flex-1 grid-cols-7 grid-rows-[1.875rem_repeat(6,minmax(0,1fr))]">
      {names.map((n, i) => <div key={n} role="columnheader" className={cn('border-b px-1 py-1.5 text-center text-[11px] font-medium text-muted-foreground @2xl/cal:px-2 @2xl/cal:text-start', i >= 5 && 'bg-muted')}>{n}</div>)}
      {cells.map((d, i) => {
        const inMonth = d.slice(0, 7) === at.slice(0, 7);
        const weekend = i % 7 >= 5;
        const list = inMonth ? byDay.get(d) ?? [] : [];
        const fits = list.length > maxPerCell ? maxPerCell - 1 : maxPerCell;
        const isChosen = d === chosen || (!chosen && d === dayShown);
        return (
          <div key={d} role="gridcell" aria-selected={isChosen || undefined}
            className={cn('relative grid min-h-0 min-w-0 content-start justify-items-center gap-px overflow-hidden border-b border-s p-0.5 [&:nth-child(7n+1)]:border-s-0 [&:nth-last-child(-n+7)]:border-b-0 @2xl/cal:justify-items-stretch @2xl/cal:p-1',
              weekend && 'bg-muted', isChosen && 'bg-accent')}>
            {inMonth ? (
              <Button variant="ghost" size="icon-xs" onClick={() => choose(d)} aria-current={d === today ? 'date' : undefined} aria-pressed={isChosen} aria-label={longDay(d)}
                className={cn('mb-0.5 rounded-full text-[11px] font-normal tabular-nums after:absolute after:inset-0 @2xl/cal:after:hidden', d === today ? 'bg-info font-semibold text-on-tone hover:bg-info hover:text-on-tone' : 'text-muted-foreground')}>
                {Number(d.slice(8))}
              </Button>
            ) : <span aria-hidden className="mb-0.5 grid size-6 place-items-center text-[11px] text-muted-foreground tabular-nums">{Number(d.slice(8))}</span>}
            {/* A phone: the events' colours and the starts of their titles; the day's button covers the cell. */}
            <span className="grid w-full min-w-0 gap-px @2xl/cal:hidden">
              {list.slice(0, 1).map((e) => <EventChip key={e.key} e={e} />)}
              {list.length > 1 && <span aria-hidden className="text-center text-[10px] leading-3 text-muted-foreground">+{list.length - 1}</span>}
            </span>
            <span className="hidden min-w-0 gap-px @2xl/cal:grid">
              {list.slice(0, fits).map((e) => <Event key={e.key} e={e} onOpen={onOpenEvent} />)}
              {list.length > fits && (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="ghost" size="xs" className="justify-start px-1 font-normal text-muted-foreground">+{list.length - fits} more</Button>
                  </PopoverTrigger>
                  <PopoverContent align="start" className="grid w-64 gap-1 p-2">
                    <p className="px-1 pb-1 text-xs font-medium text-muted-foreground">{longDay(d)}</p>
                    {list.map((e) => <Event key={e.key} e={e} onOpen={onOpenEvent} wide />)}
                  </PopoverContent>
                </Popover>
              )}
            </span>
          </div>
        );
      })}
    </div>
    <section data-slot="calendar-day" aria-label={longDay(dayShown)} className="h-36 shrink-0 overflow-y-auto border-t px-2 py-2 @2xl/cal:hidden">
      <p className="px-1 pb-1 text-xs font-medium text-muted-foreground">{longDay(dayShown)}</p>
      {dayList.length ? dayList.map((e) => <Event key={e.key} e={e} onOpen={onOpenEvent} wide />) : <p className="px-1 py-2 text-sm text-muted-foreground">Nothing on this day.</p>}
    </section>
    </div>
  ));
}

export { Calendar };
