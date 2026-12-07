// The rail zoomed (The app's RailPane.tsx, carried over as it is; drawn here with DOM elements in place of the kit's Box and Pressable): the
// resting ticks spread into 28 px rows about the message the pointer was on, each row the author and a line of the message right-aligned against
// that message's tick at the rail's x. Laid out once, from the tick's place; sliding across it moves the rows like a macOS dock around the
// pointer (rail-dock.ts), the row under it staying under it. Between messages a separator (rail-time.ts) marks a new day, or an hour's gap within one:
// a row of its own in the layout, shorter than a message row, which the arrows step over and nothing presses.
import * as React from 'react';
import { Clock } from 'lucide-react';
import { AgentMessageIcon } from '../agent-message';
import { cn } from '../../lib/utils';
import { ScrollArrows } from '../../base/scroll-arrows';
import { RAIL_DOCK_PEAK, RAIL_DOCK_ROOM, dayLabel, lastIndexAtOrBefore, railEdgeScroll, railPaneLayout, railPreview, type RailKind, type RailMentionKind, type RailPaneLayout } from './rail-math';
import { watchRailDock } from './rail-dock';
import { OPEN_MS, SPREAD_MS, closePane, openPane, type PaneClosed } from './rail-zoom';
import { railPaneRows, railTimeMarks, type RailPaneRow } from './rail-time';
import { NAME_INK, PEER_HEAD_H, PEER_HEAD_GAP, PEER_HEAD_MASK, PEER_HEAD_W, RAIL_TICK_W, TICK_BG, railToneOf, type RailTone } from './tones';
import type { RailMessage } from './types';

export type RailRead = (m: RailMessage) => { kind: RailKind; mention: RailMentionKind | null; relay: boolean };

/** A row's height (R16): the zoomed tick spacing. */
export const ROW_H = 28;
/** A time separator's height, px: a hairline and a small label, so a new day or an hour's gap takes less room than a message. */
export const SEP_H = 20;
/** The rows' own padding above the first and below the last. With the dock, the pane also keeps the room it may push rows into past them (RAIL_DOCK_ROOM). */
const EDGE = 4;
/** Rows drawn past the viewport's edges: what a wheel turn reveals before the next render. */
const OVERSCAN = 4;
/** From the row's end edge to its tick's end edge is the resting stack's; the text ends this far before the longest tick. */
const TEXT_GAP = 8;
/** A row's circle, px across, by who wrote it and its state; the relay's colour does not change it. The largest fixes the circles' column, which they are centred in. */
const ROW_DOT: Record<Exclude<RailTone, 'relay'>, number> = { team: 8, mine: 8, agent: 6, peer: 10, self: 10, lit: 10 };
/** The current row's circle is this much bigger, in its own colour: white is the pointed row's. */
const CURRENT_GROWTH = 2;
const DOT_COLUMN = 10;
/** A to-or-from row's shaft: shorter than the dots' column, so with its chevron it takes about a dot's room. */
const ROW_SHAFT = 7;
/** How long past its length the close may run before the pane comes down regardless, ms. */
const CLOSE_GRACE_MS = 160;

/** A row at an end of the pane for the messages past the rail's window: it jumps to them, or loads them from the server. */
export interface RailEdgeRow { label: string; disabled?: boolean; onPress: () => void; kind: 'earlier' | 'load' | 'later' }

export interface RailPaneProps {
  messages: readonly RailMessage[];
  anchor: number;
  anchorY: number;
  pointerY: number | null;
  mode: 'pointer' | 'keyboard' | 'touch';
  pitch: number;
  lane: { w: number; h: number };
  insetRight: number;
  width: number;
  read: RailRead;
  currentUsername: string | null;
  current: string | null;
  hoveredId: string | null;
  earlier: RailEdgeRow | null;
  later: RailEdgeRow | null;
  onJump: (id: string, viaKeyboard: boolean) => void;
  onFocusLeft: () => void;
  closing: boolean;
  windowAt: number;
  onClosed: () => void;
  railId: string;
  bandId: string;
  reduced: boolean;
  /** Drawn open and held: no opening, zoom or closing motion, as the States view holds a state still. The rail does not set it. */
  still?: boolean;
}

function geometry({ rows, anchorSlot, anchorY, laneH, pad }: { rows: readonly RailPaneRow[]; anchorSlot: number; anchorY: number; laneH: number; pad: number }): RailPaneLayout {
  return railPaneLayout({ rows: rows.length, anchor: anchorSlot, anchorY, laneHeight: laneH, rowHeight: ROW_H, padTop: pad, padBottom: pad, boxes: rows });
}

