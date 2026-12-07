// The standard states: one table per kind of thing that has a state, each state's word, tone and icon, defined once. Every widget that says
// a state reads it from here (StateBadge draws it; a row's dot or chip takes its tone and word), so changing a state's word or icon changes
// it everywhere (2 Dec 2026: "one icon etc, one place to modify it at every place").
//
// A state that is under way draws the kit's Spinner, never a pulse: icon 'spinner'. A widget may take any kind's entry: a watcher's
// "running" is the run kind's, a preview's "starting" the deploy kind's "building".
import { Ban, BatteryFull, BatteryLow, BatteryMedium, Calendar, CalendarClock, CalendarX2, CircleAlert, CircleCheck, CircleDashed, CircleMinus, CirclePause, CircleSlash, CircleStop, CircleX, Clock, History, Hourglass, KeyRound, Moon, PowerOff, Send, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { Tone } from './tone';

/** What draws a state's icon: a lucide icon, or the kit's Spinner for a state under way. */
export type StateIcon = LucideIcon | 'spinner';

export interface StateLook {
  /** The state's word, as a person reads it: "Working". */
  word: string;
  tone: Tone;
  icon: StateIcon;
}

/** An agent's or a workspace's activity: what it is doing now. */
export const ACTIVITY = {
  working: { word: 'Working', tone: 'info', icon: 'spinner' },
  waiting: { word: 'Waiting for you', tone: 'warn', icon: Hourglass },
  signin: { word: 'Needs a sign-in', tone: 'warn', icon: KeyRound },
  idle: { word: 'Idle', tone: 'neutral', icon: Moon },
  stopped: { word: 'Stopped', tone: 'neutral', icon: CircleStop },
  paused: { word: 'Paused', tone: 'neutral', icon: CirclePause },
  off: { word: 'Turned off', tone: 'neutral', icon: PowerOff },
} as const satisfies Record<string, StateLook>;

/** A deploy, a preview or an environment: whether it is up where people use it. */
export const DEPLOY = {
  up: { word: 'Up', tone: 'ok', icon: CircleCheck },
  live: { word: 'Live', tone: 'ok', icon: CircleCheck },
  replaced: { word: 'Replaced', tone: 'neutral', icon: History },
  down: { word: 'Down', tone: 'bad', icon: CircleX },
  building: { word: 'Building', tone: 'info', icon: 'spinner' },
  deploying: { word: 'Deploying', tone: 'info', icon: 'spinner' },
  starting: { word: 'Starting', tone: 'info', icon: 'spinner' },
  stopped: { word: 'Stopped', tone: 'neutral', icon: CircleStop },
  unset: { word: 'Not set up', tone: 'neutral', icon: CircleDashed },
} as const satisfies Record<string, StateLook>;

/** A run: a build, a job, a scheduled or watched run. */
export const RUN = {
  queued: { word: 'Queued', tone: 'neutral', icon: Clock },
  running: { word: 'Running', tone: 'info', icon: 'spinner' },
  completed: { word: 'Completed', tone: 'ok', icon: CircleCheck },
  failed: { word: 'Failed', tone: 'bad', icon: CircleX },
  failing: { word: 'Failing', tone: 'bad', icon: CircleAlert },
  cancelled: { word: 'Cancelled', tone: 'neutral', icon: CircleSlash },
  unfinished: { word: 'Did not finish', tone: 'neutral', icon: CircleMinus },
} as const satisfies Record<string, StateLook>;

/** A check's result: a test, a review check, a gate. */
export const CHECK = {
  passed: { word: 'Passed', tone: 'ok', icon: CircleCheck },
  failed: { word: 'Failed', tone: 'bad', icon: CircleX },
  flaky: { word: 'Flaky', tone: 'warn', icon: TriangleAlert },
  skipped: { word: 'Skipped', tone: 'neutral', icon: CircleMinus },
} as const satisfies Record<string, StateLook>;

/** Something sent out to many: a broadcast, a notice. */
export const SEND = {
  sending: { word: 'Being sent', tone: 'info', icon: 'spinner' },
  sent: { word: 'Sent', tone: 'ok', icon: Send },
  notSent: { word: 'Not sent', tone: 'neutral', icon: CircleSlash },
} as const satisfies Record<string, StateLook>;

/** A request somebody answers (an agent's question too: answered or dismissed): a Gatekeeper's refusal (an owner answers it here: waiting, warn), an organization asked of the app
 *  (pending: info, nothing for the person to do). Allowed and approved, denied and declined, are the same look in the words of each. */
export const ANSWER = {
  waiting: { word: 'Waiting', tone: 'warn', icon: Hourglass },
  pending: { word: "Waiting for the app's answer", tone: 'info', icon: Clock },
  allowed: { word: 'Allowed', tone: 'ok', icon: CircleCheck },
  approved: { word: 'Approved', tone: 'ok', icon: CircleCheck },
  denied: { word: 'Denied', tone: 'bad', icon: CircleX },
  declined: { word: 'Declined', tone: 'bad', icon: CircleX },
  answered: { word: 'Answered', tone: 'ok', icon: CircleCheck },
  dismissed: { word: 'Dismissed', tone: 'neutral', icon: CircleSlash },
} as const satisfies Record<string, StateLook>;

/** A deadline: late, due today, soon, or later. The word is the page's ("Late by 2 days"); the look is this. */
export const DUE = {
  late: { word: 'Late', tone: 'bad', icon: CalendarX2 },
  today: { word: 'Due today', tone: 'warn', icon: CalendarClock },
  soon: { word: 'Due soon', tone: 'warn', icon: CalendarClock },
  later: { word: 'Due later', tone: 'neutral', icon: Calendar },
} as const satisfies Record<string, StateLook>;

/** A call an agent or a person made on a server or a cloud account: let through, refused (stopped, not broken), or failed. */
export const CALL = {
  allowed: { word: 'Allowed', tone: 'ok', icon: CircleCheck },
  refused: { word: 'Refused', tone: 'warn', icon: Ban },
  failed: { word: 'Failed', tone: 'bad', icon: CircleX },
} as const satisfies Record<string, StateLook>;

/** Access given to a workspace: on, ending soon, paused (kept, switched off for now), or ended. */
export const GRANT = {
  on: { word: 'On', tone: 'ok', icon: CircleCheck },
  soon: { word: 'Ends soon', tone: 'warn', icon: Hourglass },
  paused: { word: 'Paused', tone: 'neutral', icon: CirclePause },
  ended: { word: 'Ended', tone: 'neutral', icon: CircleMinus },
} as const satisfies Record<string, StateLook>;

/** How much of a window is left: plenty (over 30%), getting low (to 30%), nearly gone (to 10%), or no figure yet. */
export const ROOM = {
  plenty: { word: 'Plenty', tone: 'ok', icon: BatteryFull },
  low: { word: 'Getting low', tone: 'warn', icon: BatteryMedium },
  gone: { word: 'Nearly gone', tone: 'bad', icon: BatteryLow },
  unknown: { word: 'No figure yet', tone: 'neutral', icon: CircleDashed },
} as const satisfies Record<string, StateLook>;

/** A person's place in an organization: the one open now, or suspended from it. */
export const MEMBERSHIP = {
  open: { word: 'Open now', tone: 'ok', icon: CircleCheck },
  suspended: { word: 'Suspended', tone: 'bad', icon: Ban },
} as const satisfies Record<string, StateLook>;

/** Every kind, by the name a widget gives it (StateBadge's `kind`). */
export const STATES = { activity: ACTIVITY, deploy: DEPLOY, run: RUN, check: CHECK, send: SEND, answer: ANSWER, membership: MEMBERSHIP, due: DUE, call: CALL, grant: GRANT, room: ROOM } as const satisfies Record<string, Record<string, StateLook>>;

export type StateKind = keyof typeof STATES;
export type StateOf<K extends StateKind> = keyof (typeof STATES)[K] & string;

/** The state's look: its word, tone and icon. */
export function stateLook<K extends StateKind>(kind: K, state: StateOf<K>): StateLook {
  return STATES[kind][state] as StateLook;
}
