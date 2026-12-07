// The colours a widget may use, and nothing else (2 Dec 2026: "many many contrast issues between cards in dark mode, in the theme
// page set a standard for the colors that can be used, and not other can be used", "both for light and dark mode").
//
// Every colour is a token from styles.css, named for what it is for. A widget takes one by its role (`bg-card`, `text-muted-foreground`,
// `border-border`, `tone="warn"`), never as a palette colour (`violet-500`), a value (`#16181f`, `rgb(…)`) or a see-through mix of a token
// (`bg-muted/40`): a mix is a grey the standard never chose, and on another surface it is another grey. palette.test.ts holds the kit to it,
// and checks the numbers below in both themes.

export interface PaletteToken {
  /** The CSS variable's name, without `--`, and the Tailwind colour's (`bg-card`). */
  token: string;
  /** What it is for. */
  use: string;
}

/** What a box is filled with, from the page up. Each step is a set contrast above the one it sits on (CONTRAST, below). */
export const SURFACES: PaletteToken[] = [
  { token: 'background', use: 'The page: the canvas everything sits on' },
  { token: 'card', use: 'What sits on the page: a card, a pane, a sheet, a list' },
  { token: 'muted', use: 'A well inside a card: code, a table’s head, a quiet group, a bar’s track of chips' },
  { token: 'popover', use: 'What floats over the rest: a menu, a popover, a dialog, a tooltip' },
  { token: 'field', use: 'A field to write in' },
  { token: 'accent', use: 'A row or a button pointed at (hover), on any of the above' },
  { token: 'selected', use: 'The chosen one of a row of items: a tab, a segment' },
  { token: 'secondary', use: 'A secondary button' },
  { token: 'primary', use: 'A primary button, a solid mark' },
  { token: 'sidebar', use: 'The app’s own chrome around the page' },
  { token: 'track', use: 'The empty part of a bar or a meter, a skeleton line, a quiet drawn mark' },
  { token: 'mark', use: 'A drawn mark a step stronger: a handle, a glyph in a picture' },
  { token: 'scrim', use: 'What greys the page behind a dialog or a sheet' },
];

/** What words and icons are drawn in. */
export const INKS: PaletteToken[] = [
  { token: 'foreground', use: 'Words, on any surface (card-, popover-, accent-, secondary-foreground are the same ink)' },
  { token: 'muted-foreground', use: 'What is said quietly: a hint, a time, a caption, an icon at rest' },
  { token: 'primary-foreground', use: 'Words on a primary button' },
  { token: 'on-tone', use: 'Words on a solid tone (a Delete button, a checked box)' },
  { token: 'count-text', use: 'A count’s figure on its pill' },
];

/** What draws an edge. */
export const EDGES: PaletteToken[] = [
  { token: 'border', use: 'A card’s, a pane’s, a row’s edge; a divider' },
  { token: 'input', use: 'A field’s and an outline button’s edge' },
  { token: 'input-edge', use: 'A field’s bottom edge, where its focus bar grows' },
  { token: 'ring', use: 'Focus' },
];

/** A state's colours: an ink, a soft fill and a line each (lib/tone.ts names them for widgets). */
export const TONE_TOKENS = ['neutral', 'info', 'ok', 'warn', 'bad'] as const;
/** The kinds of a lesson's blocks (definition, theorem, example, tip), each an ink, a soft fill and a line, as a tone. */
export const KIND_TOKENS = ['def', 'thm', 'ex', 'tip'] as const;
/** What kind of thing a row is (a commit, a task, a message, a deploy…): an ink and a soft fill each, the same wherever that kind shows
 *  (lib/kinds.ts). Its own hue apiece, and not a tone's (ok, warn, bad, info are a state's, not a thing's). */
export const THING_TOKENS = ['commit', 'task', 'message', 'deploy', 'gatekeeper', 'agent', 'preview', 'test', 'doc', 'release'] as const;
/** A chart's lines and areas, in order. Only for a chart's series. */
export const SERIES_TOKENS = ['series-1', 'series-2', 'series-3', 'series-4', 'series-5', 'series-6'] as const;