let clockFormat: Intl.DateTimeFormat | null = null;
const time = (iso: string | undefined, now: number): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  clockFormat ??= new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });
  return `${dayLabel(iso, now)} ${clockFormat.format(d)}`;
};

/** The preview with a mention of the viewer marked, as the chat's mention chip marks it. */
function marked(text: string, me: string | null, handles: ReadonlySet<string>): React.ReactNode {
  if (handles.size === 0) return text;
  const parts: React.ReactNode[] = [];
  let at = 0, k = 0;
  for (const m of text.matchAll(/@([\w.-]+)/g)) {
    if (!handles.has(m[1].toLowerCase())) continue;
    if (m.index! > at) parts.push(text.slice(at, m.index));
    const self = me !== null && m[1].toLowerCase() === me.toLowerCase();
    parts.push(<span key={k++} className={cn('font-medium', self ? 'text-warn' : 'text-foreground')}>{m[0]}</span>);
    at = m.index! + m[0].length;
  }
  if (at < text.length) parts.push(text.slice(at));
  return parts;
}

const ROW = 'relative flex h-7 w-full cursor-pointer items-center rounded-sm text-start outline-none focus-visible:ring-2 focus-visible:ring-ring/50';

export function RailPane(props: RailPaneProps): React.ReactElement {
  const { messages, anchor, anchorY, pointerY, mode, pitch, lane, insetRight, width, read, currentUsername, current, hoveredId, earlier, later, reduced } = props;
  // Motion is what reduced motion and a still pane leave out; the layout is the same either way.
  const motion = !reduced && !props.still;
  const uid = React.useId();
  const rowsId = `rail-rows${uid}`;
  const cardId = `rail-card${uid}`;
  const scroller = React.useRef<HTMLDivElement>(null);
  const [now] = React.useState(() => Date.now());
  const hasEarlier = earlier !== null;
  const hasLater = later !== null;
  // The pane's rows with the separators among them: every position below is read from this layout, never from a row's index times one pitch.
  const { rows: items, tops, slotOf, height: rowsHeight } = React.useMemo(() => railPaneRows({
    count: messages.length, marks: railTimeMarks(messages, now), earlier: hasEarlier, later: hasLater, rowHeight: ROW_H, separatorHeight: SEP_H,
  }), [messages, now, hasEarlier, hasLater]);
  const rowsTotal = items.length;
  const anchorSlot = slotOf[anchor] ?? 0;
  const [pad] = React.useState(() => (reduced ? EDGE : EDGE + RAIL_DOCK_ROOM));
  const [geo, setGeo] = React.useState<RailPaneLayout>(() => geometry({ rows: items, anchorSlot, anchorY, laneH: lane.h, pad }));
  const laneSeen = React.useRef(lane.h);
  React.useLayoutEffect(() => {
    if (laneSeen.current === lane.h) return;
    laneSeen.current = lane.h;
    setGeo(geometry({ rows: items, anchorSlot, anchorY, laneH: lane.h, pad }));
  }, [lane.h, items, anchorSlot, anchorY, pad]);
  const [scrollY, setScrollY] = React.useState(geo.scrollTop);
  const scrollTo = (y: number) => { if (scroller.current) scroller.current.scrollTop = y; setScrollY(y); };
  const scrolled = () => scroller.current?.scrollTop ?? scrollY;
  const [pointed, setPointed] = React.useState<string | null>(mode === 'keyboard' ? null : messages[anchor]?.id ?? null);
  const [focusSlot, setFocusSlot] = React.useState<number | null>(mode === 'keyboard' ? anchorSlot : null);
  const rowRefs = React.useRef(new Map<number, HTMLElement>());
  // While the rows zoom the pointer stays still and the rows grow under it: the anchored row is the pointed one until the zoom is over and it moves.
  const zoomUntil = React.useRef(Date.now() + (motion ? OPEN_MS : 0));
  const steady = () => Date.now() >= zoomUntil.current;
  const [zooming, setZooming] = React.useState(motion);
  React.useEffect(() => {
    if (!zooming) return;
    const timer = setTimeout(() => setZooming(false), SPREAD_MS);
    return () => clearTimeout(timer);
    // Once: the pane opens only once.
  }, []);
  const keyPress = React.useRef(false);
  const focused = React.useRef(0);
  const tickRight = insetRight + 2;
  const textLeft = reduced ? TEXT_GAP : Math.ceil(width - tickRight - (width - tickRight - TEXT_GAP) / RAIL_DOCK_PEAK);
  const textBox = { left: textLeft, right: tickRight + DOT_COLUMN + TEXT_GAP };

  // The rows on screen, and a few past each edge: the rows the two edges of the view fall in.
  const viewLo = Math.max(0, lastIndexAtOrBefore(tops, scrollY - pad) - OVERSCAN);
  const viewHi = Math.min(rowsTotal - 1, lastIndexAtOrBefore(tops, scrollY + geo.height - pad) + OVERSCAN);
  const playing = React.useRef<PaneClosed | null>(null);
  const [reversing, setReversing] = React.useState(false);
  const closing = props.closing;
  const everyRow = closing || zooming || reversing || playing.current !== null;
  const lo = everyRow ? 0 : viewLo;
  const hi = everyRow ? rowsTotal - 1 : viewHi;

  // Opening: the rows' place, then the rail growing into the pane about the anchored row.
  React.useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = geo.scrollTop;
    if (motion) {
      const centre = pad + items[anchorSlot].top + items[anchorSlot].height / 2 - geo.scrollTop;
      // The rail's own ticks above and below the anchored one are a tick apart: the card starts and ends where they do.
      const top = Math.max(0, centre - (anchor + 1) * pitch);
      const bottom = Math.max(0, geo.height - (centre + (messages.length - anchor) * pitch));
      return openPane({ rowsId, cardId, railId: props.railId, anchorSlot, pitch, cardFrom: { top, bottom, left: Math.max(0, width - (tickRight + DOT_COLUMN + TEXT_GAP)) }, dotColumn: DOT_COLUMN, bandId: props.bandId });
    }
    // Once, when the pane opens.
  }, []);

  // Closing: the opening in reverse, and the rail takes the pane down when it has played.
  const onClosed = React.useRef(props.onClosed);
  onClosed.current = props.onClosed;
  React.useLayoutEffect(() => {
    if (!closing) return;
    zoomUntil.current = Infinity;
    const played = !motion ? null : closePane({ rowsId, cardId, railId: props.railId, pitch, dotColumn: DOT_COLUMN, bandId: props.bandId });
    playing.current = played;
    if (!played) {
      onClosed.current();
      return;
    }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      onClosed.current();
    };
    void played.finished?.then(finish, finish);
    const timer = setTimeout(finish, played.ms + CLOSE_GRACE_MS);
    return () => {
      done = true;
      clearTimeout(timer);
    };
  }, [closing]);
  React.useLayoutEffect(() => () => playing.current?.release(), []);
  // Taken back before it had played: it runs backwards from where it is, every row still drawn.
  React.useLayoutEffect(() => {
    const played = playing.current;
    if (closing || !played) return;
    zoomUntil.current = Date.now() + SPREAD_MS;
    setDockAt(null);
    setReversing(true);
    void played.reverse().then(() => {
      if (playing.current !== played) return;
      playing.current = null;
      setReversing(false);
    });
  }, [closing]);
  // The thread scrolled under the close: the rows follow the ticks.
  const windowWas = React.useRef(props.windowAt);
  React.useLayoutEffect(() => {
    if (!closing) {
      windowWas.current = props.windowAt;
      return;
    }
    if (windowWas.current === props.windowAt) return;
    windowWas.current = props.windowAt;
    playing.current?.retrack();
  }, [closing, props.windowAt]);

  const [dockAt, setDockAt] = React.useState<number | null>(() => (mode === 'pointer' && pointerY !== null ? pointerY - geo.top + geo.scrollTop : null));
  React.useLayoutEffect(() => {
    if (!motion || closing) return;
    return watchRailDock(rowsId, { tickRight, at: dockAt, riseMs: SPREAD_MS });
  }, [motion, rowsId, tickRight, dockAt, closing]);

  // Older messages taken in above and the "Load earlier" row going: the rows on screen stay where they are. The first message's row is held where it was,
  // whatever has changed above it, separators included.
  const firstTop = pad + (items[slotOf[0]]?.top ?? 0);
  const before = React.useRef({ first: messages[0]?.id, top: firstTop });
  React.useLayoutEffect(() => {
    const was = before.current;
    before.current = { first: messages[0]?.id, top: firstTop };
    const k = messages.findIndex((m) => m.id === was.first);
    if (k < 0) return;
    const moved = pad + items[slotOf[k]].top - was.top;
    if (moved !== 0) scrollTo(scrolled() + moved);
  }, [messages, firstTop]);

  // The keyboard's row has focus: once per move, as soon as that row is drawn.
  const toFocus = React.useRef<number | null>(focusSlot);
  React.useLayoutEffect(() => { toFocus.current = focusSlot; }, [focusSlot]);
  React.useLayoutEffect(() => {
    const slot = toFocus.current;
    const row = slot === null ? undefined : rowRefs.current.get(slot);
    if (!row) return;
    toFocus.current = null;
    row.focus({ preventScroll: true });
  }, [focusSlot, lo, hi]);

  // A pointed row among the top or bottom few scrolls the pane that way while there is more past the edge.
  const pointedSlot = pointed === null ? null : (() => {
    const i = messages.findIndex((m) => m.id === pointed);
    return i < 0 ? null : slotOf[i];
  })();
  React.useLayoutEffect(() => {
    if (mode !== 'pointer' || pointedSlot === null) return;
    let frame: number | null = null;
    const tick = () => {
      const y = scrolled();
      const step = railEdgeScroll({ slot: pointedSlot, scrollY: y, viewHeight: geo.height, boxes: items, pad });
      if (step === 0 || !steady()) {
        frame = step === 0 ? null : requestAnimationFrame(tick);
        return;
      }
      scrollTo(y + step);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => { if (frame !== null) cancelAnimationFrame(frame); };
  }, [mode, pointedSlot, geo.height, items, pad]);

  const page = Math.max(1, Math.floor(geo.height / ROW_H) - 1);
  const contentH = pad + rowsHeight + pad;
  const times = React.useRef(new Map<string, string>());
  const timeOf = (m: RailMessage) => {
    let t = times.current.get(m.id);
    if (t === undefined) { t = time(m.createdAt, now); times.current.set(m.id, t); }
    return t;
  };

  // The row a key moves to from `slot`, `count` rows on. A separator is no row to stand on, so the arrows step over it.
  const stepFrom = (slot: number, dir: 1 | -1, count = 1) => {
    let at = slot;
    for (let k = 0; k < count; k++) {
      let next = at + dir;
      while (next >= 0 && next < rowsTotal && items[next].kind === 'sep') next += dir;
      if (next < 0 || next >= rowsTotal) break;
      at = next;
    }
    return at;
  };
  const moveFocus = (slot: number) => {
    const top = pad + items[slot].top;
    const height = items[slot].height;
    const view = scrolled();
    let y = view;
    if (top < view) y = top - pad;
    else if (top + height > view + geo.height) y = top + height + pad - geo.height;
    if (y !== view) scrollTo(y);
    setFocusSlot(slot);
  };
  const onRowKey = (e: React.KeyboardEvent, slot: number) => {
    if (e.key === 'Enter' || e.key === ' ') { keyPress.current = true; return; }
    const targets: Record<string, number> = {
      ArrowDown: stepFrom(slot, 1), ArrowUp: stepFrom(slot, -1), PageDown: stepFrom(slot, 1, page), PageUp: stepFrom(slot, -1, page),
      Home: slotOf[0], End: slotOf[messages.length - 1],
    };
    if (!(e.key in targets)) return;
    e.preventDefault();
    moveFocus(targets[e.key]);
  };
  const onFocusIn = (id: string | null, slot: number) => {
    focused.current++;
    setFocusSlot(slot);
    if (id) setPointed(id);
  };
  const onFocusOut = () => {
    focused.current--;
    // Tab left the pane: it closes. A move between rows blurs one and focuses the next in the same task.
    requestAnimationFrame(() => { if (focused.current <= 0 && mode === 'keyboard') props.onFocusLeft(); });
  };
  const handlesOf = (m: RailMessage) => new Set((m.mentions ?? []).map((h) => h.handle.toLowerCase()));
  const refFor = (slot: number) => (el: HTMLElement | null) => { if (el) rowRefs.current.set(slot, el); else rowRefs.current.delete(slot); };

  const edgeRow = (edge: RailEdgeRow, slot: number) => (
    <div key={`edge-${edge.kind}`} className="absolute right-0 left-0 h-7" style={{ top: pad + items[slot].top }} data-rail-row-slot={slot} data-rail-at={items[slot].tick}>
      <button type="button" ref={refFor(slot)} tabIndex={-1} disabled={edge.disabled} onClick={edge.onPress}
        data-rail-edge-row={edge.kind === 'later' ? 'later' : 'earlier'} data-rail-load-older={edge.kind === 'load' ? '' : undefined}
        onKeyDown={(e) => onRowKey(e, slot)} onFocus={() => onFocusIn(null, slot)} onBlur={onFocusOut}
        className={cn(ROW, 'justify-end text-muted-foreground hover:text-foreground disabled:cursor-default')}>
        <span className="absolute inset-y-0 flex items-center justify-end text-xs whitespace-nowrap" style={textBox} data-rail-row-text="">{edge.label}</span>
      </button>
    </div>
  );
  // A separator: its label at the right edge, in line with the rows' text (just left of the dots), and a hairline running left from it. It is no row: no tick,
  // no focus, no press. A new day and an hour's gap look different (30 Nov 2026): the day is a chip in full colour on a solid line, the
  // gap a quiet clock time on a dashed one.
  const dayChip = (label: string | undefined) => (
    <span className="rounded-full border bg-muted px-2 py-px text-[11px] font-semibold text-foreground">{label}</span>
  );
  const separatorRow = (row: RailPaneRow, slot: number) => {
    const day = row.mark?.kind === 'day';
    return (
      <div key={`sep-${messages[row.index].id}`} className="absolute right-0 left-0" style={{ top: pad + row.top, height: row.height }} data-rail-row-slot={slot} data-rail-at={row.tick} data-rail-separator={day ? 'day' : 'gap'} aria-hidden>
        <div className="relative h-full">
          <span className="absolute inset-y-0 flex items-center gap-2 whitespace-nowrap" style={{ left: TEXT_GAP, right: textBox.right }} data-rail-row-text="">
            {day ? <span aria-hidden className="h-px flex-1 bg-border" /> : <span aria-hidden className="h-0 flex-1 border-t border-dashed border-border" />}
            {day ? dayChip(row.mark?.label) : <span className="flex items-center gap-1 text-[10.5px] text-muted-foreground tabular-nums"><Clock aria-hidden className="size-3" />{row.mark?.label}</span>}
          </span>
        </div>
      </div>
    );
  };
  const rows: React.ReactElement[] = [];
  for (let slot = lo; slot <= hi; slot++) {
    const row = items[slot];
    const inView = slot >= viewLo && slot <= viewHi;
    if (row.kind === 'earlier' && earlier) { if (inView) rows.push(edgeRow(earlier, slot)); continue; }
    if (row.kind === 'later' && later) { if (inView) rows.push(edgeRow(later, slot)); continue; }
    if (row.kind === 'sep') { rows.push(separatorRow(row, slot)); continue; }
    const i = row.index;
    const m = messages[i];
    if (!m) continue;
    const r = read(m);
    const isPointed = pointed === m.id;
    const isCurrent = current === m.id;
    // A closing row goes back to its own colour, so the white one does not pop at the end.
    const lit = !closing && (isPointed || hoveredId === m.id);
    // A message between two projects' agents says which way it went in the name's place, and its message as the preview, not the app's line.
    const preview = m.peer ? railPreview(m.peer.body) : railPreview(m.text, m.attachments);
    const name = m.peer ? `${m.peer.direction === 'sent' ? 'To' : 'From'} ${m.peer.peer}` : m.author;
    const when = timeOf(m);
    const tone = railToneOf(r.kind, r.mention, false, lit) as Exclude<RailTone, 'relay'>;
    const dot = Math.min(DOT_COLUMN, ROW_DOT[tone] + (isCurrent && !lit ? CURRENT_GROWTH : 0));
    const restTone = railToneOf(r.kind, r.mention, false, false) as Exclude<RailTone, 'relay'>;
    const ink = TICK_BG[railToneOf(r.kind, r.mention, r.relay, lit)];
    // A message to or from another agent is the rail's mark here too (2 Dec 2026): a short shaft across the dots' column with the
    // chevron just past its left end, To pointing away, From into it, in place of a dot.
    const way = r.kind === 'peer' ? m.peer?.direction : undefined;
    const rowMark = way ? (
      <span className={cn('absolute h-0.5 rounded-full', ink)} style={{ top: ROW_H / 2 - 1, right: tickRight, width: ROW_SHAFT }}
        data-rail-row-tick="" data-rail-row-head={way === 'sent' ? 'to' : 'from'} data-rail-rest-w={RAIL_TICK_W[restTone]}>
        <span aria-hidden className={cn('absolute', ink)} style={{ top: 1 - PEER_HEAD_H / 2, right: `calc(100% + ${PEER_HEAD_GAP}px)`, width: PEER_HEAD_W, height: PEER_HEAD_H,
          maskImage: PEER_HEAD_MASK[way === 'sent' ? 'to' : 'from'], WebkitMaskImage: PEER_HEAD_MASK[way === 'sent' ? 'to' : 'from'] }} />
      </span>
    ) : (
      <span className={cn('absolute rounded-full', ink)}
        style={{ top: ROW_H / 2 - dot / 2, right: tickRight + (DOT_COLUMN - dot) / 2, width: dot, height: dot }} data-rail-row-tick="" data-rail-rest-w={RAIL_TICK_W[restTone]} />
    );
    if (!inView) {
      rows.push(
        <div key={m.id} className="absolute right-0 left-0 h-7" style={{ top: pad + row.top }} data-rail-row-slot={slot} data-rail-at={row.tick} aria-hidden>
          <div className="relative h-7" data-rail-row={m.id}>{rowMark}</div>
        </div>,
      );
      continue;
    }
    rows.push(
      <div key={m.id} className="absolute right-0 left-0 h-7" style={{ top: pad + row.top }} data-rail-row-slot={slot} data-rail-at={row.tick}>
        <button type="button" ref={refFor(slot)} tabIndex={-1} className={ROW}
          aria-label={`${m.peer ? `${m.author}, ${m.peer.direction === 'sent' ? 'sent to' : 'from'} ${m.peer.peer}'s agent` : m.author}${when ? `, ${when}` : ''}${r.mention === 'self' ? ', mentions you' : ''}: ${preview}. ${i + 1} of ${messages.length}`}
          aria-current={isCurrent ? true : undefined}
          data-rail-row={m.id} data-rail-pointed={isPointed ? '' : undefined} data-rail-current={isCurrent ? '' : undefined} data-rail-kind={r.kind}
          data-rail-mention={r.mention ?? undefined} data-rail-anchored={i === anchor ? '' : undefined}
          onPointerEnter={(e) => { if (e.pointerType !== 'touch' && steady()) setPointed(m.id); }}
          onPointerLeave={(e) => { if (e.pointerType !== 'touch' && steady()) setPointed((p) => (p === m.id ? null : p)); }}
          onFocus={() => onFocusIn(m.id, slot)} onBlur={onFocusOut} onKeyDown={(e) => onRowKey(e, slot)}
          onClick={() => {
            const viaKeyboard = keyPress.current;
            keyPress.current = false;
            props.onJump(m.id, viaKeyboard);
          }}>
          <span className="absolute inset-y-0 flex items-center justify-end gap-1.5 text-xs" style={textBox} data-rail-row-text="">
            <span className={cn('flex shrink-0 items-center gap-1 font-semibold whitespace-nowrap', NAME_INK[r.kind])} data-rail-row-name="">{m.peer && <AgentMessageIcon direction={m.peer.direction} className="size-3" />}{name}</span>
            <span className={cn('min-w-0 truncate', lit || isCurrent ? 'text-foreground' : 'text-muted-foreground')}>{marked(preview, currentUsername, handlesOf(m))}</span>
          </span>
          {rowMark}
        </button>
      </div>,
    );
  }

  return (
    <div className={cn('absolute right-0', closing && 'pointer-events-none')} style={{ top: geo.top, width, height: geo.height }} data-rail-pane="" data-rail-anchor={messages[anchor]?.id} aria-label="Messages in this chat" role="group">
      {/* No shadow: the opening clips the card with room for only a small one, and a large one showed cut off in a hard edge (29 Nov 2026). */}
      <div id={cardId} data-rail-card="" className="pointer-events-none absolute inset-0 rounded-[10px] border bg-popover" />
      <div ref={scroller} tabIndex={-1} className="relative overflow-y-auto overscroll-contain outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" style={{ height: geo.height }}
        data-rail-pane-scroll="" onScroll={(e) => setScrollY(e.currentTarget.scrollTop)}>
        <div id={rowsId} className="relative" style={{ height: contentH }} data-rail-rows="">{rows}</div>
      </div>
      {/* One scroll container, faded at an edge with more past it (styles.css, "Scroll fades"), and the shared arrows laid over it, always there and as
          strong as how far it is scrolled, so nothing moves as it starts (1 Dec 2026). The opening fades this layer in as a whole. */}
      <div aria-hidden data-rail-scroll-arrows="" className="pointer-events-none absolute inset-px rounded-[9px]">
        <ScrollArrows list={scroller} className="pointer-events-auto text-muted-foreground" />
      </div>
    </div>
  );
}
