// Carried over from the app's kit as it is (packages/ui/src/logic/chat/railMath.ts, 29 Nov 2026): Murillo asked for the rail to be copied, its design
// being right. Only the import of the message kinds changed.
// The arithmetic behind the message rail (K-05; 10 section 2.0, was lib/chatMessageRail.ts): previews, who a message is from, mention marks, the resting
// rail's window and spacing, which message a pointer is on, where the open pane goes so the message under the pointer stays under it, and the pane's
// dock motion. Pure and generic.
export type ChatMessageKind = "user" | "agent" | "system" | "status";

/**
 * Underscores are deliberately left alone: `snake_case`, `__init__` and file names are far commoner in this product's chat than underscore-italics, and stripping them
 * mangles identifiers, which is worse than leaving an occasional `_word_` looking as typed.
 */
const RULES: [RegExp, string][] = [
  [/```[\s\S]*?```/g, " "], // fenced code: the fence and its body are not a preview
  [/`([^`]+)`/g, "$1"], // inline code keeps its text
  [/!\[([^\]]*)\]\([^)]*\)/g, "$1"], // image → its alt text
  [/\[([^\]]+)\]\([^)]*\)/g, "$1"], // link → its text
  [/^\s*#{1,6}\s+/gm, ""], // heading markers
  [/^\s*>\s?/gm, ""], // block quotes
  [/^\s*[-*+]\s+/gm, ""], // bullets
  [/^\s*\d+\.\s+/gm, ""], // ordered list markers
  [/\*\*(.+?)\*\*/g, "$1"], // bold
  [/~~(.+?)~~/g, "$1"], // strikethrough
  [/\*(.+?)\*/g, "$1"], // italic
];

/**
 * One line of readable text for a message in the hover panel (#1531), or "" when there is nothing to show (an attachments-only message; the caller names the author).
 * A light strip, not a parser: block markers, inline emphasis and links reduced to their text. What it misses degrades to a noisier preview, never a wrong one.
 */
export function railLabel(text: string): string {
  let out = text ?? "";
  for (const [pattern, replacement] of RULES) out = out.replace(pattern, replacement);
  return out.replace(/\s+/g, " ").trim();
}

export type RailMentionKind = "self" | "other";

/** A resolved mention, as the server sends it. `kind` absent is read as a person (the older shape). */
export interface RailMention { handle: string; kind?: "user" | "agent" | "generic_agent" }

/**
 * Which of the two mention marks a message wears, or null (#1546): a mention of the viewer is attention, a mention of another person is the quiet mark. The
 * split is the one the mention chip draws, so a marked tick and its chip agree, and it is gated on the server-resolved list, not `@word` shape (#1408). A
 * mention of an agent (`@agent`, a named agent) is neither: what a relay carries is marked by the relay set instead. "self" wins over "other".
 */
export function railMentionKind(mentions: readonly RailMention[] | undefined, currentUsername: string | null | undefined): RailMentionKind | null {
  if (!mentions || mentions.length === 0) return null;
  const me = currentUsername?.toLowerCase();
  if (me && mentions.some((m) => m.handle.toLowerCase() === me)) return "self";
  return mentions.some((m) => m.kind === undefined || m.kind === "user") ? "other" : null;
}

/** Who a message is from, for its colour (round 8, R5): the viewer, a teammate, or an agent or the app itself; or a message between two projects' agents. */
export type RailKind = "mine" | "team" | "agent" | "peer";

export function railKind(
  m: { kind: ChatMessageKind; authorId?: number | string | null; author: string; peer?: unknown },
  viewer: { id?: number | string | null; username?: string | null },
): RailKind {
  if (m.peer) return "peer";
  if (m.kind !== "user") return "agent";
  if (viewer.id !== undefined && viewer.id !== null && m.authorId !== undefined && m.authorId !== null) return String(m.authorId) === String(viewer.id) ? "mine" : "team";
  // No ids to compare (a client that does not pass them): the author's name against the viewer's handle.
  return viewer.username && m.author.toLowerCase() === viewer.username.toLowerCase() ? "mine" : "team";
}

/** Px between tick centres on the resting rail (round 9: "the full expanded doesn't look good"): one compact spacing, a 2 px tick and 4 px of air. */
export const RAIL_PITCH = 6;
/** The most messages the resting rail shows (round 9: "just show the last 50 messages"), one tick each and never a tick for several. */
export const RAIL_MAX_TICKS = 50;
/** How many ticks fit a rail `available` px tall at the fixed spacing, at most 50. */
export function railCapacity(available: number): number {
  if (!(available >= RAIL_PITCH)) return 0;
  return Math.min(RAIL_MAX_TICKS, Math.floor(available / RAIL_PITCH));
}

/**
 * Which messages the resting rail shows: `cap` of them, one tick each (round 9), sliding one message at a time with the one being read (`centerIndex`) so it
 * stays the middle tick, as many above it as below, until the window meets an end of the thread (round 13: "keep a sliding window instead of a hard threshold",
 * "a sliding window would have constant space above and below"). It used to stay on the newest messages until the reader passed their top and then move in steps
 * of 10, so the space above and below the stack grew and then snapped. With nobody reading, the newest. `start` is inclusive and `end` exclusive; what lies
 * outside is cued at the rail's ends and reachable from the pane, not drawn.
 */
export function railWindow(count: number, centerIndex: number, cap: number): { start: number; end: number } {
  if (!(cap > 0) || !(count > 0)) return { start: 0, end: 0 };
  const newest = Math.max(0, count - cap);
  const start = centerIndex >= 0 && centerIndex < count ? Math.max(0, Math.min(newest, centerIndex - Math.floor(cap / 2))) : newest;
  return { start, end: Math.min(count, start + cap) };
}

/**
 * Where the resting stack's first slot goes in its lane, px from the lane's top (round 10: "the dot representing the message hovered is always at the center",
 * the dots moving up or down with it): so the focus tick's centre, `focusCentre` px below the first slot's top, is the lane's middle. A stack that would then
 * leave the lane's `margin` stays at that edge instead, which only happens in a lane shorter than about twice the stack; with no room at all it is centred.
 */
export function railStackTop({ laneHeight, focusCentre, height, margin }: { laneHeight: number; focusCentre: number; height: number; margin: number }): number {
  const lo = margin;
  const hi = laneHeight - margin - height;
  if (!(hi >= lo)) return Math.round((laneHeight - height) / 2);
  return Math.max(lo, Math.min(hi, Math.round(laneHeight / 2 - focusCentre)));
}

/** Where the thread is scrolled, for the rail's band: the top of every rail message in the scroller, oldest first, and the scroller's content height and place. */
export interface RailViewport {
  tops: readonly number[];
  end: number;
  y: number;
  height: number;
}

/**
 * Where content position `y` falls on the rail, in slots: message `i` owns the slot from `i` to `i + 1` and the content from its top to the next message's, so
 * the answer runs continuously as the thread scrolls, however tall each message is. A day heading or a status line belongs to the message before it.
 */
export function railSlotAt(y: number, tops: readonly number[], end: number): number {
  if (tops.length === 0 || y <= tops[0]) return 0;
  const i = lastIndexAtOrBefore(tops, y);
  const next = i + 1 < tops.length ? tops[i + 1] : end;
  return next > tops[i] ? i + Math.min(1, (y - tops[i]) / (next - tops[i])) : i + 1;
}

/** The screen's top, bottom and middle on the rail, in slots. */
export function railSpan({ tops, end, y, height }: RailViewport): { from: number; to: number; middle: number } {
  return { from: railSlotAt(y, tops, end), to: railSlotAt(y + height, tops, end), middle: railSlotAt(y + height / 2, tops, end) };
}

/** How far the resting rail's window has slid, in slots and fractions of one, so the screen's middle is at the window's middle until the window meets an end of the thread. */
export function railSlide(middle: number, count: number, cap: number): number {
  if (!(cap > 0)) return 0;
  return Math.max(0, Math.min(Math.max(0, count - cap), middle - cap / 2));
}

/**
 * The white band beside the ticks, px from the first slot's top (2026-11-08: "a white scrollbar to the other side that tracks actual scroll and spans over all the
 * messages on screen"), or null when none of the screen is in the window. It reaches half a slot past each end of the screen, to the centres of the neighbouring
 * ticks: a message's tick is spanned exactly while any of it is on screen, and the band still moves continuously.
 */
export function railBand(span: { from: number; to: number }, slide: number, slots: number, pitch = RAIL_PITCH): { top: number; height: number } | null {
  const top = Math.max(0, (span.from - 0.5 - slide) * pitch);
  const bottom = Math.min(slots * pitch, (span.to + 0.5 - slide) * pitch);
  return bottom > top ? { top, height: bottom - top } : null;
}

/** The tick a pointer `y` px below the first slot's top is on (R12), clamped to the `ticks` drawn; -1 with none. */
export function railHit(y: number, ticks: number, pitch = RAIL_PITCH): number {
  if (!(ticks > 0)) return -1;
  return Math.max(0, Math.min(ticks - 1, Math.floor(y / pitch)));
}

/** The pane's dock (round 9): how much the row under the pointer grows at most, and how far from the pointer, in px, a row still grows at all. */
export const RAIL_DOCK_PEAK = 1.3;
export const RAIL_DOCK_REACH = 98;
/**
 * The most the dock moves anything, px: the growth of all it reaches on one side of the pointer. The pane keeps this much room past its first and last rows,
 * so the dock never pushes a row out of it and never has to squeeze one to make room.
 */
export const RAIL_DOCK_ROOM = Math.ceil(((RAIL_DOCK_PEAK - 1) * RAIL_DOCK_REACH) / 2);

/**
 * Where the open pane's macOS-like dock (round 9) moves the point `y` of the rows, with the pointer at `pointer` (px, down positive): everything near the pointer
 * grows, most under it, along a cosine-squared bump with no corners, and what lies further out moves away by that growth. The pointer's own point never moves,
 * the order never changes, and nothing moves by more than RAIL_DOCK_ROOM.
 */
export function railDockAt(y: number, pointer: number, { peak = RAIL_DOCK_PEAK, reach = RAIL_DOCK_REACH }: { peak?: number; reach?: number } = {}): number {
  const k = peak - 1;
  if (!(reach > 0) || !Number.isFinite(y) || !Number.isFinite(pointer) || k === 0) return y;
  const d = y - pointer;
  const a = Math.min(Math.abs(d), reach);
  return y + Math.sign(d) * k * (a / 2 + (reach / (2 * Math.PI)) * Math.sin((Math.PI * a) / reach));
}

/**
 * The dock for one row from `top` to `bottom` (round 9): how much it grows, about its centre, and how far that centre moves. Both edges go where railDockAt()
 * puts them, so neighbouring rows still meet exactly (no gap and no overlap, at every pointer position), the row the pointer is over stays the one it is over,
 * and that row is the largest.
 */
export function railDock(top: number, bottom: number, pointer: number, opts?: { peak?: number; reach?: number }): { scale: number; shift: number } {
  const t = railDockAt(top, pointer, opts);
  const b = railDockAt(bottom, pointer, opts);
  return { scale: bottom > top ? (b - t) / (bottom - top) : 1, shift: (t + b - top - bottom) / 2 };
}

export interface RailPaneLayout {
  /** The rows' viewport, in the lane's coordinates. */
  top: number;
  height: number;
  /** The rows' own scroll offset. */
  scrollTop: number;
  contentHeight: number;
}

/** One row of a pane: its top and height from the rows' top, px. Rows need not be alike: a time separator is shorter than a message row. */
export interface RailRowBox { top: number; height: number }

/**
 * Where the open pane's rows go so the row of the message the pointer was on is centred on that message's tick (R12, round 3 "zoom in where the cursor is",
 * round 5 "the strip that is zoomed on should stay at that same place"): the rows reach up and down from that point as far as they have rows and the lane has
 * room, and the rows scroll inside when they are taller. Computed once when the pane opens, never from the page, so nothing drifts at any zoom. `boxes` gives
 * each row's own place when they are not all `rowHeight` tall; without it row `i` sits at `i * rowHeight`.
 */
export function railPaneLayout({ rows, anchor, anchorY, laneHeight, rowHeight, padTop = 0, padBottom = 0, marginTop = 0, marginBottom = 0, boxes }: {
  rows: number;
  /** The anchored row's index. */
  anchor: number;
  /** Where its centre goes, in the lane's coordinates: its tick's centre. */
  anchorY: number;
  laneHeight: number;
  rowHeight: number;
  padTop?: number;
  padBottom?: number;
  /** Room the rows keep clear at the lane's top and bottom. */
  marginTop?: number;
  marginBottom?: number;
  boxes?: readonly RailRowBox[];
}): RailPaneLayout {
  const count = boxes ? boxes.length : Math.max(0, rows);
  const boxAt = (i: number): RailRowBox => (boxes ? boxes[i] : { top: i * rowHeight, height: rowHeight });
  const contentHeight = padTop + (count > 0 ? boxAt(count - 1).top + boxAt(count - 1).height : 0) + padBottom;
  const anchored = count > 0 ? boxAt(Math.max(0, Math.min(count - 1, anchor))) : { top: 0, height: rowHeight };
  const centre = padTop + anchored.top + anchored.height / 2;
  const lo = marginTop;
  const hi = Math.max(lo, laneHeight - marginBottom);
  const y = Math.max(lo + Math.min(rowHeight / 2, (hi - lo) / 2), Math.min(hi - Math.min(rowHeight / 2, (hi - lo) / 2), anchorY));
  const above = Math.max(0, Math.min(centre, y - lo));
  const below = Math.max(0, Math.min(contentHeight - centre, hi - y));
  return { top: y - above, height: above + below, scrollTop: centre - above, contentHeight };
}

/** A one-line preview for a pane row (R16): the text's first line as `railLabel` reads it, else what is attached ("Image", "2 files"), else "(no text)". */
export function railPreview(text: string, attachments: readonly { kind: string }[] = []): string {
  const line = railLabel(text);
  if (line) return line;
  if (attachments.length === 0) return "(no text)";
  if (attachments.length > 1) return `${attachments.length} attachments`;
  const k = attachments[0].kind.toLowerCase();
  return k === "image" ? "Image" : k === "video" ? "Video" : k === "audio" ? "Audio" : k === "link" ? "Link" : "File";
}

/**
 * How far from the end edge of the thread box the rail sits so it does not land on the box's own scrollbar (#1552). The gutter is measured, not assumed: 0 on overlay
 * scrollbars, something in the teens elsewhere. `VirtualList.onScrollbarInsetChange` reports the gutter itself; this is the arithmetic for a caller holding a box.
 */
export function railInsetRight(box: {
  /** Border box, scrollbar included. */
  offsetWidth: number;
  /** Padding box: borders AND the scrollbar gutter are excluded. */
  clientWidth: number;
  /** The element's own border widths, which `clientWidth` also excludes. */
  borderLeftWidth: number;
  borderRightWidth: number;
  /** Room between the scrollbar and the ticks. Default 4. */
  gap?: number;
}): number {
  const { offsetWidth, clientWidth, borderLeftWidth, borderRightWidth, gap = 4 } = box;
  const gutter = offsetWidth - clientWidth - borderLeftWidth - borderRightWidth;
  if (!Number.isFinite(gutter)) return gap;
  return Math.max(0, gutter) + Math.max(0, borderRightWidth) + gap;
}

/**
 * Index of the last entry in an ascending list of offsets that starts at or before `target`: the message at a given depth into the thread. A binary search because it
 * runs on every scroll frame over every loaded row. Returns 0 for a target above the first entry and -1 only for an empty list.
 */
export function lastIndexAtOrBefore(offsets: readonly number[], target: number): number {
  if (offsets.length === 0) return -1;
  let lo = 0;
  let hi = offsets.length - 1;
  let best = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (offsets[mid] <= target) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return best;
}

/** How many rows at each end of the zoomed rail's view scroll it when pointed at (round 12: "the top 3 or bottom 3 should scroll if there are more"). */
export const RAIL_EDGE_ROWS = 3;
/** How far the pane moves per frame while an edge row is pointed at: about two rows a second at the outer row, less nearer the middle. */
export const RAIL_EDGE_SPEED = 2.4;

/**
 * Which way the zoomed rail scrolls by itself, and how fast (px per frame), while `slot` is pointed at: up from the top `RAIL_EDGE_ROWS` visible rows while
 * there is more above, down from the bottom ones while there is more below, faster the nearer the edge; 0 anywhere else or when there is nothing past it.
 */
export function railEdgeScroll({ slot, scrollY, viewHeight, boxes, pad, edgeRows = RAIL_EDGE_ROWS, speed = RAIL_EDGE_SPEED }: {
  slot: number | null; scrollY: number; viewHeight: number; boxes: readonly RailRowBox[]; pad: number; edgeRows?: number; speed?: number;
}): number {
  const rows = boxes.length;
  if (slot === null || rows <= 0 || viewHeight <= 0) return 0;
  const last = boxes[rows - 1];
  const maxY = Math.max(0, pad + last.top + last.height + pad - viewHeight);
  // The rows wholly on screen: from the first whose top is in view to the last whose bottom is.
  let firstVisible = -1;
  let lastVisible = -1;
  for (let i = 0; i < rows; i++) {
    if (firstVisible < 0 && pad + boxes[i].top >= scrollY) firstVisible = i;
    if (pad + boxes[i].top + boxes[i].height <= scrollY + viewHeight) lastVisible = i;
  }
  if (firstVisible < 0 || lastVisible - firstVisible + 1 <= edgeRows * 2) return 0; // too few rows on screen to have a middle: scrolling would chase the pointer
  const fromTop = slot - firstVisible;
  const fromBottom = lastVisible - slot;
  if (fromTop >= 0 && fromTop < edgeRows && scrollY > 0) return -speed * (edgeRows - fromTop) / edgeRows;
  if (fromBottom >= 0 && fromBottom < edgeRows && scrollY < maxY) return speed * (edgeRows - fromBottom) / edgeRows;
  return 0;
}

/** "Today", "Yesterday", else the short weekday, month and day ("Mon, Jun 15") in the runtime's locale; "" for a time that is not one. `now` is epoch milliseconds. */
export function dayLabel(iso: string, now: number): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const today = new Date(now);
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(today) - startOf(d)) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}
