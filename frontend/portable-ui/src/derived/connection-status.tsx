// ConnectionStatus: whether the page is getting updates as they happen: Live (ok), Polling (neutral,
// catching up every few seconds), Reconnecting (warn, pulsing), Offline (bad). It shows what the app's
// connection is doing; it never owns the connection.
//
//   <ConnectionStatus state={socket.state} />
import * as React from 'react';
import { cn } from '../lib/utils';
import type { Tone } from '../lib/tone';
import { StatusDot } from './status-dot';

export type ConnectionState = 'live' | 'polling' | 'reconnecting' | 'offline';

export interface ConnectionStatusProps extends Omit<React.ComponentProps<'span'>, 'children'> {
  state: ConnectionState;
  /** Other words for the states. */
  labels?: Partial<Record<ConnectionState, string>>;
  /** `inline`: a dot and a word. `pill`: the same in a bordered pill. */
  variant?: 'inline' | 'pill';
}

const LOOK: Record<ConnectionState, { tone: Tone; word: string; detail: string; working?: boolean; subdued?: boolean }> = {
  live: { tone: 'ok', word: 'Live', detail: 'Updates arrive as they happen.' },
  polling: { tone: 'neutral', word: 'Polling', detail: 'Checking for updates every few seconds.', subdued: true },
  reconnecting: { tone: 'warn', word: 'Reconnecting', detail: 'The connection dropped; trying again.', working: true },
  offline: { tone: 'bad', word: 'Offline', detail: 'No connection: what is shown may be out of date.' },
};

function ConnectionStatus({ state, labels, variant = 'inline', className, ...props }: ConnectionStatusProps) {
  const look = LOOK[state];
  return (
    <span data-slot="connection-status" data-state={state} title={look.detail}
      className={cn('inline-flex', variant === 'pill' && 'h-7 items-center rounded-full border bg-background px-2.5', className)} {...props}>
      <StatusDot tone={look.tone} working={look.working} subdued={look.subdued} className="text-xs font-medium">{labels?.[state] ?? look.word}</StatusDot>
    </span>
  );
}

export { ConnectionStatus };
