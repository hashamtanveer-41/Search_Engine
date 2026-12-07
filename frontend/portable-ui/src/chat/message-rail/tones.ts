// The rail's tones (The app's MessageRail.recipe.ts, carried over as it is): who wrote a message, and what needs attention. You are teal, a
// teammate slate, an agent violet, a mention of you amber, what a relay would carry lime while a draft mentions @agent; white (the text's colour)
// is the band beside the ticks and the pointed row. Length says who wrote it as well, so colour is never the only cue. A message between two
// projects' agents is the agent's violet in a shape of its own (1 Dec 2026: "a distinguishing shape rather than just color"): a tick
// split in two, and in the pane a ring, whatever its tone.
import type { RailKind, RailMentionKind } from './rail-math';

export type RailTone = 'team' | 'mine' | 'agent' | 'peer' | 'self' | 'relay' | 'lit';

export const TICK_BG: Record<RailTone, string> = {
  team: 'bg-who-team',
  mine: 'bg-who-you',
  agent: 'bg-who-agent',
  peer: 'bg-who-agent',
  self: 'bg-warn',
  relay: 'bg-who-relay',
  lit: 'bg-foreground',
};

/** An author's name in a pane row, in the colour of what they wrote. */
export const NAME_INK: Record<'team' | 'mine' | 'agent' | 'peer', string> = {
  team: 'text-who-team-ink',
  mine: 'text-who-you-ink',
  agent: 'text-who-agent-ink',
  peer: 'text-who-agent-ink',
};

/** A resting tick's length, px, by who wrote it and its state; a relay's colour does not change it. */
// (a message to or from another agent a little longer, 1 Dec 2026)
export const RAIL_TICK_W: Record<Exclude<RailTone, 'relay'>, number> = { team: 12, mine: 12, agent: 8, peer: 14, self: 14, lit: 18 };

/** A message to or from another agent: a chevron just past its tick's far (left) end, as thick as a tick (2 px), with rounded ends, in the tick's own tone (a
 *  mask over its colour, so a lit or mentioned tick's head is lit too). To points away from the tick, ←; From points into it, >— (*  2 Dec 2026: "arrow head always at the left", "the same thickness as the rest of the ticks", "keep the distance and rounded edges"). Drawn in its own pixels. */
export const PEER_HEAD_W = 5;
export const PEER_HEAD_H = 8;
/** The gap between the chevron and its tick (2 Dec 2026: joined "looks uglier, keep the distance and rounded edges"). */
export const PEER_HEAD_GAP = 1.5;
const chevron = (d: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${PEER_HEAD_W} ${PEER_HEAD_H}'><path d='${d}' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/></svg>`)}")`;
export const PEER_HEAD_MASK = { to: chevron('M4.5 1 1 4 4.5 7'), from: chevron('M1 1 4.5 4 1 7') } as const;


/** One tone a tick, in one branch, so a hover can never paint over a state: white under a pointer, else what it needs to say. */
export function railToneOf(kind: RailKind, mention: RailMentionKind | null, relay: boolean, lit: boolean): RailTone {
  return lit ? 'lit' : relay ? 'relay' : mention === 'self' ? 'self' : kind;
}
