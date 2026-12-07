// The switch (0.13): a round knob that slides and never changes shape, never leaves its track, and a
// look mixed by where the knob is (--switch-p), so a knob held half way is a half-way switch.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { Switch, switchLook } from './switch';

afterEach(cleanup);

// A track 32px inside, a 12px knob.
const INNER = 32;
const SIZE = 12;
const inside = (l: { x: number; size: number }) => l.x >= -1e-9 && l.x + l.size <= INNER + 1e-9;

describe('the switch knob', () => {
  it('is round wherever it is: the same size at either end and half way', () => {
    for (const p of [0, 0.25, 0.5, 0.75, 1]) expect(switchLook(p, INNER, SIZE).size).toBe(SIZE);
  });

  it('slides at the pace of its spring: half way across at half way', () => {
    expect(switchLook(0, INNER, SIZE).x).toBe(0);
    expect(switchLook(0.5, INNER, SIZE).x).toBeCloseTo((INNER - SIZE) / 2);
    expect(switchLook(1, INNER, SIZE).x).toBe(INNER - SIZE);
  });

  it('never leaves the track, not when a spring overshoots', () => {
    for (const p of [-0.4, -0.05, 0, 0.2, 0.5, 0.8, 0.95, 1, 1.05, 1.4]) expect(inside(switchLook(p, INNER, SIZE))).toBe(true);
  });
});

describe('the switch', () => {
  it('draws its look from where the knob is: off at 0, on at 1', () => {
    render(<><Switch aria-label="Off" /><Switch aria-label="On" defaultChecked /></>);
    expect(screen.getByRole('switch', { name: 'Off' }).style.getPropertyValue('--switch-p')).toBe('0.000');
    expect(screen.getByRole('switch', { name: 'On' }).style.getPropertyValue('--switch-p')).toBe('1.000');
  });
});
