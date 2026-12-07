// The dark theme's greys ("Ink", 30 Nov 2026): near black, cold, toward indigo, not the plain grey that read as lime. Each
// surface is bluer than it is red, and the text, the muted text and the accents still read at 4.5:1 or more on the page,
// a card and a menu. Read from styles.css, so a new value is held to it.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, 'styles.css'), 'utf8');
const start = css.indexOf("[data-theme='dark'], .dark {");
const t = Object.fromEntries([...css.slice(start, css.indexOf('\n}', start)).matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]));
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => p - q); return (y + 0.05) / (x + 0.05); };
const channel = (hex: string, i: number) => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);

describe("the dark theme's greys", () => {
  it('are near black (30 Nov 2026: "close to actual black"): the page and a card at most 0.5% and 1% of white\'s light', () => {
    expect(lum(t.background)).toBeLessThanOrEqual(0.005);
    expect(lum(t.card)).toBeLessThanOrEqual(0.01);
    expect(lum(t.card)).toBeGreaterThan(lum(t.background));
  });

  it('are cold: each surface bluer than it is red', () => {
    for (const g of ['background', 'card', 'popover', 'muted', 'secondary', 'accent', 'border', 'input', 'field', 'sidebar', 'neutral-soft', 'neutral-line']) {
      expect(channel(t[g], 2), `${g} ${t[g]}`).toBeGreaterThan(channel(t[g], 0));
    }
  });

  it('read: the text, the muted text and the accents at 4.5:1 or more on the page, a card and a menu', () => {
    for (const ground of ['background', 'card', 'popover']) {
      expect(ratio(t.foreground, t[ground])).toBeGreaterThanOrEqual(12);
      for (const ink of ['muted-foreground', 'ok', 'warn', 'bad', 'info']) expect(ratio(t[ink], t[ground]), `${ink} on ${ground}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
