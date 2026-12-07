// StatusDot: a small round light that says a state in its tone: a worker online (ok), a build failing (bad), not connected (neutral,
// subdued). Something under way (`working`) is a small Spinner in its tone, never a pulse (2 Dec 2026: "never pulsing, show a
// spinner instead"). A dot says nothing alone, so it comes with words (children), with a name (aria-label), or marked `decorative` beside
// words that already say it.
//
//   <StatusDot tone="ok">Online</StatusDot>
//   <StatusDot tone="info" working aria-label="Running" />
//   <StatusDot tone="bad" decorative /> Build 214 failed
import * as React from 'react';
import { cn } from '../lib/utils';
import { TONE_FILL, TONE_TEXT, type Tone } from '../lib/tone';
import { Spinner } from './spinner';

interface StatusDotShared extends Omit<React.ComponentProps<'span'>, 'children' | 'aria-label'> {
  tone?: Tone;
  /** 6 px or 8 px. */
  size?: 'sm' | 'md';
  /** Something is working now: a spinner in its place. */
  working?: boolean;
  /** Off, not connected: the neutral dot, fainter. */
  subdued?: boolean;
}

export type StatusDotProps = StatusDotShared & (
  | { children: React.ReactNode; 'aria-label'?: never; decorative?: never }
  | { children?: never; 'aria-label': string; decorative?: never }
  | { children?: never; 'aria-label'?: never; decorative: true }
);

function StatusDot({ tone = 'neutral', size = 'sm', working = false, subdued = false, decorative, children, className, ...props }: StatusDotProps) {
  const label = props['aria-label'];
  const dot = working
    ? <span data-slot="status-dot-light" aria-hidden className={cn('inline-flex shrink-0', TONE_TEXT[tone])}><Spinner size={size === 'sm' ? 10 : 12} /></span>
    : <span data-slot="status-dot-light" aria-hidden className={cn('inline-flex shrink-0 rounded-full', size === 'sm' ? 'size-1.5' : 'size-2', TONE_FILL[tone], subdued && tone === 'neutral' && 'opacity-45')} />;
  if (children !== undefined) {
    return (
      <span data-slot="status-dot" data-tone={tone} className={cn('inline-flex items-center gap-1.5 text-sm', tone === 'neutral' ? 'text-muted-foreground' : TONE_TEXT[tone], className)} {...props}>
        {dot}<span className="min-w-0 truncate">{children}</span>
      </span>
    );
  }
  return (
    <span data-slot="status-dot" data-tone={tone} role={label ? 'img' : undefined} aria-hidden={decorative || undefined}
      className={cn('inline-flex items-center', className)} {...props}>
      {dot}
    </span>
  );
}

export { StatusDot };
