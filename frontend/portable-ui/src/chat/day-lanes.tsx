// Day lanes: a lane per workspace across a day, what its agent did hour by hour (working, waiting for you, idle) and what happened on the
// way (a merge), with a line at now. Drawn first as a take on the All workspaces page (1 Dec 2026: "i like this as a widget, add it
// at some place"); All workspaces shows it as its Today view.
//
//   <DayLanes label="Today" from={6} to={23} now={18.7} lanes={[{ id: 'a', label: 'Planner', spans: [{ from: 9, to: 14, state: 'working' }] }]}
//     onOpen={(id) => …} />
//
// Spans are whole bars from their start to their end, in hours (14.5 is half past two), each rounded with a small even gap to the next,
// so a short one (a waiting stretch between two working ones) stands apart (2 Dec 2026: "the green bars should be rounded, and
// blue one gap should be proper").
// It is a history: with a now, nothing is drawn after it, and a span still going at now ends square on its line, one still waiting for you saying since when inside itself (1 Dec 2026: no
// pill above it). A lane says the same in words to a screen reader, and its name is a button when the lanes open something.
import * as React from 'react';

/** The gap between two spans that meet, in px: half taken from each. */
const GAP = 3;
import { GitMerge } from 'lucide-react';
import { ACTIVITY } from '../lib/states';
import { TONE_FILL } from '../lib/tone';
import { cn } from '../lib/utils';

export type DayLaneState = 'working' | 'waiting' | 'idle';

export interface DayLane {
  id: string;
  label: string;
  /** Before the name: its mark. */
  lead?: React.ReactNode;
  /** After the name: a count of what is unread. */
  badge?: React.ReactNode;
  spans: readonly { from: number; to: number; state: DayLaneState }[];
  /** What happened at a moment: a merge. */
  marks?: readonly { at: number; kind: 'merged'; label: string }[];
}

export interface DayLanesProps extends Omit<React.ComponentProps<'section'>, 'children'> {
  /** What the lanes are of ("Today"), for a screen reader. */
  label: string;
  lanes: readonly DayLane[];
  /** The hours shown, from and to (6 and 23 by default). */
  from?: number;
  to?: number;
  /** Now, in hours; drawn as a line across every lane when it is in the range. */
  now?: number | null;
  /** A press on a lane's name. */
  onOpen?(id: string): void;
}

// The words and tones are the activity states' (lib/states); an idle hour is the empty track.
const FILL: Record<DayLaneState, string> = { working: TONE_FILL[ACTIVITY.working.tone], waiting: TONE_FILL[ACTIVITY.waiting.tone], idle: 'bg-track' };
const WORD: Record<DayLaneState, string> = { working: ACTIVITY.working.word, waiting: ACTIVITY.waiting.word, idle: ACTIVITY.idle.word };
/** "14:30" for 14.5. */
export const clock = (h: number) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

/** Hour codes (one character an hour from `from`: 0 nothing, 1 idle, 2 working, 3 waiting) as spans, the same hours run together. */
export function spansOf(day: string, from: number): DayLane['spans'] {
  const out: { from: number; to: number; state: DayLaneState }[] = [];
  const state = (c: string): DayLaneState | null => (c === '1' ? 'idle' : c === '2' ? 'working' : c === '3' ? 'waiting' : null);
  for (let i = 0; i < day.length; i++) {
    const s = state(day[i]);
    if (!s) continue;
    const last = out.at(-1);
    if (last && last.state === s && last.to === from + i) last.to = from + i + 1;
    else out.push({ from: from + i, to: from + i + 1, state: s });
  }
  return out;
}

