// A count's figure must read on its pill in both themes ("4 is not readable": white
// on the dark theme's light blue). Its ring lifts it off an icon, and stays out of a row.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { Bell } from 'lucide-react';
import { Button } from './button';
import { Count } from './count';
import { Mark } from '../derived/mark';

afterEach(cleanup);

const CSS = readFileSync(join(__dirname, '../styles.css'), 'utf8');
/** A theme's block: the light one is the first :root, the dark one [data-theme='dark']. */
const block = (opening: string) => { const from = CSS.indexOf(opening); return CSS.slice(from, CSS.indexOf('\n}', from)); };
const token = (css: string, name: string) => new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(css)?.[1];
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

describe('Count', () => {
  it.each([['light', ':root {'], ['dark', "[data-theme='dark'], .dark {"]])('reads at 4.5:1 or better on every tone in the %s theme', (_, opening) => {
    const css = block(opening);
    const text = token(css, 'count-text');
    expect(text).toBeTruthy();
    for (const tone of ['ok', 'info', 'warn', 'bad', 'thm', 'ex', 'neutral']) {
      const ink = token(css, tone);
      expect(ink, tone).toBeTruthy();
      expect(contrast(text!, ink!), `${tone} ${ink} under ${text}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('draws its figure in --count-text, ringed by default and not inside a row', () => {
    render(<><Count value={4} tone="info" /><Count value={2} tone="info" ring={false} /></>);
    const [ringed, plain] = [...document.querySelectorAll<HTMLElement>('[data-slot=count]')];
    expect(ringed.className).toContain('text-count-text');
    expect(ringed.className).not.toContain('text-white');
    expect(ringed.className).toContain('shadow-[0_0_0_2px_var(--background)]');
    expect(plain.className).not.toContain('shadow-');
    expect(plain.textContent).toBe('2');
  });

  // 3 Dec 2026: the bell's count sat on the icon button's corner, away from the bell and cut off by the bar's top.
  /** The parent selectors Count's corner classes are drawn under (`[sel>&]:top-…`), each with the place it sets. */
  const placed = (count: HTMLElement) => count.className.split(' ').flatMap((c) => {
    const m = /^\[(.+)&\]:((?:top|right)-.+)$/.exec(c);
    return m ? [{ selector: `${m[1]}[data-slot=count]`, place: m[2] }] : [];
  });

  it("sits on an icon button's icon, not the button's corner, whatever the button's size", () => {
    render(<>{(['icon', 'icon-sm', 'icon-lg', 'icon-xs'] as const).map((size) => (
      <Button key={size} size={size} className="relative size-10" aria-label={size}><Bell /><Count value={5} tone="bad" size="sm" corner /></Button>
    ))}</>);
    for (const button of document.querySelectorAll<HTMLElement>('[data-slot=button]')) {
      const count = button.querySelector<HTMLElement>('[data-slot=count]')!;
      const rules = placed(count);
      expect(rules.map((r) => r.place)).toEqual(['top-[calc(50%-var(--button-icon,1rem)/2)]', 'right-[calc(50%-var(--button-icon,1rem)/2-3px)]']);
      // The rules reach this count (straight in the icon button's content), and the button says how big its icon is.
      for (const r of rules) expect(count.matches(r.selector), `${button.dataset.size}: ${r.selector}`).toBe(true);
      expect(button.className, button.dataset.size).toMatch(/(^| )\[--button-icon:(1|0\.75)rem\]( |$)/);
    }
  });

  it("keeps a plain parent's corner, and a mark's, also inside a button or beside a label", () => {
    render(<>
      <span className="relative"><Count value={3} corner /></span>
      <Button variant="ghost" aria-label="Tasks"><Mark icon={<Bell />} label="Tasks" count={4} /></Button>
      <Button variant="ghost" aria-label="Chat"><Bell />Chat<Count value={2} size="sm" corner /></Button>
    </>);
    for (const count of document.querySelectorAll<HTMLElement>('[data-slot=count]')) {
      expect(count.className).toContain('absolute top-0 right-0 translate-x-1/2 -translate-y-1/2');
      expect(placed(count)).toHaveLength(2);
      for (const r of placed(count)) expect(count.matches(r.selector), r.selector).toBe(false);
    }
  });
});
