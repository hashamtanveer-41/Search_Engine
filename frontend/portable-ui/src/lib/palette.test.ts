// The colour standard (lib/palette.ts): its numbers hold in both themes, and nothing in the kit or the playground uses another colour.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALLOWED_COLOURS, PROJECT_COLOURS, PROJECT_TOKENS, SEE_THROUGH, checkContrast, contrast, projectColour, themeTokens } from './palette';

const css = readFileSync(resolve(__dirname, '../styles.css'), 'utf8');

const THEMES = themeTokens(css);

describe('the colour standard', () => {
  it('measures contrast as WCAG does', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#767676', '#ffffff')).toBeCloseTo(4.54, 2);
  });
  for (const [theme, vars] of Object.entries(THEMES)) {
    it(`holds its contrast in the ${theme} theme`, () => {
      const results = checkContrast(vars, theme as 'light' | 'dark');
      expect(results.filter((r) => Number.isNaN(r.got)).map((r) => `${r.rule.over} on ${r.on}`), 'tokens without a #rrggbb value').toEqual([]);
      const broken = results.filter((r) => !r.holds).map((r) => `${r.rule.over} on ${r.on}: ${r.got.toFixed(2)} < ${r.rule.min} (${r.rule.why})`);
      expect(broken).toEqual([]);
    });
  }
});

describe("a workspace's colour", () => {
  it('is one of eight tokens, set in both themes and drawn as bg-project-* and text-project-*', () => {
    expect(PROJECT_TOKENS).toEqual(['project-blue', 'project-amber', 'project-violet', 'project-teal', 'project-pink', 'project-green', 'project-orange', 'project-lime']);
    for (const t of PROJECT_TOKENS) {
      expect(THEMES.light[t], t).toMatch(/^#[0-9a-f]{6}$/);
      expect(THEMES.dark[t], t).toMatch(/^#[0-9a-f]{6}$/);
      expect(THEMES.dark[t], t).not.toBe(THEMES.light[t]);
      expect(css).toContain(`--color-${t}: var(--${t});`);
      expect(ALLOWED_COLOURS.has(t)).toBe(true);
    }
  });
  it('is picked as the real app picks it: by id mod 8, and by a name the same every time', () => {
    expect([0, 1, 7, 8, 13, -3].map(projectColour)).toEqual(['blue', 'amber', 'lime', 'blue', 'green', 'teal']);
    expect(projectColour('42')).toBe(projectColour(42));
    expect(projectColour('Planner')).toBe(projectColour('Planner'));
    expect(PROJECT_COLOURS).toContain(projectColour('Planner'));
    // names spread over the colours, not all on one
    expect(new Set(['Planner', 'Built Ahead Docs', 'Onboarding Flow', 'Release 0.6', 'Mobile Build', 'Getting Started'].map(projectColour)).size).toBeGreaterThan(3);
  });
});

// ---- nothing else is used ----

const ROOT = resolve(__dirname, '../..');
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return n === 'node_modules' || n === 'dist' ? [] : files(p);
    return /\.(tsx?|css)$/.test(n) && !/\.test\.|\.d\.ts$/.test(n) ? [p] : [];
  });
}
/** What may name a colour of its own, and why: none of it is the page's look. */
const EXEMPT: Record<string, string> = {
  'src/lib/palette.ts': 'the standard itself, naming what is not allowed',
  'src/chat/image-editor/image-layers.ts': 'the pens a person draws with: the picture\'s colours, not the page\'s',
  'src/chat/image-editor/image-editor.tsx': 'the pens a person draws with',
  'src/chat/image-editor/layer-shape.tsx': 'the pens a person draws with',
  'playground/pages/chat/sample-shot.ts': 'a sample picture (a screenshot drawn as an SVG)',
  'playground/pages/chat/fixtures.tsx': 'sample pictures and a sample drawing\'s pens',
  'playground/pages/ContentPage.tsx': 'a sample picture',
  'playground/pages/ColoursPage.tsx': 'the standard\'s page, showing what is not allowed',
  'playground/touch.ts': 'the playground\'s own touch dot, for recordings: not part of the kit',
};
const SOURCES = [...files(join(ROOT, 'src')), ...files(join(ROOT, 'playground'))].filter((p) => !p.endsWith('styles.css') && !(relative(ROOT, p) in EXEMPT));