function DayLanes({ label, lanes, from = 6, to = 23, now = null, onOpen, className, ...props }: DayLanesProps) {
  const span = to - from;
  const x = (h: number) => `${((Math.min(Math.max(h, from), to) - from) / span) * 100}%`;
  const hours = Array.from({ length: span + 1 }, (_, i) => from + i);
  const nowIn = now !== null && now >= from && now <= to;
  return (
    <section data-slot="day-lanes" aria-label={label} className={cn('grid gap-3', className)} {...props}>
      <div className="overflow-hidden rounded-xl border bg-card">
        {/* On a phone a lane's name sits above it and the lane takes the whole width; the hours are marked every six, so they stay
            apart (2 Dec 2026: "optimize the mobile view"). The first hour starts at the edge rather than half past it, and an hour
            the now badge would cover is left out. */}
        <div className="grid grid-cols-[minmax(10rem,15rem)_minmax(0,1fr)] border-b text-xs text-muted-foreground phone:grid-cols-1">
          <span className="px-4 py-2 phone:hidden">Workspace</span>
          <div aria-hidden className="relative phone:mx-3 phone:h-8">
            {hours.filter((h) => h % 3 === 0).map((h) => <span key={h} data-every={h % 6 === 0 ? 6 : 3} className={cn('absolute top-2 tabular-nums', h === from ? '' : h === to ? '-translate-x-full' : '-translate-x-1/2', h % 6 !== 0 && 'phone:hidden', nowIn && Math.abs(h - now!) < 1.5 && 'invisible')} style={{ left: x(h) }}>{h}:00</span>)}
            {nowIn && <span data-slot="day-lanes-now" className="absolute top-1.5 z-10 -translate-x-1/2 rounded bg-bad px-1 text-[10px] font-semibold text-on-tone tabular-nums" style={{ left: x(now!) }}>{clock(now!)}</span>}
          </div>
        </div>
        <ul className="grid">
          {lanes.map((lane) => {
            // Nothing after now; what runs past it is cut at it, and still going.
            const spans = lane.spans.filter((s) => !nowIn || s.from < now!).map((s) => (nowIn && s.to >= now! ? { ...s, to: now!, going: true } : { ...s, going: false }));
            const words = spans.map((s) => (s.going ? `${WORD[s.state]} since ${clock(s.from)}` : `${WORD[s.state]} ${clock(s.from)} to ${clock(s.to)}`)).concat((lane.marks ?? []).map((m) => `${m.label} at ${clock(m.at)}`));
            const name = <><span className="shrink-0">{lane.lead}</span><span className="truncate font-medium">{lane.label}</span>{lane.badge && <span className="ms-auto shrink-0">{lane.badge}</span>}</>;
            return (
              <li key={lane.id} data-slot="day-lane" data-lane={lane.id} className="grid h-12 grid-cols-[minmax(10rem,15rem)_minmax(0,1fr)] border-b last:border-b-0 phone:h-auto phone:grid-cols-1 phone:pb-2">
                {onOpen ? (
                  <button type="button" onClick={() => onOpen(lane.id)} aria-label={`Open ${lane.label}`} className="flex min-w-0 items-center gap-2 border-e px-4 text-start text-sm outline-none hover:bg-accent focus-visible:bg-accent phone:min-h-10 phone:border-e-0 phone:px-3">{name}</button>
                ) : <span className="flex min-w-0 items-center gap-2 border-e px-4 text-sm phone:min-h-10 phone:border-e-0 phone:px-3">{name}</span>}
                <div data-slot="day-lane-track" className="relative phone:mx-3 phone:h-6">
                  <span className="sr-only">{lane.label}: {words.length ? words.join(', ') : 'nothing today'}.</span>
                  {hours.slice(1, -1).map((h) => <span key={h} aria-hidden className={cn('absolute inset-y-0 w-px', h % 3 === 0 ? 'bg-border' : 'bg-border')} style={{ left: x(h) }} />)}
                  {spans.map((s, i) => (
                    <span key={i} aria-hidden data-state={s.state} data-going={s.going || undefined} title={s.going ? `${WORD[s.state]} since ${clock(s.from)}` : `${WORD[s.state]}, ${clock(s.from)} to ${clock(s.to)}`}
                      className={cn('absolute top-1/2 flex h-5 -translate-y-1/2 items-center overflow-hidden', s.going ? 'rounded-s-[5px]' : 'rounded-[5px]', FILL[s.state])}
                      style={{ left: `calc(${x(s.from)} + ${GAP / 2}px)`, width: `calc(${x(s.to)} - ${x(s.from)} - ${s.going ? GAP / 2 : GAP}px)` }}>
                      {s.going && s.state === 'waiting' && <span data-slot="day-lane-waiting" className="truncate px-2 text-[11px] font-medium text-on-tone">Waiting since {clock(s.from)}</span>}
                    </span>
                  ))}
                  {(lane.marks ?? []).map((m, i) => (
                    <span key={i} aria-hidden title={`${m.label}, ${clock(m.at)}`} className="absolute top-1/2 grid size-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-thm text-on-tone ring-2 ring-card dark:ring-popover" style={{ left: x(m.at) }}><GitMerge className="size-3" /></span>
                  ))}
                  {nowIn && <span aria-hidden className="absolute inset-y-0 w-px bg-bad" style={{ left: x(now!) }} />}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <p aria-hidden className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        {(['working', 'waiting', 'idle'] as DayLaneState[]).map((s) => <span key={s} className="flex items-center gap-1.5"><span className={cn('h-2 w-4 rounded-sm', FILL[s])} />{WORD[s]}</span>)}
        <span className="flex items-center gap-1.5"><GitMerge className="size-3 text-thm" />Merged</span>
      </p>
    </section>
  );
}

export { DayLanes };
