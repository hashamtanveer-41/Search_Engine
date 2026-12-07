// MessageRail: the thread's map down its end edge (The app's MessageRail, carried over as it is; drawn here with DOM elements in place of
// the kit's Box and Pressable, its maths, dock and zoom unchanged).
//
// At rest it is ticks and nothing else: the last 50 messages, or the 50 around the reader further up, one tick each, 6 px apart, with a band
// beside them from the first message on screen to the last, tracking the real scroll. A tick's colour and length say who wrote it (you, a
// teammate, an agent), a mention of you is amber and the longest, and what a relay would carry turns lime. Messages past either end are three
// dots there. The ticks near the pointer grow like a dock's icons. Resting the pointer on it for 90 ms zooms it into a pane: the ticks spread
// into rows, the author and a line of each, and the row the pointer was on stays where its tick was. Sliding across moves the rows like a
// dock; the wheel scrolls it; a press jumps. Leaving closes it after 150 ms. Enter or ← opens it from the keyboard.
//
//   <MessageRail messages={railMessages} activeId={null} centerId={middle} viewport={viewport} currentUserId={me} onJump={jumpTo} />
import * as React from 'react';
import { cn } from '../../lib/utils';
import { RAIL_PITCH, railBand, railCapacity, railHit, railKind, railMentionKind, railSlide, railSpan, railStackTop, railWindow } from './rail-math';
import { PEER_HEAD_H, PEER_HEAD_GAP, PEER_HEAD_MASK, PEER_HEAD_W, RAIL_TICK_W, TICK_BG, railToneOf, type RailTone } from './tones';
import { RailPane, type RailEdgeRow, type RailRead } from './rail-pane';
import { watchOutsidePress, watchRailPointer, watchRailWheel } from './rail-pointer';
import type { MessageRailProps, RailMessage } from './types';

/** Below this the thread fits in a screen or two and a rail is furniture. */
export const MIN_MESSAGES_FOR_RAIL = 8;
const STACK_MARGIN = 16;
const STACK_PAD = 4;
const CUE_PAD = 14;
const STACK_WIDTH = 28;
/** From the stack's end edge to the ticks' end edge, in px: the pane's row ticks line up on the same x. */
export const TICK_RIGHT = 2;
/** How long the pointer rests on the stack before the pane opens: brushing across the lane takes less. */
const INTENT_MS = 90;
/** How long the pane waits after the pointer leaves the rail before it closes: a slip off the edge is forgiven. */
const CLOSE_MS = 150;
const BAND_W = 3;
const BAND_RIGHT = -5;
/** The dock at rest: the pointed tick is the longest and its neighbours grow by these, one and two ticks away. */
const DOCK_GROWTH = [0, 4, 2];
const TICK_MAX = 18;
type OpenMode = 'pointer' | 'keyboard' | 'touch';
interface OpenState { anchor: number; anchorY: number; pointerY: number | null; mode: OpenMode; messages: readonly RailMessage[]; start: number }

/** Shows nothing rather than break the thread when the rail fails. */
class Quiet extends React.Component<{ children: React.ReactNode; resetKey: number }, { failed: boolean; key: number }> {
  state = { failed: false, key: this.props.resetKey };
  static getDerivedStateFromError() { return { failed: true }; }
  static getDerivedStateFromProps(p: { resetKey: number }, s: { failed: boolean; key: number }) { return p.resetKey !== s.key ? { failed: false, key: p.resetKey } : null; }
  componentDidCatch(error: unknown) { console.error('MessageRail failed; the thread goes on without it', error); }
  render() { return this.state.failed ? null : this.props.children; }
}

export function MessageRail(props: MessageRailProps): React.ReactElement | null {
  if (props.messages.length < MIN_MESSAGES_FOR_RAIL) return null;
  return <Quiet resetKey={props.messages.length}><Rail {...props} /></Quiet>;
}

const useLatest = <T,>(value: T) => { const r = React.useRef(value); r.current = value; return r; };
const prefersReduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
/** A tick's centre in px from the first slot's top, on a whole pixel so a 2 px tick is drawn crisp. */
const tickCentre = (tick: number, pitch: number) => tick * pitch + Math.floor((pitch - 2) / 2) + 1;

