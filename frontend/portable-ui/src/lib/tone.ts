// The semantic colours, as one set of class names, so every widget that says a state (a dot, a
// banner, a bar, a button's text) says it in the same colours: ok (done, healthy), info (running,
// new), warn (needs a look, paused), bad (failed, can't), neutral (no state worth a colour). The
// colours themselves are tokens in styles.css (--ok, --ok-soft, --ok-line…), light and dark.

export type Tone = 'neutral' | 'info' | 'ok' | 'warn' | 'bad';
export const TONES: readonly Tone[] = ['neutral', 'info', 'ok', 'warn', 'bad'];

/** The tone's ink: text and icons. */
export const TONE_TEXT: Record<Tone, string> = {
  neutral: 'text-muted-foreground',
  info: 'text-info',
  ok: 'text-ok',
  warn: 'text-warn',
  bad: 'text-bad',
};

/** The tone as a fill: a dot, a bar, a solid badge. */
export const TONE_FILL: Record<Tone, string> = {
  neutral: 'bg-neutral',
  info: 'bg-info',
  ok: 'bg-ok',
  warn: 'bg-warn',
  bad: 'bg-bad',
};

/** A tinted surface with its edge and ink: a banner, a soft badge. */
export const TONE_SOFT: Record<Tone, string> = {
  neutral: 'border-border bg-muted text-foreground',
  info: 'border-info-line bg-info-soft text-info',
  ok: 'border-ok-line bg-ok-soft text-ok',
  warn: 'border-warn-line bg-warn-soft text-warn',
  bad: 'border-bad-line bg-bad-soft text-bad',
};

/** The tone's edge alone. */
export const TONE_LINE: Record<Tone, string> = {
  neutral: 'border-border',
  info: 'border-info-line',
  ok: 'border-ok-line',
  warn: 'border-warn-line',
  bad: 'border-bad-line',
};
