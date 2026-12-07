// One drag for moving things in the kit (3 Dec 2026: "have you implemented the dragging yet for task cards etc.?"): a
// task in the tree, a card between a board's columns, a tab onto another tab. Native drag and drop did none of it well: no touch, the
// browser's grey ghost, nothing making room, no scrolling at the edges, no keys.
//
//   - Pointer events: a mouse or pen drags once it moves 5px; a finger holds still for 300ms first, so a swipe still scrolls.
//   - The card lifts: a copy of it follows the pointer, a step bigger, with the kit's floating shadow; where it was stays, faded.
//   - Where it lands: before or after another, or inside one (a task under a task, a tab onto a tab), or into a column. With `room`, the
//     ones after the slot slide aside on the kit's settle curve and a slot is drawn in the gap; without it (a tree, where rows sit in
//     folding boxes that would cut a slid row off), the caller draws a line or a ring from `over`.
//   - Near the edge of whatever scrolls under the pointer (a column, the board sideways, the page), it scrolls.
//   - Let go, everything moves to its new place from where it was (FLIP). Escape, a cancelled touch, or a refused place: the card goes back.
//   - Keys: the caller starts it (`pickUp`, or the item's key when `keyboard` names one); then the arrows move it along the list and across
//     columns, Space or Enter drops it, Escape puts it back, each step said aloud in a live region.
//   - Reduced motion: no sliding, no lifting; things are simply where they go.
//
// The items and columns are found in the DOM under `root`, by `data-drag-item` and `data-drag-zone` (both set by `item()` and `zone()`).
//
//   const drag = useDragMove({ axis: 'y', room: true, onDrop: (id, to) => move(id, to) });
//   <div ref={drag.root}>
//     <section {...drag.zone('todo')}>{cards.map((c) => <article key={c.id} {...drag.item(c.id)}>…</article>)}</section>
//   </div>
import * as React from 'react';
import { reducedMotion } from './motion';

export type DropPlace = 'before' | 'after' | 'inside';
/** Where a drop goes: before, after or inside the item `id`; or, with `zone` and no item to go by (an empty column), into that zone. */
export interface DropTarget { id: string; place: DropPlace; zone?: string }

export interface DragMoveOptions {
  /** The list's direction: 'y' a column or a tree, 'x' a row of tabs. */
  axis?: 'x' | 'y';
  /** The ones after the slot slide aside to make room for it (a board, tabs); off, the caller draws `over` itself (a tree). */
  room?: boolean;
  /** May it be picked up: true, or why not (the page is sorted otherwise, say); why not is passed to `onRefuse` and nothing lifts. */
  canStart?(id: string): true | string;
  /** May it go there: true; false for nowhere (quietly: back where it came from, say); or why not (shown on the slot, said aloud, and
   *  passed to `onRefuse` if let go there). */
  canDrop?(id: string, to: DropTarget): boolean | string;
  onDrop(id: string, to: DropTarget): void;
  onRefuse?(why: string): void;
  /** Its name, said aloud ("Fix login, before Write docs"); an item's or a zone's aria-label or text when not given. */
  label?(id: string): string;
  /** The key on a focused item that picks it up for the arrows (`(e) => e.key === 'm'`); none when not given: the caller calls `pickUp`. */
  keyboard?(e: React.KeyboardEvent): boolean;
  /** How long a finger holds before it drags, ms. */
  hold?: number;
}

/** What an item spreads to be dragged (`item()`). */
export interface DragItemProps {
  'data-drag-item': string;
  'data-drag-accepts': string;
  onPointerDown?: (e: React.PointerEvent<HTMLElement>) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLElement>) => void;
  onDragStart: (e: React.DragEvent) => void;
}

export interface DragMoveState {
  /** What is being moved. */
  id: string;
  /** Where it would go now. */
  over: DropTarget | null;
  /** Why it may not go there, when it may not. */
  refused: string | null;
  /** Moved by keys. */
  keys: boolean;
}

