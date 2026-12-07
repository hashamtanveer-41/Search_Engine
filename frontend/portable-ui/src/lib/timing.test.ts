// In fast, out slower, tuned per control (29 Nov 2026): going into a state answers a click
// quickly; coming out of it takes longer. The springs and the CSS durations both hold to it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MOTION, springFor, stepSpring } from './motion';

const at = (config: { stiffness: number; damping: number }, ms: number) => stepSpring(0, 0, 1, config, ms / 1000)[0];

describe('springFor', () => {
  it('is 95% there by its time, not much before, and never over', () => {
    for (const ms of [100, 170, 300]) {
      expect(at(springFor(ms), ms)).toBeGreaterThan(0.95);
      expect(at(springFor(ms), ms * 0.6)).toBeLessThan(0.85);
      for (const t of [ms / 2, ms, ms * 2, ms * 4]) expect(at(springFor(ms), t)).toBeLessThanOrEqual(1.0001);
    }
  });
});

describe('each control\'s pair', () => {
  it('goes in faster than (or as fast as) it goes out', () => {
    for (const [name, m] of Object.entries(MOTION)) {
      expect(m.ms.in, name).toBeLessThanOrEqual(m.ms.out);
      expect(m.in.stiffness, name).toBeGreaterThanOrEqual(m.out.stiffness);
    }
  });
  it('none is as quick as 50 ms (too quick to see), none slower than a third of a second', () => {
    for (const [name, m] of Object.entries(MOTION)) {
      expect(m.ms.in, name).toBeGreaterThanOrEqual(90);
      expect(m.ms.out, name).toBeLessThanOrEqual(320);
    }
  });
});

describe('the CSS durations', () => {
  const css = readFileSync(join(__dirname, '../styles.css'), 'utf8');
  const pairs = [...css.matchAll(/--dur-in: (\d+)ms; --dur-out: (\d+)ms;/g)].map((m) => [Number(m[1]), Number(m[2])]);
  it('each control has its pair, in faster than out, none under 90 ms', () => {
    expect(pairs.length).toBeGreaterThan(6);
    for (const [i, o] of pairs) { expect(i).toBeLessThan(o); expect(i).toBeGreaterThanOrEqual(90); }
  });
  it('at rest a control takes its out durations, read on the control itself', () => {
    expect(css).toMatch(/:root, \[data-slot\] \{\s*--dur-quick: var\(--dur-out\); --dur-move: var\(--dur-out\); --dur-pop: var\(--dur-out\); --default-transition-duration: var\(--dur-out\);/);
  });
  it('in a state (and what is in it) it takes the in ones', () => {
    const rule = css.match(/\[data-pressed\], \[data-state='open'\][^{]*\{([^}]*)\}/)!;
    expect(rule[1]).toContain('--dur-quick: var(--dur-in)');
    expect(rule[1]).toContain('--default-transition-duration: var(--dur-in)');
  });
  it('no fixed 40 or 50 ms durations are left', () => {
    expect(css).not.toMatch(/transition-duration: (40|50|60)ms/);
  });
});
