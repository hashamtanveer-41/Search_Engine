// Every tone meets WCAG AA (4.5:1, as for normal text) in both themes: its ink on the page, on a card and on its own
// soft fill, and the label a solid fill of it carries (--on-tone). Read from styles.css, so a new value is held to it.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, 'styles.css'), 'utf8');
const block = (start: number) => css.slice(start, css.indexOf('\n}', start));
const light = block(css.indexOf(':root {'));
const dark = block(css.indexOf("[data-theme='dark'], .dark {"));
const token = (b: string, name: string) => {
  const m = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})\\b`).exec(b);
  if (!m) throw new Error(`--${name} has no hex value`);
  return m[1];
};
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => p - q); return (y + 0.05) / (x + 0.05); };

describe.each([['light', light], ['dark', dark]])('the %s theme', (_, b) => {
  it.each(['ok', 'warn', 'bad', 'info'])('%s reads at 4.5:1 or more on the page, a card, its soft fill, and under its label', (tone) => {
    const ink = token(b, tone);
    for (const [where, ground] of [['page', token(b, 'background')], ['card', token(b, 'card')], ['soft fill', token(b, `${tone}-soft`)], ['label', token(b, 'on-tone')]]) {
      expect(ratio(ink, ground), `${tone} ${ink} on ${where} ${ground}`).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('a Delete button\'s label reads at 4.5:1 or more', () => {
    expect(ratio(token(b, 'destructive'), token(b, 'on-tone'))).toBeGreaterThanOrEqual(4.5);
  });
});
