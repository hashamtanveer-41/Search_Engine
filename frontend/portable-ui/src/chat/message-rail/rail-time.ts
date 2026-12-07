// The time in the rail's pane: which rows get a separator above them, what it says, and where each row of the pane sits with the separators among them.
// The resting rail has no time in it (it is ticks), so nothing here touches the ticks: the pane is the only place a separator shows.
import { dayLabel, type RailRowBox } from './rail-math';

/** A gap this long between two messages of one day gets a separator with the time: milliseconds. */
export const RAIL_GAP_MS = 60 * 60_000;

export interface RailTimeMark {
  /** `day`: the message is on another day than the one before it (or it is the first row). `gap`: the same day, but it came a long while after. */
  kind: 'day' | 'gap';
  /** "Today", "Yesterday", "Fri, Nov 27" (with the year when it is not this one) for a day; the time, "3:30 PM", for a gap. */
  label: string;
}

let clockFormat: Intl.DateTimeFormat | null = null;
const clockOf = (at: Date): string => {
  clockFormat ??= new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
  return clockFormat.format(at);
};
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const dayNameOf = (iso: string, now: number): string => {
  const label = dayLabel(iso, now);
  const at = new Date(iso);
  if (label === 'Today' || label === 'Yesterday' || at.getFullYear() === new Date(now).getFullYear()) return label;
  return at.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
};

/**
 * The separator above each message of the pane, oldest first (null for none), in the viewer's own time zone. A message on another day than the one before
 * it gets the day; the first message gets its day too, so the pane says which day it starts on. Within a day, a message at least `RAIL_GAP_MS` after the one
 * before it gets the time it was written. A message with no readable time gets none, and the next one is compared with the last one that had a time.
 */
export function railTimeMarks(messages: readonly { createdAt?: string }[], now: number): (RailTimeMark | null)[] {
  let before: Date | null = null;
  return messages.map(({ createdAt }) => {
    if (!createdAt) return null;
    const at = new Date(createdAt);
    if (Number.isNaN(at.getTime())) return null;
    const mark: RailTimeMark | null = before === null || !sameDay(before, at)
      ? { kind: 'day', label: dayNameOf(createdAt, now) }
      : at.getTime() - before.getTime() >= RAIL_GAP_MS ? { kind: 'gap', label: clockOf(at) } : null;
    before = at;
    return mark;
  });
}

/** A row of the pane: a message, a separator above a message, or one of the two edge rows past the messages in the rail's window. */
export interface RailPaneRow extends RailRowBox {
  kind: 'earlier' | 'later' | 'sep' | 'msg';
  /** The message it is, by index; for a separator, the message it leads to; for an edge row, -1 (earlier) or the count (later). */
  index: number;
  /** Where it stands among the rail's ticks, in ticks from the first message: a message is its own tick, a separator sits half a tick above the message it
   * leads to, and the edge rows stand a tick past either end. The zoom starts each row from the tick it stands for. */
  tick: number;
  mark?: RailTimeMark;
}

/**
 * The pane's rows from its top: an earlier edge row first when there are messages before the window, then each message, with a separator above it where
 * `marks` says, then a later edge row when there are messages after it. `tops` are the rows' tops, and `slotOf` the row of each message.
 */
export function railPaneRows({ count, marks, earlier, later, rowHeight, separatorHeight }: {
  count: number;
  marks: readonly (RailTimeMark | null)[];
  earlier: boolean;
  later: boolean;
  rowHeight: number;
  separatorHeight: number;
}): { rows: RailPaneRow[]; tops: number[]; slotOf: number[]; height: number } {
  const rows: RailPaneRow[] = [];
  const slotOf: number[] = [];
  let top = 0;
  const push = (row: Omit<RailPaneRow, 'top' | 'height'>, height: number) => {
    rows.push({ ...row, top, height });
    top += height;
  };
  if (earlier) push({ kind: 'earlier', index: -1, tick: -1 }, rowHeight);
  for (let i = 0; i < count; i++) {
    const mark = marks[i];
    if (mark) push({ kind: 'sep', index: i, tick: i - 0.5, mark }, separatorHeight);
    slotOf.push(rows.length);
    push({ kind: 'msg', index: i, tick: i }, rowHeight);
  }
  if (later) push({ kind: 'later', index: count, tick: count }, rowHeight);
  return { rows, tops: rows.map((r) => r.top), slotOf, height: top };
}