/** Variables in a value that are not colours (sizes, motion). */
const NOT_COLOURS = /^(radius|dur|ease|float|tw|spacing|font|text|shadow|tick|rail|w|h)/;
/** Variables that carry one of the standard's colours, set from a token where they are used (a slider's tone, a pane's label). */
const CARRIERS = new Set(['slider-tone', 'pc', 'ps', 'mark-ink']);
const PALETTE = /^(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}$|^(white|black)$/;
const UTILITY = /(?<![\w-])(?:bg|text|border(?:-[trblxyse])?|ring(?:-offset)?|outline|divide|fill|stroke|from|via|to|decoration|caret|accent|shadow|placeholder)-(\[[^\]\s]+\]|[a-z][a-z0-9-]*)(?:\/(\d+|\[[^\]\s]+\]))?(?![\w-])/g;

/** Every colour a source names outside the standard: a palette colour, a value, a see-through mix of a token. */
function offStandard(src: string): string[] {
  const found: string[] = [];
  for (const m of src.matchAll(UTILITY)) {
    const [all, name, alpha] = m;
    const prop = all.slice(0, all.length - name.length - (alpha ? alpha.length + 1 : 0) - 1);
    if (name.startsWith('[')) {
      // a value: off, unless every colour in it is a token's (a shadow drawn in --border)
      // (a shadow's black is its depth, not a colour: shadow-[0_1px_2px_rgb(0_0_0/0.05)])
      if (prop === 'shadow' && !/#|hsl|oklch|oklab|color-mix/.test(name.replace(/rgb\(0_0_0\/[\d.]+\)/g, ''))) continue;
      if (/#|rgb|hsl|oklch|oklab|color-mix/.test(name) || [...name.matchAll(/var\(--([a-z0-9-]+)/g)].some(([, v]) => !ALLOWED_COLOURS.has(v) && !CARRIERS.has(v) && !NOT_COLOURS.test(v))) found.push(all);
      continue;
    }
    if (PALETTE.test(name) || name === 'white' || name === 'black') { found.push(all); continue; }
    if (!ALLOWED_COLOURS.has(name)) continue; // not a colour (text-sm, border-2, ring-offset-2, shadow-md…)
    if (alpha && !SEE_THROUGH.has(prop)) found.push(all);
  }
  // a colour written as a value in code (a style, a constant)
  // (a number written "#212" is not a colour: three digits only)
  // (a computed transparent, rgba(0, 0, 0, 0), compared against is nothing, not a colour)
  for (const m of src.matchAll(/(['"`])(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{8}|#(?=[0-9]*[a-fA-F])[0-9a-fA-F]{3}|rgba?\([^)]*\)|hsla?\([^)]*\)|oklch\([^)]*\))\1/g)) if (!/^rgba\(0, 0, 0, 0\)$/.test(m[2])) found.push(m[2]);
  return found;
}

describe('nothing else is used', () => {
  it('every colour in the kit and the playground is one of the standard\'s, solid', () => {
    const off = SOURCES.flatMap((p) => offStandard(readFileSync(p, 'utf8')).map((c) => `${relative(ROOT, p)}: ${c}`));
    expect(off).toEqual([]);
  });
  it('the stylesheets name colours only where styles.css defines its tokens (a shadow\'s black and a mask\'s aside)', () => {
    const sheets = [...files(join(ROOT, 'src'))].filter((p) => p.endsWith('.css'));
    const off = sheets.flatMap((p) => {
      // (comments say what they like: a task's is no colour)
      let text = readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      // the tokens themselves: every block that only declares variables
      text = text.replace(/^[^{}\n]*\{(?:\s*(?:--[a-z0-9-]+:[^;]*;|\/\*[\s\S]*?\*\/))+\s*\}/gm, '');
      return text.split('\n').flatMap((line) => [...line.matchAll(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)|oklch\((?!from)[^)]*\)/g)]
        .map((m) => m[0])
        .filter((c) => !(/^rgba?\(0,? 0,? 0,? \/?|^#0+$/.test(c) && /shadow|mask|linear-gradient\(to (bottom|right|top|left), #000|--float|--shadow/.test(line)))
        .map((c) => `${relative(ROOT, p)}: ${c} in ${line.trim().slice(0, 80)}`));
    });
    expect(off).toEqual([]);
  });
  it('each exemption is a file that is there', () => {
    for (const p of Object.keys(EXEMPT)) expect(statSync(join(ROOT, p)).isFile(), p).toBe(true);
  });
  it('the scanner finds what it should', () => {
    expect(offStandard('bg-violet-500 text-white bg-muted/40 bg-[#16181f] hover:bg-accent/60 ring-ring/50 bg-card text-sm border-2')).toEqual(['bg-violet-500', 'text-white', 'bg-muted/40', 'bg-[#16181f]', 'bg-accent/60']);
    expect(offStandard("style={{ color: '#ff0000' }}")).toEqual(['#ff0000']);
  });
});
