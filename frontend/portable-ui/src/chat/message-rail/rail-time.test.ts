import { describe, expect, it } from 'vitest';
import { RAIL_GAP_MS, railPaneRows, railTimeMarks } from './rail-time';

// Fixed local times, so the day and the gap rules read the same in any time zone; `now` is passed in, so nothing depends on the clock.
const NOW = new Date(2026, 10, 29, 12, 0).getTime();
const local = (day: number, h: number, m = 0) => new Date(2026, 10, day, h, m).toISOString();
const clock = (iso: string) => new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
const dayName = (day: number) => new Date(2026, 10, day).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const msgs = (...times: (string | undefined)[]) => times.map((createdAt) => ({ createdAt }));

describe('railTimeMarks', () => {
  it('gives the first row its day, and a row on the same day a few minutes on no separator', () => {
    const marks = railTimeMarks(msgs(local(29, 9), local(29, 9, 20)), NOW);
    expect(marks).toEqual([{ kind: 'day', label: 'Today' }, null]);
  });

  it('gives a row on another day its day: Today, Yesterday, else the date', () => {
    const marks = railTimeMarks(msgs(local(26, 23, 50), local(27, 0, 10), local(28, 9), local(29, 8)), NOW);
    expect(marks).toEqual([
      { kind: 'day', label: dayName(26) },
      { kind: 'day', label: dayName(27) },
      { kind: 'day', label: 'Yesterday' },
      { kind: 'day', label: 'Today' },
    ]);
  });

  it('starts a day at midnight even a minute after the last row of the day before', () => {
    const marks = railTimeMarks(msgs(local(28, 23, 59), local(29, 0, 0)), NOW);
    expect(marks[1]).toEqual({ kind: 'day', label: 'Today' });
  });

  it('gives a row an hour or more after the one before it, within one day, the time it was written', () => {
    expect(RAIL_GAP_MS).toBe(60 * 60_000);
    const marks = railTimeMarks(msgs(local(29, 9), local(29, 10), local(29, 10, 30), local(29, 15, 30)), NOW);
    expect(marks[0]).toEqual({ kind: 'day', label: 'Today' });
    expect(marks[1]).toEqual({ kind: 'gap', label: clock(local(29, 10)) });
    expect(marks[2]).toBeNull();
    expect(marks[3]).toEqual({ kind: 'gap', label: clock(local(29, 15, 30)) });
  });

  it('does not mark a gap a minute short of an hour', () => {
    expect(railTimeMarks(msgs(local(29, 9), local(29, 9, 59)), NOW)[1]).toBeNull();
  });

  it('gives a new day its day rather than a gap, even when the gap is long too', () => {
    expect(railTimeMarks(msgs(local(28, 20), local(29, 9)), NOW)[1]).toEqual({ kind: 'day', label: 'Today' });
  });

  it('names a day from another year with its year', () => {
    const last = new Date(2025, 11, 30, 10).toISOString();
    const [mark] = railTimeMarks(msgs(last), NOW);
    expect(mark?.kind).toBe('day');
    expect(mark?.label).toContain('2025');
  });

  it('passes over a row with no readable time, and compares the next row with the last one that had one', () => {
    const marks = railTimeMarks(msgs(local(29, 9), undefined, 'not a time', local(29, 11)), NOW);
    expect(marks).toEqual([{ kind: 'day', label: 'Today' }, null, null, { kind: 'gap', label: clock(local(29, 11)) }]);
  });

  it('is empty for no rows', () => {
    expect(railTimeMarks([], NOW)).toEqual([]);
  });
});

describe('railPaneRows', () => {
  it('stacks the rows with each separator shorter than a row, and counts the ticks past the separators', () => {
    const day = { kind: 'day' as const, label: 'Today' };
    const gap = { kind: 'gap' as const, label: '3:00 PM' };
    const { rows, tops, slotOf, height } = railPaneRows({ count: 3, marks: [day, null, gap], earlier: false, later: false, rowHeight: 28, separatorHeight: 20 });
    expect(rows.map((r) => r.kind)).toEqual(['sep', 'msg', 'msg', 'sep', 'msg']);
    expect(tops).toEqual([0, 20, 48, 76, 96]);
    expect(height).toBe(124);
    expect(slotOf).toEqual([1, 2, 4]);
    expect(rows.map((r) => r.tick)).toEqual([-0.5, 0, 1, 1.5, 2]);
    expect(rows[0].mark).toEqual(day);
  });

  it('puts an earlier edge row first and a later one last, with their ticks a tick past the messages', () => {
    const { rows, slotOf } = railPaneRows({ count: 1, marks: [{ kind: 'day', label: 'Today' }], earlier: true, later: true, rowHeight: 28, separatorHeight: 20 });
    expect(rows.map((r) => r.kind)).toEqual(['earlier', 'sep', 'msg', 'later']);
    expect(slotOf).toEqual([2]);
    expect(rows[0].tick).toBe(-1);
    expect(rows[3].tick).toBe(1);
  });

  it('is the plain stack of rows when no row has a separator', () => {
    const { rows, height } = railPaneRows({ count: 4, marks: [null, null, null, null], earlier: false, later: false, rowHeight: 28, separatorHeight: 20 });
    expect(rows.every((r) => r.kind === 'msg' && r.height === 28)).toBe(true);
    expect(height).toBe(112);
  });
});