function Rail(props: MessageRailProps): React.ReactElement | null {
  const {
    messages, activeId, hoveredId = null, centerId = null, viewport = null, visible = null, currentUsername = null, currentUserId = null, relayIncludedIds = null,
    insetRight = 4, paneMaxWidth = 360, olderOnServer = null, onJump, className,
  } = props;
  const uid = React.useId();
  const rootId = `rail${uid}`, stackId = `rail-stack${uid}`, bandId = `rail-band${uid}`;
  const laneRef = React.useRef<HTMLDivElement>(null);
  const stackRef = React.useRef<HTMLDivElement>(null);
  const [lane, setLane] = React.useState({ w: 0, h: 0 });
  const [open, setOpen] = React.useState<OpenState | null>(null);
  const [closing, setClosing] = React.useState(false);
  const [pointerTick, setPointerTick] = React.useState(-1);
  const [reduced] = React.useState(prefersReduced);
  const pointerY = React.useRef<number | null>(null);
  const hovering = React.useRef(false);
  const overRail = React.useRef(false);
  const intent = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const closer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressed = React.useRef(false);
  const [held, setHeld] = React.useState<{ top: number; start: number } | null>(null);

  React.useLayoutEffect(() => {
    const el = laneRef.current;
    if (!el) return;
    const size = () => setLane({ w: el.clientWidth, h: el.clientHeight });
    size();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(size);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const index = React.useMemo(() => new Map(messages.map((m, i) => [m.id, i])), [messages]);
  const cap = railCapacity(Math.max(0, lane.h - 2 * STACK_MARGIN));
  const follow = [centerId, activeId].map((id) => (id === null ? undefined : index.get(id))).find((i) => i !== undefined) ?? -1;
  const free = railWindow(messages.length, follow, cap);
  const span = viewport && viewport.tops.length === messages.length ? railSpan(viewport) : null;
  const slide = held ? Math.max(0, Math.min(held.start, messages.length - 1)) : span ? railSlide(span.middle, messages.length, cap) : free.start;
  const start = Math.floor(slide);
  const sub = slide - start;
  const end = Math.min(messages.length, start + cap + (cap > 0 && sub > 0 ? 1 : 0));
  const read = React.useCallback<RailRead>((m) => ({
    kind: railKind(m, { id: currentUserId, username: currentUsername }),
    mention: railMentionKind(m.mentions, currentUsername),
    relay: relayIncludedIds?.has(m.id) ?? false,
  }), [currentUserId, currentUsername, relayIncludedIds]);
  const shown = React.useMemo(() => messages.slice(start, end), [messages, start, end]);
  const marks = React.useMemo(() => shown.map(read), [shown, read]);
  const moreBefore = start > 0 || olderOnServer !== null;
  const moreAfter = Math.ceil(slide) + cap < messages.length;
  const padTop = moreBefore ? CUE_PAD : STACK_PAD;
  const padBottom = moreAfter ? CUE_PAD : STACK_PAD;
  const slots = Math.min(cap, shown.length);
  const height = slots * RAIL_PITCH;
  const tickOf = (id: string | null) => {
    const i = id === null ? undefined : index.get(id);
    return i === undefined || i < start || i >= end ? -1 : i - start;
  };
  const focusTick = [centerId, activeId].map(tickOf).find((t) => t >= 0) ?? shown.length - 1;
  const middleTick = Math.floor(slots / 2);
  const stackTop = held ? held.top : railStackTop({ laneHeight: lane.h, focusCentre: tickCentre(middleTick, RAIL_PITCH), height, margin: STACK_MARGIN });
  const drawn = lane.h > 0 && shown.length > 0;
  const live = useLatest({ shown, start, sub, slide, stackTop, open, closing, padTop, onWheel: props.onWheel });
  const band = span ? railBand(span, slide, slots) : null;

  const cancelIntent = React.useCallback(() => { if (intent.current !== null) clearTimeout(intent.current); intent.current = null; }, []);
  const cancelClose = React.useCallback(() => { if (closer.current !== null) clearTimeout(closer.current); closer.current = null; }, []);
  React.useEffect(() => () => { cancelIntent(); cancelClose(); }, [cancelIntent, cancelClose]);

  const openAt = React.useCallback((tick: number, mode: OpenMode, slotY: number | null = null) => {
    const { shown: ms, start: s, stackTop: top, sub: part } = live.current;
    if (tick < 0 || tick >= ms.length) return;
    cancelIntent();
    cancelClose();
    setOpen({ anchor: tick, anchorY: top + tickCentre(tick, RAIL_PITCH) - part * RAIL_PITCH, pointerY: slotY === null ? null : top + slotY, mode, messages: ms, start: s });
  }, [live, cancelIntent, cancelClose]);
  const close = React.useCallback((focusStack = false) => {
    cancelIntent();
    cancelClose();
    if (live.current.open) setClosing(true);
    if (focusStack) stackRef.current?.focus();
  }, [cancelIntent, cancelClose, live]);
  const closed = React.useCallback(() => { setOpen(null); setClosing(false); }, []);

  // The pointer over the resting stack: which tick it is on, and the intent timer that opens the pane where it rests.
  React.useEffect(() => {
    if (lane.h <= 0) return;
    return watchRailPointer(stackId, {
      move(y, buttons) {
        const slotY = y - live.current.padTop;
        pointerY.current = slotY;
        hovering.current = true;
        setPointerTick(railHit(slotY + live.current.sub * RAIL_PITCH, live.current.shown.length));
        if (buttons !== 0) return cancelIntent();
        if (live.current.open || suppressed.current || intent.current !== null) return;
        intent.current = setTimeout(() => {
          intent.current = null;
          const at = pointerY.current;
          if (at === null || live.current.open) return;
          openAt(railHit(at + live.current.sub * RAIL_PITCH, live.current.shown.length), 'pointer', at);
        }, INTENT_MS);
      },
      leave() {
        pointerY.current = null;
        hovering.current = false;
        setPointerTick(-1);
        cancelIntent();
      },
    });
  }, [stackId, lane.h, live, cancelIntent, openAt, drawn]);

  React.useEffect(() => {
    if (lane.h <= 0) return;
    return watchRailWheel(rootId, (dy) => { if (!live.current.open) live.current.onWheel?.(dy); });
  }, [rootId, lane.h, live]);

  React.useEffect(() => {
    if (open?.mode !== 'touch') return;
    return watchOutsidePress(rootId, () => close());
  }, [open?.mode, rootId, close]);

  // Older messages are asked for as the reader comes within half a window of the first one here.
  const wantOlder = olderOnServer !== null && !olderOnServer.loading && held === null && open === null && start === 0 && cap > 0 &&
    ((follow >= 0 && follow < Math.floor(cap / 2)) || messages.length < cap);
  const loadOlder = useLatest(olderOnServer?.onLoad);
  React.useEffect(() => { if (wantOlder) loadOlder.current?.(); }, [wantOlder, messages.length, loadOlder]);

  // The pane keeps the rows it opened with, except older messages loaded above a window that began at the thread's first message.
  React.useEffect(() => {
    if (!open) return;
    const first = index.get(open.messages[0]?.id ?? '');
    const last = index.get(open.messages.at(-1)?.id ?? '');
    if (first === undefined && last === undefined) closed();
    else if (first !== undefined && last !== undefined && open.start === 0 && first > 0) setOpen({ ...open, messages: messages.slice(0, last + 1), anchor: open.anchor + first, start: 0 });
    else if (first !== undefined && first !== open.start) setOpen({ ...open, start: first });
  }, [messages, index, open, closed]);

  const current = activeId ?? centerId;
  /** A tick's length, as the app's (MessageRail.tsx, round 14): from who wrote it and its state, without the relay's green; then the dock at
   *  rest, the tick under the pointer's tone length and its neighbours a little longer. The pointed tick is not lit: it jumped to the lit length
   *  at once (30 Nov 2026: "the ticks expand in one instant"). */
  const tickWidth = (i: number) => {
    const mark = marks[i];
    const pointed = i === pointerTick;
    const length = RAIL_TICK_W[railToneOf(mark.kind, mark.mention, false, pointed) as Exclude<RailTone, 'relay'>];
    const near = pointerTick >= 0 ? Math.abs(i - pointerTick) : Infinity;
    return Math.min(TICK_MAX, length + (near > 0 && near < DOCK_GROWTH.length ? DOCK_GROWTH[near] : 0));
  };
  const selfCount = marks.reduce((n, t) => n + (t.mention === 'self' ? 1 : 0), 0);
  const stackHeight = height + padTop + padBottom;

  const paneEdges = (o: OpenState): { earlier: RailEdgeRow | null; later: RailEdgeRow | null } => {
    const first = index.get(o.messages[0]?.id ?? '') ?? o.start;
    const last = index.get(o.messages.at(-1)?.id ?? '') ?? o.start + o.messages.length - 1;
    const after = messages.length - 1 - last;
    const plural = (n: number, w: string) => `${n} ${w} message${n === 1 ? '' : 's'}`;
    const earlier: RailEdgeRow | null = first > 0
      ? { kind: 'earlier', label: plural(first, 'earlier'), onPress: () => { onJump(messages[first - 1].id); close(); } }
      : olderOnServer ? { kind: 'load', label: olderOnServer.loading ? 'Loading earlier messages…' : 'Load earlier messages', disabled: olderOnServer.loading, onPress: olderOnServer.onLoad } : null;
    const later: RailEdgeRow | null = after > 0 ? { kind: 'later', label: plural(after, 'later'), onPress: () => { onJump(messages[last + 1].id); close(); } } : null;
    return { earlier, later };
  };

  const onStackKey = (e: React.KeyboardEvent) => {
    if (open || !['Enter', ' ', 'ArrowLeft'].includes(e.key)) return;
    e.preventDefault();
    const at = [activeId, centerId, visible?.first ?? null].map(tickOf).find((t) => t >= 0) ?? shown.length - 1;
    openAt(at, 'keyboard');
  };
  const onStackClick = (e: React.MouseEvent) => {
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
    const tick = railHit(y - padTop + sub * RAIL_PITCH, shown.length);
    if (tick < 0) return;
    // A mouse is hovering: a click before the pane opens jumps. No hover means a touch: the tap opens the pane there.
    if (hovering.current) onJump(shown[tick].id);
    else openAt(tick, 'touch');
  };
  const onRootKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'Escape' || !open) return;
    e.preventDefault();
    suppressed.current = hovering.current || overRail.current;
    close(true);
  };

  return (
    <div ref={laneRef} data-slot="message-rail" className={cn('pointer-events-none absolute inset-0', className)}>
      <div id={rootId} role="navigation" aria-label="Conversation map" tabIndex={-1} data-chat-rail="" data-rail-state={open ? (closing ? 'closing' : 'open') : 'rest'}
        className="outline-none"
        onPointerEnter={(e) => {
          if (e.pointerType === 'touch') return;
          overRail.current = true;
          cancelClose();
          if (live.current.closing && live.current.open?.mode === 'pointer' && !suppressed.current) setClosing(false);
          const { stackTop: top, slide: from } = live.current;
          setHeld((h) => h ?? { top, start: from });
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'touch') return;
          overRail.current = false;
          suppressed.current = false;
          setHeld(null);
          if (!live.current.open || live.current.open.mode !== 'pointer') return;
          cancelClose();
          closer.current = setTimeout(() => { closer.current = null; setClosing(true); }, CLOSE_MS);
        }}
        onKeyDown={onRootKey}>
        {drawn ? (
          <div className="pointer-events-auto absolute" style={{ top: stackTop - padTop, right: insetRight, width: STACK_WIDTH, height: stackHeight }}>
            <div ref={stackRef} id={stackId} role="button" tabIndex={0}
              aria-label={`Conversation map: ${shown.length} messages${selfCount ? `, ${selfCount} mention you` : ''}. Enter opens it.`}
              aria-expanded={open !== null}
              data-rail-stack="" data-rail-start={start} data-rail-focus={shown[focusTick]?.id}
              onClick={onStackClick} onKeyDown={onStackKey}
              className="relative cursor-pointer rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/50" style={{ width: STACK_WIDTH, height: stackHeight }}>
              {moreBefore ? <RailMore side="older" /> : null}
              <div className="absolute right-0 left-0 overflow-hidden" style={{ top: padTop, height }} data-rail-ticks="">
                <div className="absolute right-0 left-0" style={{ top: -padTop - sub * RAIL_PITCH, height: stackHeight }}>
                  {shown.map((m, i) => {
                    const mark = marks[i];
                    const tone = TICK_BG[railToneOf(mark.kind, mark.mention, mark.relay, false)];
                    const top = padTop + tickCentre(i, RAIL_PITCH) - 1;
                    // A message to or from another agent: a chevron just past its far (left) end, To pointing away, From into it.
                    const way = mark.kind === 'peer' ? m.peer?.direction : undefined;
                    const head = way ? (
                      <span key={`${m.id}-head`} aria-hidden data-rail-tick-head={way === 'sent' ? 'to' : 'from'}
                        className={cn('pointer-events-none absolute transition-[right] duration-100', tone, open !== null && 'opacity-0')}
                        style={{ top: top + 1 - PEER_HEAD_H / 2, right: TICK_RIGHT + tickWidth(i) + PEER_HEAD_GAP, width: PEER_HEAD_W, height: PEER_HEAD_H, maskImage: PEER_HEAD_MASK[way === 'sent' ? 'to' : 'from'], WebkitMaskImage: PEER_HEAD_MASK[way === 'sent' ? 'to' : 'from'] }} />
                    ) : null;
                    return [head, (
                      <span key={m.id}
                        className={cn('absolute h-0.5 rounded-full transition-[width] duration-100', tone, open !== null && 'opacity-0')}
                        style={{ top, right: TICK_RIGHT, width: tickWidth(i) }}
                        data-rail-tick="" data-rail-msg-id={m.id} data-rail-kind={mark.kind} data-rail-mention={mark.mention ?? undefined}
                        data-rail-relay={mark.relay ? '' : undefined} data-rail-pointed={i === pointerTick ? '' : undefined} data-rail-current={i === focusTick ? '' : undefined} />
                    )];
                  })}
                </div>
              </div>
              {band ? (
                <span id={bandId} aria-hidden className={cn('pointer-events-none absolute rounded-full', TICK_BG.lit, open && !closing && 'opacity-0')}
                  style={{ top: padTop + band.top, right: BAND_RIGHT, width: BAND_W, height: band.height }} data-rail-band="" />
              ) : null}
              {moreAfter ? <RailMore side="newer" /> : null}
            </div>
          </div>
        ) : null}
        {open && drawn ? (
          <div className="pointer-events-auto">
            <RailPane
              messages={open.messages} anchor={open.anchor} anchorY={open.anchorY} pointerY={open.pointerY} mode={open.mode} pitch={RAIL_PITCH}
              lane={lane} insetRight={insetRight} width={Math.max(200, Math.min(360, paneMaxWidth))} read={read} currentUsername={currentUsername}
              current={current} hoveredId={hoveredId} {...paneEdges(open)} reduced={reduced}
              onJump={(id, viaKeyboard) => { onJump(id); if (viaKeyboard || open.mode === 'touch') close(viaKeyboard); }}
              onFocusLeft={() => close()}
              closing={closing} windowAt={slide} onClosed={closed} railId={rootId} bandId={bandId}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** The cue at an end of the stack: three solid dots in a column where there are messages past that end. */
function RailMore({ side }: { side: 'older' | 'newer' }) {
  return (
    <span aria-hidden data-rail-more={side} className={cn('absolute flex flex-col items-end gap-0.5', side === 'older' ? 'top-px' : 'bottom-px')} style={{ right: TICK_RIGHT + 5 }}>
      {[0, 1, 2].map((i) => <span key={i} className="size-0.5 rounded-full bg-muted-foreground" />)}
    </span>
  );
}