/** Who said it (the chat's rail and its marks): a mark, an ink for words, and the agent's soft fill. */
export const WHO_TOKENS = ['who-team', 'who-team-ink', 'who-you', 'who-you-ink', 'who-agent', 'who-agent-ink', 'who-agent-soft', 'who-agent-line', 'who-relay'] as const;
/** Labels a person gives (a pane's, a tab's colour), strong and soft, most unlike first. */
export const LABEL_TOKENS = Array.from({ length: 8 }, (_, i) => [`label-${i}`, `label-${i}-soft`]).flat();
/** A workspace's own colour, as the real app gives each (its tasks' bar on a board card): one of eight, picked by projectColour.
 *  Only for that: never a state, never words. */
export const PROJECT_COLOURS = ['blue', 'amber', 'violet', 'teal', 'pink', 'green', 'orange', 'lime'] as const;
export type ProjectColour = (typeof PROJECT_COLOURS)[number];
export const PROJECT_TOKENS = PROJECT_COLOURS.map((c) => `project-${c}`);
/** A workspace's colour, the same every time: by its id as the real app picks it (lib/projectColor.ts, id mod 8), or by its name. */
export function projectColour(key: number | string): ProjectColour {
  let n = Number(key);
  if (typeof key === 'string' && !/^\d+$/.test(key)) { n = 0; for (const c of key) n = (n * 31 + c.charCodeAt(0)) >>> 0; }
  return PROJECT_COLOURS[Math.abs(Math.trunc(n)) % PROJECT_COLOURS.length];
}
/** A picture's or a video's frame and what is drawn over it; paper, for what must stay black on white (a QR code, a PDF). Not themed. */
export const MEDIA_TOKENS = ['media', 'on-media', 'media-scrim', 'paper', 'paper-ink'] as const;

/** Every colour a class may name: these, and nothing else. */
export const ALLOWED_COLOURS: ReadonlySet<string> = new Set([
  ...SURFACES.map((t) => t.token),
  ...INKS.map((t) => t.token),
  ...EDGES.map((t) => t.token),
  'card-foreground', 'popover-foreground', 'accent-foreground', 'secondary-foreground', 'destructive', 'info-soft-hover',
  ...[...TONE_TOKENS, ...KIND_TOKENS].flatMap((t) => [t, `${t}-soft`, `${t}-line`]),
  ...SERIES_TOKENS, ...WHO_TOKENS, ...LABEL_TOKENS, ...PROJECT_TOKENS, ...MEDIA_TOKENS, ...THING_TOKENS.flatMap((t) => [t, `${t}-soft`]), 'primary-press',
  // not colours of their own: what is there already, and nothing
  'current', 'inherit', 'transparent',
]);

/** The one place a token may be see-through: a ring, a halo drawn around an edge (focus, an error), never a fill or a line of its own. */
export const SEE_THROUGH: ReadonlySet<string> = new Set(['ring']);

/** How far apart two colours must be, and where. Contrast is WCAG's ratio (1 to 21). */
export interface ContrastRule {
  /** What is drawn: its token. */
  over: string;
  /** What it is drawn on: tokens. */
  on: string[];
  /** The least ratio. */
  min: number;
  /** In one theme only. */
  theme?: 'light' | 'dark';
  why: string;
}

const READ_ON = ['background', 'card', 'muted', 'popover', 'field', 'accent', 'selected', 'secondary'];

