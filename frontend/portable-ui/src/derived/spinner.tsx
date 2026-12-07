// Spinner: something is working and there is no telling how long: a ring with a turning arc, in the
// colour of the text around it (so it works inside a solid button). With `label` it is a status that
// says so to a screen reader; without, it is decoration and the control around it says it is busy.
// For a list or a page that is loading, use Loading or LoadingBlock; this is for a control, or a line.
//
//   <Button disabled><Spinner />Saving…</Button>
//   <Spinner size={20} label="Loading the chat" />
import * as React from 'react';
import { cn } from '../lib/utils';
import './status.css';

export interface SpinnerProps extends Omit<React.ComponentProps<'span'>, 'children'> {
  /** Its width and height, in px. */
  size?: number;
  /** Makes it a status announced as this. */
  label?: string;
}

function Spinner({ size = 16, label, className, style, ...props }: SpinnerProps) {
  return (
    <span data-slot="spinner" role={label ? 'status' : undefined} aria-hidden={label ? undefined : true}
      className={cn('inline-flex shrink-0 items-center justify-center', className)} style={{ '--spinner': `${size}px`, ...style } as React.CSSProperties} {...props}>
      {/* Its size is its own: a button's rule for icons (svg without a size- class) passes it by. */}
      <svg viewBox="0 0 16 16" fill="none" aria-hidden className="size-(--spinner)">
        <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeOpacity=".2" strokeWidth="1.75" />
        <path d="M8 1.75a6.25 6.25 0 0 1 6.25 6.25" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      </svg>
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}

export { Spinner };
