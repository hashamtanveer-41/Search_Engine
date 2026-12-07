import type { ChatMessageKind, RailMention, RailViewport } from './rail-math';

/** Just enough of a message for a tick and a pane row. */
export interface RailMessage {
  id: string;
  author: string;
  /** Compared with `currentUserId` to tell the viewer's own messages. */
  authorId?: number | string | null;
  text: string;
  kind: ChatMessageKind;
  /** What the server resolved, so a marked tick means what the mention in the body means. */
  mentions?: readonly RailMention[];
  /** ISO 8601: the time in the pane row's name. */
  createdAt?: string;
  /** For the preview of a message that is only attachments ("Image", "2 attachments"). */
  attachments?: readonly { kind: string }[];
  /** A message between two projects' agents (agent-message-card.tsx): its tick is the peer tone, and its pane row says which way it went. */
  peer?: { direction: 'sent' | 'received'; peer: string; body: string } | null;
}

export interface MessageRailProps {
  /** Oldest first, the same array the list renders. Below 8 nothing is drawn. */
  messages: readonly RailMessage[];
  /** The jumped-to message: the pane's current row. */
  activeId: string | null;
  /** The message the pointer is on in the thread: its row is lit. */
  hoveredId?: string | null;
  /** The message at the thread's vertical middle: the current row when nothing is active. */
  centerId?: string | null;
  /** Where the thread is scrolled, every frame: the white band beside the ticks and the window's slide follow it. */
  viewport?: RailViewport | null;
  /** The first and the last message at least partly on screen. */
  visible?: { first: string; last: string } | null;
  currentUsername?: string | null;
  currentUserId?: number | string | null;
  /** Exactly the messages a relay would carry now; null while the draft does not mention @agent. */
  relayIncludedIds?: ReadonlySet<string> | null;
  /** Px from the lane's end edge to the ticks. Default 4. */
  insetRight?: number;
  /** The widest the open pane may be. Default 360. */
  paneMaxWidth?: number;
  /** The server has messages older than the first one here: a cue at the rail's top, and a "Load earlier messages" row in the pane. */
  olderOnServer?: { loading: boolean; onLoad: () => void } | null;
  /** A wheel turned over the resting rail: the thread scrolls by it. */
  onWheel?: (deltaY: number) => void;
  onJump: (messageId: string) => void;
  className?: string;
}