export const CONTRAST: ContrastRule[] = [
  { over: 'card', on: ['background'], min: 1.12, theme: 'light', why: 'A card stands off the page' },
  // (in dark a shadow is lost on black, so a card's edge is its lit border and the fills stay close: 2 Dec 2026, "light mode has
  // shadows, dark mode has what? use that… the colors should be closer to each other for all cards")
  { over: 'card', on: ['background'], min: 1.06, theme: 'dark', why: 'A card is a hair above the page; its border does the rest' },
  { over: 'muted', on: ['card'], min: 1.12, theme: 'light', why: 'A well stands off the card it is in' },
  { over: 'muted', on: ['card'], min: 1.06, theme: 'dark', why: 'A well is a hair above the card it is in' },
  { over: 'popover', on: ['card', 'background'], min: 1.06, theme: 'dark', why: 'What floats is a hair lighter than what it floats over, edged by its border (in light, white with a shadow)' },
  { over: 'border', on: ['background', 'card', 'popover'], min: 1.4, theme: 'dark', why: 'In dark the border is what draws a card: it shows clearly on every surface' },
  { over: 'accent', on: ['card', 'popover', 'background'], min: 1.1, why: 'What is pointed at shows, wherever it is' },
  { over: 'selected', on: ['muted', 'sidebar'], min: 1.1, why: 'The chosen tab or segment shows on its bar' },
  { over: 'border', on: ['background', 'card', 'popover'], min: 1.2, why: 'An edge shows on every surface it is drawn on' },
  { over: 'input', on: ['card', 'field', 'popover'], min: 1.3, why: 'A field’s edge shows' },
  { over: 'track', on: ['card', 'muted', 'popover'], min: 1.2, why: 'An empty bar shows where it is' },
  { over: 'mark', on: ['card', 'muted', 'popover'], min: 1.8, why: 'A drawn mark is a step stronger than a track' },
  { over: 'foreground', on: READ_ON, min: 7, why: 'Words read easily on every surface' },
  { over: 'muted-foreground', on: READ_ON, min: 4.5, why: 'Quiet words still read (WCAG AA) on every surface' },
  { over: 'primary-foreground', on: ['primary'], min: 7, why: 'A primary button’s words' },
  ...TONE_TOKENS.flatMap((t): ContrastRule[] => [
    { over: t, on: [`${t}-soft`, 'card'], min: 4.5, why: `Words in the ${t} ink read on its fill and on a card` },
    { over: `${t}-line`, on: ['card'], min: 1.2, why: `The ${t} line edges its fill on a card` },
  ]),
  // a kind's ink is drawn on its soft fill (a chip) and on the page or a card (an icon, a word beside a title)
  // a workspace's colour is a mark that carries meaning (WCAG's 3:1 for one)
  ...PROJECT_TOKENS.map((t): ContrastRule => ({ over: t, on: ['card', 'popover'], min: 3, why: `A workspace's ${t.slice(8)} shows as a bar on a card` })),
  // a box checked in a workspace's colour (base/checkbox.tsx color): its tick, on-tone, shows on it
  ...PROJECT_TOKENS.map((t): ContrastRule => ({ over: 'on-tone', on: [t], min: 3, why: `A tick shows on a box checked in ${t.slice(8)}` })),
  ...THING_TOKENS.map((t): ContrastRule => ({ over: t, on: [`${t}-soft`, 'card', 'background'], min: 4.5, why: `The ${t} ink reads on its fill, a card and the page` })),
];

/** WCAG's relative luminance of a `#rrggbb`. */
export function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG's contrast ratio of two `#rrggbb`s. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Each theme's tokens as styles.css declares them (`name` → value), the dark theme over the light one: for the standard's test and the
 *  Colours page, which draws both themes side by side. */
export function themeTokens(css: string): { light: Record<string, string>; dark: Record<string, string> } {
  const block = (head: string) => {
    const at = css.indexOf(head);
    if (at < 0) return {};
    const body = css.slice(at, css.indexOf('\n}', at)).replace(/\/\*[\s\S]*?\*\//g, '');
    return Object.fromEntries([...body.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
  };
  const light = block(':root {');
  return { light, dark: { ...light, ...block("[data-theme='dark'], .dark {") } };
}

/** Each contrast rule in a theme: what it measures, what it got, and whether it holds. Only `#rrggbb` tokens are measured. */
export function checkContrast(vars: Record<string, string>, theme: 'light' | 'dark') {
  return CONTRAST.filter((r) => !r.theme || r.theme === theme).flatMap((r) => r.on.map((on) => {
    const [a, b] = [vars[r.over], vars[on]];
    const got = /^#[0-9a-f]{6}$/i.test(a ?? '') && /^#[0-9a-f]{6}$/i.test(b ?? '') ? contrast(a, b) : NaN;
    return { rule: r, on, got, holds: got >= r.min };
  }));
}
