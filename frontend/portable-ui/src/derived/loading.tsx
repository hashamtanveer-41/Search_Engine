// Loading (derived from base Skeleton), for a list that waits on a server (29 Nov 2026):
// - Nothing there yet: <Loading>, one row a row high that says what is on its way (any JSX), its words
//   shimmering, a status to a screen reader; once loaded, its children in the same row, or nothing.
// - Items there, being updated: <LoadingStrip>, a thin bar sweeping along the top of the box they are
//   in (which must be positioned), over them, taking no room, so the items stay where they are.
// - A part of a page on its way (a panel, a list, a doc, a whole page): <LoadingBlock>, a spinner and a line
//   saying what is loading, centred in the room the content will take (its className sizes it, as the
//   content will be), so nothing jumps when it comes. No skeletons anywhere (2 Dec 2026: "show a
//   loading spinner etc. well formatted there instead").
//
//   <LoadingBlock label="Loading the docs…" className="h-64" />
import * as React from 'react';
import { Skeleton } from '../base/skeleton';
import { Spinner } from './spinner';
import { cn } from '../lib/utils';
import './loading.css';

function Loading({ when, label = 'Loading…', className, children, ...props }: Omit<React.ComponentProps<typeof Skeleton>, 'loading' | 'placeholder'> & {
  /** Whether it is waiting. */
  when: boolean;
  /** What the row says while it waits: any JSX. */
  label?: React.ReactNode;
}) {
  return (
    <Skeleton loading={when} className={cn('h-(--row-height)', className)} {...props}
      placeholder={
        <div data-slot="loading" role="status" aria-live="polite" className="flex h-full items-center px-2 text-sm">
          <span data-slot="loading-label" className="truncate">{label}</span>
        </div>
      }>
      {children}
    </Skeleton>
  );
}

function LoadingStrip({ when, label = 'Updating…', className, ...props }: React.ComponentProps<'div'> & {
  /** Whether it is updating. */
  when: boolean;
  /** What a screen reader hears. */
  label?: string;
}) {
  if (!when) return null;
  return (
    <div data-slot="loading-strip" role="progressbar" aria-label={label} aria-busy
      className={cn('pointer-events-none absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden', className)} {...props}>
      <div data-slot="loading-strip-bar" className="h-full w-1/3 rounded-full bg-muted-foreground" />
    </div>
  );
}

export interface LoadingBlockProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  /** What is on its way, as a line: "Loading the docs…". */
  label?: string;
}

/** The place a part of the page will take, a spinner and what is loading centred in it; a status to a screen reader. Give it the content's
 *  size (a height, or flex-1 in a column) so it does not jump; on its own it is a few rows tall. */
function LoadingBlock({ label = 'Loading…', className, ...props }: LoadingBlockProps) {
  return (
    // Its name is what loads, without the ellipsis ("Loading the docs"), as the places it replaced were named.
    <div data-slot="loading-block" role="status" aria-live="polite" aria-busy="true" aria-label={label.replace(/…$/, '')}
      className={cn('flex min-h-24 w-full min-w-0 items-center justify-center gap-2 px-3 text-sm text-muted-foreground', className)} {...props}>
      <Spinner size={18} />
      <span className="min-w-0 truncate">{label}</span>
    </div>
  );
}

export { Loading, LoadingStrip, LoadingBlock };
