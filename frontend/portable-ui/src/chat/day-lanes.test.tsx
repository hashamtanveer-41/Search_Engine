// Day lanes: what each workspace's agent did across the day, as bars from start to end, said in words too.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DayLanes, clock, spansOf } from './day-lanes';

afterEach(cleanup);

describe('DayLanes', () => {
  it('runs the same hours together into one span; nothing is no span', () => {
    expect(spansOf('0112223', 6)).toEqual([{ from: 7, to: 9, state: 'idle' }, { from: 9, to: 12, state: 'working' }, { from: 12, to: 13, state: 'waiting' }]);
    expect(spansOf('000', 6)).toEqual([]);
    expect(clock(14.5)).toBe('14:30');
  });
  it('draws each span from its start to its end and says it in words; nothing after now, and one still waiting says since when inside itself', () => {
    render(<DayLanes label="Today" from={6} to={22} now={18} lanes={[
      { id: 'a', label: 'Planner', spans: [{ from: 9, to: 14, state: 'working' }, { from: 17, to: 19, state: 'waiting' }], marks: [{ at: 14, kind: 'merged', label: 'Merged' }] },
      { id: 'b', label: 'AutoName', spans: [] },
      { id: 'c', label: 'Trainer', spans: [{ from: 19, to: 21, state: 'working' }] },
    ]} />);
    const [a, b, c] = Array.from(document.querySelectorAll<HTMLElement>('[data-slot=day-lane]'));
    const bars = Array.from(a.querySelectorAll<HTMLElement>('[data-state]'));
    expect(bars.map((s) => s.dataset.state)).toEqual(['working', 'waiting']);
    expect(bars[0].style.left).toContain('18.75%');
    expect(bars[0].style.left).toContain('1.5px');
    // the waiting span is cut at now (18:00, not 19:00), still going, and says since when inside itself: no pill above it
    expect(bars[1].dataset.going).toBe('true');
    expect(bars[1].title).toBe('Waiting for you since 17:00');
    expect(bars[0].dataset.going).toBeUndefined();
    expect(a.textContent).toContain('Planner: Working 9:00 to 14:00, Waiting for you since 17:00, Merged at 14:00.');
    expect(bars[1].querySelector('[data-slot=day-lane-waiting]')!.textContent).toBe('Waiting since 17:00');
    expect(b.textContent).toContain('AutoName: nothing today.');
    // what starts after now is not drawn
    expect(c.querySelectorAll('[data-state]').length).toBe(0);
    expect(document.querySelector('[data-slot=day-lanes-now]')!.textContent).toBe('18:00');
  });
  it('a lane opens what it is of when the lanes open something; none is a button otherwise', () => {
    const open = vi.fn();
    const lanes = [{ id: 'a', label: 'Planner', spans: [] }];
    const { rerender } = render(<DayLanes label="Today" lanes={lanes} onOpen={open} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open Planner' }));
    expect(open).toHaveBeenCalledWith('a');
    rerender(<DayLanes label="Today" lanes={lanes} />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('on a phone a lane’s name sits above its own full-width lane, and only every sixth hour is marked', () => {
    render(<DayLanes label="Today" lanes={[{ id: 'a', label: 'Planner', spans: [] }]} />);
    const lane = document.querySelector('[data-slot=day-lane]')!;
    expect(lane.className).toContain('phone:grid-cols-1');
    expect(lane.querySelector('[data-slot=day-lane-track]')!.className).toContain('phone:mx-3');
    const marks = Array.from(document.querySelectorAll('[data-every]'));
    expect(marks.filter((m) => m.className.includes('phone:hidden')).map((m) => m.textContent)).toEqual(['9:00', '15:00', '21:00']);
    expect(marks.filter((m) => !m.className.includes('phone:hidden')).map((m) => m.textContent)).toEqual(['6:00', '12:00', '18:00']);
  });

  it('an hour the now badge would cover is not drawn under it', () => {
    render(<DayLanes label="Today" lanes={[{ id: 'a', label: 'Planner', spans: [] }]} now={18.7} />);
    const hidden = Array.from(document.querySelectorAll('[data-every]')).filter((m) => m.className.includes('invisible')).map((m) => m.textContent);
    expect(hidden).toEqual(['18:00']);
  });

  it('every span rounded, an even gap between two that meet', () => {
    render(<DayLanes label="Today" from={6} to={12} lanes={[{ id: 'a', label: 'Planner', spans: [{ state: 'working', from: 7, to: 9 }, { state: 'waiting', from: 9, to: 10 }] }]} />);
    const [work, wait] = Array.from(document.querySelectorAll<HTMLElement>('[data-state]'));
    expect(work.className).toContain('rounded-[5px]');
    expect(wait.className).toContain('rounded-[5px]');
    // each starts 1.5px after its hour and ends 1.5px before the next span's: 3px between
    expect(work.style.left).toContain('+ 1.5px');
    expect(work.style.width).toContain('- 3px');
    expect(wait.style.left).toContain('+ 1.5px');
  });
});
