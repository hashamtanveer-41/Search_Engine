// CardBase: the surface every card stands on, and the one place a card's height is set (2 Dec 2026: "the card would set the
// height once"). It fills the cell it is put in (a grid's cell stretches it; as the only child of a wrapper, an <li>, it takes the wrapper's height), so
// cards side by side in a grid are one height without each page saying so, and a card under other things in a box never runs past it; it is a
// column, so the body can take the room and a footer sit at the bottom. What it can be:
//  - tone: plain (the card colour and a hairline), raised (with a shadow), quiet (muted, no hairline), dashed (an empty slot, a drop zone);
//  - edge: a side edge in a state's colour, to draw the eye without a banner (a failed preview, a mention);
//  - tint: a state's soft fill, for the few cards that are the state;
//  - interactive: a hover (the inside only: a state's edge keeps its colour) and a focus ring, for a card pressed as a whole;
//  - pad: none, sm or md (the derived Card lays out its own parts and asks for none).
// `asChild` puts all of it on your own element: an <li>, an <a>, a <button>. The derived Card (derived/card) is drawn on it, and takes
// another base in its place when a page needs one.
//
//   <CardBase>…</CardBase>
//   <CardBase edge="bad" interactive asChild><a href="…">…</a></CardBase>
import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import { cn } from '../lib/utils';
import type { Tone } from '../lib/tone';

const cardBaseVariants = cva('flex only:h-full min-w-0 flex-col rounded-xl border text-card-foreground', {
  variants: {
    tone: {
      plain: 'bg-card',
      raised: 'bg-card shadow-sm',
      quiet: 'border-transparent bg-muted',
      dashed: 'border-dashed bg-transparent',
    },
    pad: { none: '', sm: 'gap-2 p-3', md: 'gap-3 p-4' },
    interactive: { true: 'ui-focus cursor-pointer outline-none transition-colors hover:bg-accent', false: '' },
  },
  defaultVariants: { tone: 'plain', pad: 'md', interactive: false },
});

/** A state's side edge: the start border thicker, in the state's colour. */
const EDGE: Record<Tone, string> = {
  neutral: 'border-s-[3px] border-s-muted-foreground',
  info: 'border-s-[3px] border-s-info',
  ok: 'border-s-[3px] border-s-ok',
  warn: 'border-s-[3px] border-s-warn',
  bad: 'border-s-[3px] border-s-bad',
};

/** A state's soft fill, with its line for the hairline. */
const TINT: Record<Tone, string> = {
  neutral: 'border-border bg-muted',
  info: 'border-info-line bg-info-soft',
  ok: 'border-ok-line bg-ok-soft',
  warn: 'border-warn-line bg-warn-soft',
  bad: 'border-bad-line bg-bad-soft',
};

export interface CardBaseProps extends React.ComponentProps<'div'>, VariantProps<typeof cardBaseVariants> {
  edge?: Tone;
  tint?: Tone;
  asChild?: boolean;
}

function CardBase({ tone, pad, interactive, edge, tint, asChild = false, className, ...props }: CardBaseProps) {
  const Comp = asChild ? Slot.Root : 'div';
  return (
    <Comp data-slot="card-base" data-tone={tone ?? 'plain'} data-edge={edge} data-tint={tint}
      className={cn(cardBaseVariants({ tone, pad, interactive }), tint && TINT[tint], edge && EDGE[edge], className)} {...props} />
  );
}

export { CardBase, cardBaseVariants };
