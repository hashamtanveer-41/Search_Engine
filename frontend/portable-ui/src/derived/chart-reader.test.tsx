// ChartReader: read a line chart at a point by pointer or keys, snapped to the data, with each line's value and a word for a projection.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ChartReader, lineAt } from './chart-reader';

afterEach(cleanup);
const USED = [{ x: 0, pct: 0 }, { x: 50, pct: 40 }];
const AHEAD = [{ x: 50, pct: 40 }, { x: 100, pct: 90 }];

const draw = () => render(
  <ChartReader label="Weekly use" stops={[0, 50, 100]} at={(x) => `at ${x}`}
    series={[
      { key: 'used', label: 'Used', dot: 'bg-foreground', y: (x) => (x <= 50 ? lineAt(USED, x) : null), value: (y) => `${Math.round(y)}%` },
      { key: 'ahead', label: 'At this pace', dot: 'bg-warn', note: 'projected', y: (x) => (x > 50 ? lineAt(AHEAD, x) : null), value: (y) => `${Math.round(y)}%` },
    ]}>
    <svg />
  </ChartReader>,
);

describe('lineAt', () => {
  it('reads a line between its points, and nothing outside it', () => {
    expect(lineAt(USED, 25)).toBe(20);
    expect(lineAt(USED, 60)).toBeNull();
  });
});

describe('ChartReader', () => {
  it('the arrow keys step through the data times, Home and End go to the ends, Escape puts it away; each read is said', () => {
    draw();
    const chart = screen.getByRole('group', { name: 'Weekly use: use the arrow keys to read it' });
    expect(document.querySelector('[data-slot=chart-reader-guide]')).toBeNull();
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    expect(screen.getByRole('status').textContent).toBe('at 0: Used 0%');
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    expect(screen.getByRole('status').textContent).toBe('at 50: Used 40%');
    fireEvent.keyDown(chart, { key: 'End' });
    expect(screen.getByRole('status').textContent).toBe('at 100: At this pace 90%, projected');
    const tip = document.querySelector('[data-slot=chart-reader-tip]')!;
    expect(tip.textContent).toContain('(projected)');
    expect(document.querySelectorAll('[data-slot=chart-reader-dot]')).toHaveLength(1);
    expect((document.querySelector('[data-slot=chart-reader-guide]') as HTMLElement).style.left).toBe('100%');
    fireEvent.keyDown(chart, { key: 'Home' });
    expect(screen.getByRole('status').textContent).toBe('at 0: Used 0%');
    fireEvent.keyDown(chart, { key: 'Escape' });
    expect(document.querySelector('[data-slot=chart-reader-guide]')).toBeNull();
  });

  it('a pointer anywhere snaps the guide to the nearest data time', () => {
    draw();
    const chart = screen.getByRole('group');
    chart.getBoundingClientRect = () => ({ left: 0, width: 200, top: 0, height: 64, right: 200, bottom: 64, x: 0, y: 0, toJSON: () => ({}) });
    // jsdom has no PointerEvent: a mouse event of the pointer's type carries clientX
    const move = (clientX: number) => fireEvent(chart, new MouseEvent('pointermove', { clientX, bubbles: true }));
    move(110);
    expect((document.querySelector('[data-slot=chart-reader-guide]') as HTMLElement).style.left).toBe('50%');
    move(180);
    expect((document.querySelector('[data-slot=chart-reader-guide]') as HTMLElement).style.left).toBe('100%');
  });
});
