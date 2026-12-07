// lib/kinds.ts: every kind has its own ink, soft fill and icon, and each ink is a token the palette standard holds.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { KINDS, type ThingKind } from './kinds';
import { THING_TOKENS } from './palette';

const css = readFileSync(resolve(__dirname, '../styles.css'), 'utf8');

describe('the kinds of thing', () => {
  it('has one look per kind in the palette, each its own colour', () => {
    expect(Object.keys(KINDS).sort()).toEqual([...THING_TOKENS].sort());
    const inks = Object.values(KINDS).map((k) => k.ink);
    expect(new Set(inks).size).toBe(inks.length);
  });

  it('names a token the stylesheet defines, for its ink and its soft fill', () => {
    for (const [kind, look] of Object.entries(KINDS) as [ThingKind, (typeof KINDS)[ThingKind]][]) {
      expect(look.ink).toBe(`text-${kind}`);
      expect(look.soft).toBe(`bg-${kind}-soft`);
      expect(css).toContain(`--${kind}:`);
      expect(css).toContain(`--${kind}-soft:`);
      expect(css).toContain(`--color-${kind}:`);
    }
  });

  it('draws every kind with an icon and a label', () => {
    for (const look of Object.values(KINDS)) {
      expect(typeof look.icon).toBe('object');
      expect(look.label).toMatch(/^[A-Z]/);
    }
  });
});
