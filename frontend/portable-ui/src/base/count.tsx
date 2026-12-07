// A count: the small number pill every badge uses (a mark's count, a notification's ×N, a sidebar
// link's due items). Tinted by meaning, its figure in --count-text (white on the light theme's deep
// inks, near-black on the dark theme's light ones); ringed in the background colour so it reads over
// anything (`ring={false}` inside a row, where the ring only draws a dark outline on the row's tint).
// `corner` centres it exactly on its parent's top-right corner; in an icon button, on the icon's (3 Dec 2026: the bell's
// count sat on the button's corner, away from the bell and cut off by the bar's top edge).
import * as React from 'react';
import { cn } from '../lib/utils';

/** In an icon button (Button's `icon*` sizes, the count straight in its content) the corner is the icon's: the icon is
 *  centred, so its corner is half its size (--button-icon, set by Button) from the middle. Its middle sits level with the
 *  icon's top, so it stays inside the button's height (the bar does not cut it), and 3 px out to the right, so the glyph
 *  still shows under it. */
const ICON_CORNER = '[[data-size^=icon]>[data-slot=button-content]>&]:top-[calc(50%-var(--button-icon,1rem)/2)] [[data-size^=icon]>[data-slot=button-content]>&]:right-[calc(50%-var(--button-icon,1rem)/2-3px)]';

export type CountTone = 'ok' | 'info' | 'warn' | 'bad' | 'thm' | 'ex' | 'neutral';

const INK: Record<CountTone, string> = {
  ok: 'var(--ok)', info: 'var(--info)', warn: 'var(--warn)', bad: 'var(--bad)', thm: 'var(--thm)', ex: 'var(--ex)', neutral: 'var(--neutral)',
};

export interface CountProps extends Omit<React.ComponentProps<'span'>, 'children'> {
  value: number;
  tone?: CountTone;
  /** Centre it on the parent's top-right corner (the parent must be positioned); in an icon button, on the icon's. */
  corner?: boolean;
  size?: 'sm' | 'md';
  /** The background-coloured ring that lifts it off an icon; off inside a row. */
  ring?: boolean;
}

function Count({ value, tone = 'neutral', corner = false, size = 'md', ring = true, className, style, ...props }: CountProps) {
  return (
    <span data-slot="count" data-tone={tone}
      className={cn(
        'pointer-events-none z-10 grid place-items-center rounded-full font-mono font-semibold text-count-text tabular-nums',
        ring && 'shadow-[0_0_0_2px_var(--background)]',
        size === 'sm' ? 'h-[15px] min-w-[15px] px-[3px] text-[9.5px]' : 'h-5 min-w-5 px-1.5 text-[11px]',
        // After the size: tailwind-merge drops a leading-* that comes before a text-[size].
        'leading-none',
        corner && 'absolute top-0 right-0 translate-x-1/2 -translate-y-1/2',
        corner && ICON_CORNER,
        className,
      )}
      style={{ background: INK[tone], ...style }}
      {...props}>
      {value}
    </span>
  );
}

export { Count };