const MOUSE_SLOP = 5;
const TOUCH_SLOP = 8;
const HOLD_MS = 300;
const EDGE = 56;
const MAX_SCROLL = 18;
const ITEM = '[data-drag-item]';
const ZONE = '[data-drag-zone]';

type Box = { left: number; top: number; width: number; height: number };
interface Session {
  id: string;
  source: HTMLElement;
  start: Box;
  /** The pointer's offset in the card, and where it is now. */
  grab: { x: number; y: number };
  at: { x: number; y: number };
  ghost: HTMLElement | null;
  slot: HTMLElement | null;
  live: HTMLElement | null;
  over: DropTarget | null;
  refused: string | null;
  keys: boolean;
  shifted: Map<HTMLElement, number>;
  frame: number;
  cleanup: Array<() => void>;
}

const idOf = (el: Element) => el.getAttribute('data-drag-item')!;
const zoneOf = (el: Element) => el.closest<HTMLElement>(ZONE);
const accepts = (el: Element): DropPlace[] => (el.getAttribute('data-drag-accepts') ?? 'before after').split(' ').filter(Boolean) as DropPlace[];
const same = (a: DropTarget | null, b: DropTarget | null) => a === b || (!!a && !!b && a.id === b.id && a.place === b.place && a.zone === b.zone);
const esc = (s: string) => (typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(s) : s.replace(/["\\]/g, '\\$&'));

/** Where it sits with the slide taken off (its slide is ours, read from its style mid-transition). */
function layoutBox(el: HTMLElement): Box {
  const r = el.getBoundingClientRect();
  let dx = 0, dy = 0;
  const t = typeof getComputedStyle === 'function' ? getComputedStyle(el).transform : '';
  if (t && t !== 'none' && typeof DOMMatrix !== 'undefined') { const m = new DOMMatrix(t); dx = m.e; dy = m.f; }
  return { left: r.left - dx, top: r.top - dy, width: r.width, height: r.height };
}

/** Drawn and reachable: not in a folded box (a closed subtree is inert, its rows no size), so nothing hidden is a place to land. */
function shown(el: HTMLElement) {
  if (el.closest('[inert], [hidden]')) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

/** The space between two items of a list (its gap), along the axis. */
function gapOf(el: HTMLElement, axis: 'x' | 'y') {
  const p = el.parentElement;
  if (!p || typeof getComputedStyle !== 'function') return 0;
  const s = getComputedStyle(p);
  return parseFloat(axis === 'y' ? s.rowGap : s.columnGap) || 0;
}

export function useDragMove(options: DragMoveOptions) {
  const opts = React.useRef(options);
  opts.current = options;
  const rootRef = React.useRef<HTMLElement | null>(null);
  const session = React.useRef<Session | null>(null);
  const [state, setState] = React.useState<DragMoveState | null>(null);

  const axis = () => opts.current.axis ?? 'y';
  const name = (id: string, zone = false) => {
    if (opts.current.label) return opts.current.label(id);
    const el = rootRef.current?.querySelector(zone ? `[data-drag-zone="${esc(id)}"]` : `[data-drag-item="${esc(id)}"]`);
    return (el?.getAttribute('aria-label') ?? el?.textContent ?? id).trim().slice(0, 60);
  };
  const say = (text: string, s = session.current) => { if (s?.live) s.live.textContent = text; };
  const words = (s: Session, to: DropTarget | null, refused: string | null) => {
    if (!to) return `${name(s.id)}: nowhere to go`;
    const where = to.zone && to.place === 'inside' && to.id === to.zone ? `into ${name(to.id, true)}` : `${to.place === 'inside' ? 'into' : to.place} ${name(to.id)}`;
    return `${name(s.id)}, ${where}${refused ? `: ${refused}` : ''}`;
  };

  /** Every item under the root, the one held left out, in the order they are drawn. */
  const items = (s: Session) => Array.from(rootRef.current?.querySelectorAll<HTMLElement>(ITEM) ?? []).filter((el) => el !== s.source && !s.source.contains(el) && shown(el));
  const zones = () => Array.from(rootRef.current?.querySelectorAll<HTMLElement>(ZONE) ?? []);
  /** The items of one zone (or of the root, with no zones) a drop can go by, nested zones' left out (an item that takes no place is
   *  only ever dragged: a card whose column is all that counts). */
  const inZone = (s: Session, zone: HTMLElement | null) => items(s).filter((el) => zoneOf(el) === zone && accepts(el).length > 0);

  /** Where a drop at (x, y) goes. */
  const targetAt = (s: Session, x: number, y: number): DropTarget | null => {
    const ax = axis();
    const zs = zones();
    let zone: HTMLElement | null = null;
    if (zs.length) {
      // the innermost zone under the point
      for (const z of zs) { const b = z.getBoundingClientRect(); if (x >= b.left && x <= b.left + b.width && y >= b.top && y <= b.top + b.height && (!zone || zone.contains(z))) zone = z; }
      if (!zone) return null;
    } else {
      const b = rootRef.current?.getBoundingClientRect();
      if (!b || x < b.left || x > b.left + b.width || y < b.top || y > b.top + b.height) return null;
    }
    const list = inZone(s, zone);
    const zid = zone?.getAttribute('data-drag-zone') ?? undefined;
    if (!list.length) return zid ? { id: zid, place: 'inside', zone: zid } : null;
    const p = ax === 'y' ? y : x;
    for (let i = 0; i < list.length; i++) {
      const b = layoutBox(list[i]);
      const lo = ax === 'y' ? b.top : b.left, size = ax === 'y' ? b.height : b.width;
      if (p < lo) return { id: idOf(list[i]), place: 'before', zone: zid };
      if (p <= lo + size) {
        const f = (p - lo) / Math.max(1, size);
        const can = accepts(list[i]);
        const place: DropPlace = can.includes('inside') ? (f < 0.28 ? 'before' : f > 0.72 ? 'after' : 'inside') : f < 0.5 ? 'before' : 'after';
        // a place it does not take falls to the nearest it does
        return { id: idOf(list[i]), place: can.includes(place) ? place : f < 0.5 ? 'before' : 'after', zone: zid };
      }
    }
    return { id: idOf(list[list.length - 1]), place: 'after', zone: zid };
  };

  /** What the keys step through in a zone: before each item, into it where it takes that, and after the last. */
  const stops = (s: Session, zone: HTMLElement | null): DropTarget[] => {
    const list = inZone(s, zone);
    const zid = zone?.getAttribute('data-drag-zone') ?? undefined;
    if (!list.length) return zid ? [{ id: zid, place: 'inside', zone: zid }] : [];
    const out: DropTarget[] = [];
    for (const el of list) {
      out.push({ id: idOf(el), place: 'before', zone: zid });
      if (accepts(el).includes('inside')) out.push({ id: idOf(el), place: 'inside', zone: zid });
    }
    out.push({ id: idOf(list[list.length - 1]), place: 'after', zone: zid });
    return out;
  };

  const motion = () => !reducedMotion();
  const SLIDE = 'transform var(--dur-out, 200ms) var(--ease-settle, ease-out)';

  /** The others make room: those from the slot on slide by the held card's size (and the list's gap). */
  const makeRoom = (s: Session, to: DropTarget | null, refused: string | null) => {
    const next = new Map<HTMLElement, number>();
    if (opts.current.room && to && !refused && to.place !== 'inside') {
      const ax = axis();
      const target = rootRef.current?.querySelector<HTMLElement>(`[data-drag-item="${esc(to.id)}"]`);
      const zone = target ? zoneOf(target) : null;
      const list = target ? inZone(s, zone) : [];
      const from = list.findIndex((el) => el === target) + (to.place === 'after' ? 1 : 0);
      const by = (ax === 'y' ? s.start.height : s.start.width) + gapOf(target ?? s.source, ax);
      list.slice(Math.max(0, from)).forEach((el) => next.set(el, by));
    }
    for (const [el] of s.shifted) if (!next.has(el)) { el.style.transform = ''; }
    for (const [el, by] of next) {
      if (s.shifted.get(el) === by) continue;
      el.style.transition = motion() ? SLIDE : '';
      el.style.transform = axis() === 'y' ? `translateY(${by}px)` : `translateX(${by}px)`;
    }
    s.shifted = next;
    drawSlot(s, to, refused);
  };

  /** The slot in the gap the others made, drawn over the page where the card will land; red where it may not. */
  const drawSlot = (s: Session, to: DropTarget | null, refused: string | null) => {
    if (!opts.current.room || !s.slot) return;
    const box = to ? slotBox(s, to) : null;
    if (!box) { s.slot.style.opacity = '0'; return; }
    Object.assign(s.slot.style, { opacity: '1', left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    if (refused) s.slot.dataset.refused = ''; else delete s.slot.dataset.refused;
  };
  /** Where the card would sit: in the gap before the slot's first shifted one, or at the end of its list, or at the top of an empty zone. */
  const slotBox = (s: Session, to: DropTarget): Box | null => {
    const ax = axis();
    const w = s.start.width, h = s.start.height;
    const el = rootRef.current?.querySelector<HTMLElement>(to.place === 'inside' && to.zone === to.id ? `[data-drag-zone="${esc(to.id)}"]` : `[data-drag-item="${esc(to.id)}"]`);
    if (!el) return null;
    const b = layoutBox(el);
    if (to.place === 'inside' && to.zone === to.id) {
      // into a column: after its last card, or, empty, at the top of its list (after its heading)
      const cards = Array.from(el.querySelectorAll<HTMLElement>(ITEM)).filter((c) => c !== s.source && zoneOf(c) === el);
      const last = cards[cards.length - 1];
      if (last) { const lb = layoutBox(last); return { left: lb.left, top: lb.top + lb.height + gapOf(last, 'y'), width: lb.width, height: h }; }
      const head = el.querySelector<HTMLElement>('[data-drag-zone-head]');
      const top = head ? head.getBoundingClientRect().bottom + gapOf(head, 'y') : b.top + 8;
      return { left: b.left + 6, top, width: b.width - 12, height: h };
    }
    if (to.place === 'inside') return { left: b.left, top: b.top, width: b.width, height: b.height };
    const gap = gapOf(el, ax);
    if (ax === 'y') return { left: b.left, top: to.place === 'before' ? b.top : b.top + b.height + gap, width: b.width, height: h };
    return { left: to.place === 'before' ? b.left : b.left + b.width + gap, top: b.top, width: w, height: b.height };
  };

  /** The card follows the pointer (or, by keys, sits over its slot). */
  const placeGhost = (s: Session) => {
    if (!s.ghost) return;
    let x: number, y: number;
    if (s.keys) {
      const box = s.over ? slotBox(s, s.over) : null;
      x = (box ? box.left + (s.over?.place === 'inside' && s.over.zone !== s.over.id ? 16 : 0) : s.start.left) - s.start.left;
      y = (box ? box.top + (s.over?.place === 'inside' && s.over.zone !== s.over.id ? 10 : 0) : s.start.top) - s.start.top;
    } else {
      x = s.at.x - s.grab.x - s.start.left;
      y = s.at.y - s.grab.y - s.start.top;
    }
    s.ghost.style.transform = `translate(${x}px, ${y}px)${motion() ? ' scale(1.02)' : ''}`;
  };

  /** Where it goes now: checked, shown and said. */
  const aim = (s: Session, to: DropTarget | null) => {
    if (to && to.id === s.id) to = null;
    let verdict = to ? opts.current.canDrop?.(s.id, to) ?? true : true;
    if (verdict === false) { to = null; verdict = true; }
    const refused = verdict === true ? null : verdict;
    const changed = !same(s.over, to) || s.refused !== refused;
    s.over = to;
    s.refused = refused;
    if (s.ghost) { if (refused) s.ghost.dataset.refused = ''; else delete s.ghost.dataset.refused; s.ghost.style.cursor = refused ? 'not-allowed' : 'grabbing'; }
    if (changed) {
      makeRoom(s, to, refused);
      setState({ id: s.id, over: to, refused, keys: s.keys });
      if (s.keys) say(words(s, to, refused));
    } else drawSlot(s, to, refused);
    placeGhost(s);
  };

  /** Scrolls whatever scrolls under the pointer when it is near that box's edge; true while it does. */
  const autoScroll = (s: Session) => {
    if (s.keys || typeof document.elementFromPoint !== 'function') return false;
    const { x, y } = s.at;
    let el: Element | null = document.elementFromPoint(x, y);
    let moved = false;
    const did = { x: false, y: false };
    while (el && !(did.x && did.y)) {
      const st = getComputedStyle(el);
      const root = el === document.scrollingElement;
      const b = root ? { left: 0, top: 0, width: innerWidth, height: innerHeight } : el.getBoundingClientRect();
      for (const a of ['x', 'y'] as const) {
        if (did[a]) continue;
        const scrolls = root || /(auto|scroll)/.test(a === 'y' ? st.overflowY : st.overflowX);
        const room = a === 'y' ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth;
        if (!scrolls || room <= 1) continue;
        const p = a === 'y' ? y - b.top : x - b.left, size = a === 'y' ? b.height : b.width;
        const near = Math.min(EDGE, size / 4);
        const by = p < near ? -Math.ceil(((near - p) / near) * MAX_SCROLL) : p > size - near ? Math.ceil(((p - (size - near)) / near) * MAX_SCROLL) : 0;
        if (!by) continue;
        const before = a === 'y' ? el.scrollTop : el.scrollLeft;
        if (a === 'y') el.scrollTop += by; else el.scrollLeft += by;
        if ((a === 'y' ? el.scrollTop : el.scrollLeft) !== before) { did[a] = true; moved = true; }
      }
      el = el.parentElement ?? (el !== document.scrollingElement ? document.scrollingElement : null);
    }
    return moved;
  };

  const tick = () => {
    const s = session.current;
    if (!s) return;
    if (autoScroll(s)) aim(s, targetAt(s, s.at.x, s.at.y));
    s.frame = requestAnimationFrame(tick);
  };

  /** Lifts it: the copy that follows, the slot, the live region; where it was fades. */
  const lift = (source: HTMLElement, id: string, at: { x: number; y: number }, keys: boolean): Session | null => {
    const can = opts.current.canStart?.(id) ?? true;
    if (can !== true) { opts.current.onRefuse?.(can); return null; }
    const r = source.getBoundingClientRect();
    const start = { left: r.left, top: r.top, width: r.width, height: r.height };
    const s: Session = { id, source, start, grab: { x: at.x - r.left, y: at.y - r.top }, at, ghost: null, slot: null, live: null, over: null, refused: null, keys, shifted: new Map(), frame: 0, cleanup: [] };
    const ghost = source.cloneNode(true) as HTMLElement;
    ghost.removeAttribute('id');
    ghost.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
    ghost.removeAttribute('data-drag-item');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.setAttribute('inert', '');
    ghost.dataset.slot = 'drag-ghost';
    Object.assign(ghost.style, {
      position: 'fixed', left: `${start.left}px`, top: `${start.top}px`, width: `${start.width}px`, height: `${start.height}px`, margin: '0',
      zIndex: '70', pointerEvents: 'none', boxShadow: 'var(--float-high)', background: getComputedStyle(source).backgroundColor === 'rgba(0, 0, 0, 0)' ? 'var(--background)' : '',
      transition: motion() ? 'transform var(--dur-in, 120ms) var(--ease-settle, ease-out), box-shadow var(--dur-in, 120ms)' : '',
      cursor: 'grabbing', borderRadius: getComputedStyle(source).borderRadius,
    });
    document.body.appendChild(ghost);
    s.ghost = ghost;
    if (opts.current.room) {
      const slot = document.createElement('div');
      slot.dataset.slot = 'drag-slot';
      slot.setAttribute('aria-hidden', 'true');
      slot.className = 'pointer-events-none fixed z-[65] rounded-lg border-2 border-dashed border-info-line bg-info-soft opacity-0 transition-[opacity,top,left] duration-(--dur-quick) ease-(--ease-settle) data-[refused]:border-bad-line data-[refused]:bg-bad-soft motion-reduce:transition-none';
      document.body.appendChild(slot);
      s.slot = slot;
    }
    const live = document.createElement('div');
    live.setAttribute('role', 'status');
    live.setAttribute('aria-live', 'assertive');
    live.dataset.slot = 'drag-live';
    live.className = 'sr-only';
    document.body.appendChild(live);
    s.live = live;
    source.dataset.dragging = '';
    source.style.transition = motion() ? 'opacity var(--dur-quick, 150ms)' : '';
    source.style.opacity = '0.35';
    const sel = document.body.style.userSelect;
    document.body.style.userSelect = 'none';
    s.cleanup.push(() => { document.body.style.userSelect = sel; });
    window.getSelection?.()?.removeAllRanges();
    session.current = s;
    if (keys) say(`Picked up ${name(id)}. The arrow keys move it, Space or Enter drops it, Escape puts it back.`);
    return s;
  };

  /** Ends it: everything to its place (FLIP from where it was seen); the copy, slot and live region go. */
  const land = (s: Session, drop: boolean) => {
    cancelAnimationFrame(s.frame);
    s.cleanup.forEach((f) => f());
    session.current = null;
    const go = drop && s.over && !s.refused ? s.over : null;
    if (drop && s.refused) opts.current.onRefuse?.(s.refused);
    const ghostBox = s.ghost?.getBoundingClientRect();
    const finish = () => { s.ghost?.remove(); s.slot?.remove(); setTimeout(() => s.live?.remove(), 1500); };
    const unfade = (el: HTMLElement) => { delete el.dataset.dragging; el.style.opacity = ''; el.style.transition = ''; };
    if (!go) {
      // back where it was: the copy glides home, the others close the slot
      for (const [el] of s.shifted) { el.style.transition = motion() ? SLIDE : ''; el.style.transform = ''; }
      say(`${name(s.id)}: put back`, s);
      setState(null);
      if (s.ghost && motion()) {
        s.ghost.style.transition = SLIDE;
        s.ghost.style.transform = 'translate(0px, 0px)';
        if (s.slot) s.slot.style.opacity = '0';
        let done = false;
        const end = () => { if (done) return; done = true; unfade(s.source); finish(); };
        s.ghost.addEventListener('transitionend', end, { once: true });
        setTimeout(end, 320);
      } else { unfade(s.source); finish(); }
      return;
    }
    // FLIP: where each is seen now, then the move, then each from there to its new place
    const seen = new Map<string, DOMRect>();
    rootRef.current?.querySelectorAll<HTMLElement>(ITEM).forEach((el) => seen.set(idOf(el), el.getBoundingClientRect()));
    if (ghostBox) seen.set(s.id, ghostBox);
    for (const [el] of s.shifted) { el.style.transition = ''; el.style.transform = ''; }
    unfade(s.source);
    finish();
    say(`${name(s.id)} dropped ${words(s, go, null).replace(`${name(s.id)}, `, '')}`, s);
    setState(null);
    opts.current.onDrop(s.id, go);
    if (!motion()) return;
    requestAnimationFrame(() => {
      const moved: HTMLElement[] = [];
      rootRef.current?.querySelectorAll<HTMLElement>(ITEM).forEach((el) => {
        const was = seen.get(idOf(el));
        if (!was) return;
        const now = el.getBoundingClientRect();
        const dx = was.left - now.left, dy = was.top - now.top;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        el.style.transition = '';
        el.style.transform = `translate(${dx}px, ${dy}px)`;
        moved.push(el);
      });
      if (!moved.length) return;
      void moved[0].offsetWidth;
      for (const el of moved) {
        el.style.transition = SLIDE;
        el.style.transform = '';
        el.addEventListener('transitionend', () => { el.style.transition = ''; }, { once: true });
      }
    });
  };

  // ---------------------------------------------------------------- pointer

  const onPointerDown = (id: string) => (down: React.PointerEvent<HTMLElement>) => {
    if (session.current || (down.pointerType === 'mouse' && down.button !== 0)) return;
    const t = down.target as HTMLElement;
    if (t.closest('input, textarea, select, [contenteditable=true], [data-no-drag]')) return;
    const source = down.currentTarget;
    const pid = down.pointerId;
    const touch = down.pointerType === 'touch';
    const from = { x: down.clientX, y: down.clientY };
    let s: Session | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const quiet = (e: Event) => e.preventDefault();
    const noScroll = (e: Event) => { if (s) e.preventDefault(); };
    // only the browser's own click (one the code sends, a test's, is let through)
    const swallow = (e: Event) => { if (!e.isTrusted) return; e.preventDefault(); e.stopPropagation(); };
    const begin = (x: number, y: number) => {
      s = lift(source, id, { x, y }, false);
      if (!s) return stop();
      s.cleanup.push(stop);
      try { source.setPointerCapture(pid); } catch { /* gone */ }
      if (touch) {
        window.addEventListener('touchmove', noScroll, { passive: false });
        source.addEventListener('touchmove', noScroll, { passive: false });
      }
      // the click a drag ends with is not a press on the card
      window.addEventListener('click', swallow, true);
      s.cleanup.push(() => setTimeout(() => window.removeEventListener('click', swallow, true), 0));
      aim(s, targetAt(s, x, y));
      s.frame = requestAnimationFrame(tick);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pid) return;
      if (!s) {
        const d = Math.hypot(e.clientX - from.x, e.clientY - from.y);
        if (touch) { if (d > TOUCH_SLOP) stop(); return; }
        if (d > MOUSE_SLOP) begin(e.clientX, e.clientY);
        return;
      }
      e.preventDefault();
      s.at = { x: e.clientX, y: e.clientY };
      aim(s, targetAt(s, e.clientX, e.clientY));
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pid) return;
      const held = s;
      stop();
      if (held) land(held, e.type === 'pointerup');
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !s) return;
      e.preventDefault(); e.stopPropagation();
      const held = s;
      stop();
      land(held, false);
    };
    function stop() {
      if (timer) clearTimeout(timer);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('touchmove', noScroll);
      source.removeEventListener('touchmove', noScroll);
      window.removeEventListener('contextmenu', quiet, true);
      document.removeEventListener('selectstart', quiet, true);
      try { if (source.hasPointerCapture?.(pid)) source.releasePointerCapture(pid); } catch { /* ignore */ }
    }
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('keydown', key, true);
    if (touch) {
      // held still, a finger drags; no long-press menu or text selection takes it first
      window.addEventListener('contextmenu', quiet, true);
      document.addEventListener('selectstart', quiet, true);
      timer = setTimeout(() => begin(from.x, from.y), opts.current.hold ?? HOLD_MS);
    }
  };

  // ---------------------------------------------------------------- keys

  /** Picks `id` up for the arrow keys (from a menu's Move, say). */
  const pickUp = (id: string) => {
    if (session.current) return;
    const source = rootRef.current?.querySelector<HTMLElement>(`[data-drag-item="${esc(id)}"]`);
    if (!source) return;
    const r = source.getBoundingClientRect();
    const s = lift(source, id, { x: r.left + r.width / 2, y: r.top + r.height / 2 }, true);
    if (!s) return;
    const zone = zoneOf(source);
    const list = inZone(s, zone);
    // it starts where it is: before the one after it, or after the one before it
    const all = Array.from(rootRef.current?.querySelectorAll<HTMLElement>(ITEM) ?? []).filter((el) => zoneOf(el) === zone);
    const i = all.indexOf(source);
    const next = all.slice(i + 1).find((el) => list.includes(el));
    const prev = all.slice(0, i).reverse().find((el) => list.includes(el));
    const zid = zone?.getAttribute('data-drag-zone') ?? undefined;
    const here: DropTarget | null = next ? { id: idOf(next), place: 'before', zone: zid } : prev ? { id: idOf(prev), place: 'after', zone: zid } : zid ? { id: zid, place: 'inside', zone: zid } : null;
    s.over = null;
    aim(s, here);
    const keys = (e: KeyboardEvent) => {
      const cur = session.current;
      if (!cur || cur !== s) return;
      const ax = axis();
      const along = ax === 'y' ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight'];
      const across = ax === 'y' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
      if (e.type === 'keyup') { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); } return; }
      if (e.key === 'Escape' || e.key === 'Tab') { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); } done(false); return; }
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); done(true); return; }
      const z = cur.over?.zone ? rootRef.current?.querySelector<HTMLElement>(`[data-drag-zone="${esc(cur.over.zone)}"]`) ?? null : zone;
      if (along.includes(e.key)) {
        e.preventDefault(); e.stopPropagation();
        const list2 = stops(cur, z);
        const at = list2.findIndex((t) => same(t, cur.over));
        const to = list2[Math.max(0, Math.min(list2.length - 1, (at < 0 ? 0 : at) + (e.key === along[0] ? -1 : 1)))];
        aim(cur, to ?? cur.over);
      } else if (across.includes(e.key)) {
        e.preventDefault(); e.stopPropagation();
        const zs = zones().filter((x) => !cur.source.contains(x));
        const j = z ? zs.indexOf(z) : -1;
        const nz = zs[j + (e.key === across[0] ? -1 : 1)];
        if (!nz) return;
        const here2 = stops(cur, z);
        const k = Math.max(0, here2.findIndex((t) => same(t, cur.over)));
        const there = stops(cur, nz);
        aim(cur, there[Math.min(there.length - 1, k)] ?? null);
      }
    };
    const done = (drop: boolean) => {
      window.removeEventListener('keydown', keys, true);
      window.removeEventListener('keyup', keys, true);
      const held = session.current;
      if (held) land(held, drop);
      source.focus?.();
    };
    window.addEventListener('keydown', keys, true);
    window.addEventListener('keyup', keys, true);
    s.cleanup.push(() => { window.removeEventListener('keydown', keys, true); window.removeEventListener('keyup', keys, true); });
  };

  // let go of anything held when it goes away
  React.useEffect(() => () => { const s = session.current; if (s) land(s, false); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const item = (id: string | number, o: { accepts?: DropPlace[]; disabled?: boolean } = {}): DragItemProps => {
    const key = String(id);
    return {
      'data-drag-item': key,
      'data-drag-accepts': (o.accepts ?? ['before', 'after']).join(' '),
      onPointerDown: o.disabled ? undefined : onPointerDown(key),
      onKeyDown: o.disabled || !opts.current.keyboard ? undefined : (e: React.KeyboardEvent<HTMLElement>) => {
        if (session.current || !opts.current.keyboard!(e)) return;
        e.preventDefault();
        e.stopPropagation();
        pickUp(key);
      },
      // the browser's own drag (a link's, an image's) would take the pointer away
      onDragStart: (e: React.DragEvent) => e.preventDefault(),
    };
  };
  const zone = (id: string) => ({ 'data-drag-zone': id });
  const root = React.useCallback((el: HTMLElement | null) => { rootRef.current = el; }, []);

  return { root, item, zone, pickUp, state, over: state?.over ?? null };
}
