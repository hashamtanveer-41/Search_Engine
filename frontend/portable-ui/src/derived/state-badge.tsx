// StateBadge: a state drawn from lib/states, its icon and its word in the state's tone. A state under way (working, running, building) draws
// the kit's Spinner, never a pulse. `iconOnly` draws the icon alone, with the word as its name and tooltip, for a dense row. A widget that
// keeps its own names for its states (a watcher's, a preview's) maps each to a look from lib/states and passes it as `look`.
//
//   <StateBadge kind="run" state="failed" />
//   <StateBadge kind="deploy" state="building" size="iconOnly" />
//   <StateBadge look={WATCHER_STATE[w.state]} />
//   <StateIcon look={ACTIVITY.working} />                    the icon alone, as decoration (a tab's, a row's mark)
import * as React from 'react';
import { cn } from '../lib/utils';
import { stateLook, type StateKind, type StateLook, type StateOf } from '../lib/states';
import { TONE_TEXT } from '../lib/tone';
import { Spinner } from './spinner';

type StateBadgeSource<K extends StateKind> =
  | { /** Which kind of state: an activity, a deploy, a run, a check… */ kind: K; state: StateOf<K>; look?: never }
  | { /** A state's look from lib/states, for a widget that maps its own states to them. */ look: StateLook; kind?: never; state?: never };

export type StateBadgeProps<K extends StateKind = StateKind> = Omit<React.ComponentProps<'span'>, 'children'> & StateBadgeSource<K> & {
  /** The icon and the word, or the icon alone (the word is then its name). */
  size?: 'full' | 'iconOnly';
  /** Words after the state's own, in the same tone (", Murillo said so"). */
  children?: React.ReactNode;
};

/** A state's icon in the colour around it, hidden from screen readers: the Spinner for a state under way. */
function StateIcon({ look, className }: { look: StateLook; className?: string }) {
  return look.icon === 'spinner'
    ? <Spinner size={14} className={className} />
    : React.createElement(look.icon, { 'aria-hidden': true, className: cn('size-3.5 shrink-0', className) });
}

function StateBadge<K extends StateKind>({ kind, state, look: given, size = 'full', className, children, ...props }: StateBadgeProps<K>) {
  const look = given ?? stateLook(kind as K, state as StateOf<K>);
  const iconOnly = size === 'iconOnly';
  return (
    <span data-slot="state-badge" data-kind={kind} data-state={state} data-tone={look.tone}
      role={iconOnly ? 'img' : undefined} aria-label={iconOnly ? look.word : undefined} title={iconOnly ? look.word : undefined}
      className={cn('inline-flex shrink-0 items-center gap-1.5 text-[13px] font-medium', TONE_TEXT[look.tone], className)} {...props}>
      <StateIcon look={look} />
      {!iconOnly && <span className="min-w-0 truncate">{look.word}{children}</span>}
    </span>
  );
}

export { StateBadge, StateIcon };
