// Motion: springs and gestures, for everything in the library that moves.
//
// The rule: a motion has no fixed length. It is a spring with a value, a velocity
// and a target, so it can be stopped, grabbed or sent somewhere else at any point and carries on
// from where it is, as fast as it was going. A gesture hands over its own speed: let go of a sheet
// mid-flick and it keeps that speed, and how far a flick would carry decides where it lands.
//
//   const s = new Spring(0, (v) => el.style.setProperty('--p', String(v)));
//   s.to(1);                        // springs to 1
//   s.set(0.4);                     // a finger holds it at 0.4 (it stops there)
//   s.to(0, { velocity: -3 });      // let go, moving back at 3 units a second
//
// Under prefers-reduced-motion a spring jumps straight to its target.
import * as React from 'react';

export interface SpringConfig {
  /** Pull toward the target: higher is snappier. */
  stiffness: number;
  /** Friction: at 2·sqrt(stiffness) nothing overshoots; below it, a little does. */
  damping: number;
  /** Close enough to stop, in the value's own units. */
  precision?: number;
}

/** A critically damped spring (it never overshoots) that is 96% of the way there by `ms`. */
export function springFor(ms: number): SpringConfig {
  const w = 5000 / ms;
  return { stiffness: w * w, damping: 2 * w };
}

const pair = (into: number, out: number) => ({ in: springFor(into), out: springFor(out), ms: { in: into, out } });
export type Motion = { in: SpringConfig; out: SpringConfig };

/** In fast, out slower, tuned per control (29 Nov 2026): what answers a click (opening, coming
 *  in, moving to the press) takes `in`; what goes away or settles back takes `out`, longer, so the eye
 *  can follow where it went. Milliseconds to 96% there. The CSS has the same, per control (styles.css,
 *  "Timing per control"). */
export const MOTION = {
  /** A menu, select or popover: its box growing out of its trigger, and back into it. */
  pop: pair(170, 240),
  /** A tooltip fading in beside what it names. */
  tooltip: pair(130, 180),
  /** A dialog or a sheet. */
  overlay: pair(210, 270),
  /** A height opening in place: an accordion panel, a sidebar chapter. */
  open: pair(200, 260),
  /** A switch's knob: each way answers a click. */
  knob: pair(160, 160),
  /** A tabs or segmented line: its edge toward the press leads, the other trails. */
  track: pair(150, 260),
  /** A row of a list moving or coming in; one leaving. */
  row: pair(180, 240),
  /** A notification coming in; going. */
  notice: pair(230, 300),
  /** A box taking a new height for what came (a list's items arriving). */
  size: pair(180, 240),
};

/** The library's springs for what is not in MOTION: a drag let go, a width following its text. */
export const SPRINGS = {
  /** Things that move into place: sheets, dialogs, indicators. No overshoot; at rest in 220 ms. */
  settle: { stiffness: 1500, damping: 76 },
  /** Small things appearing: a dot, a badge, a menu. A crisp landing (1.4% over), not a wobble; 210 ms. */
  pop: { stiffness: 1700, damping: 66 },
  /** Big things: a height opening, a pane. No overshoot; 270 ms. */
  gentle: { stiffness: 900, damping: 58 },
} satisfies Record<string, SpringConfig>;

export const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const STEP = 1 / 240;

/** One step of a damped spring; exported for tests. */
export function stepSpring(value: number, velocity: number, target: number, config: SpringConfig, dt: number): [number, number] {
  let x = value, v = velocity;
  for (let t = 0; t < dt; t += STEP) {
    const h = Math.min(STEP, dt - t);
    const a = -config.stiffness * (x - target) - config.damping * v;
    v += a * h;
    x += v * h;
  }
  return [x, v];
}

export class Spring {
  value: number;
  velocity = 0;
  target: number;
  /** A finger has it (`set`), until the next `to`. */
  held = false;
  config: SpringConfig;
  private frame = 0;
  private last = 0;
  private rest: (() => void)[] = [];

  constructor(value: number, private onChange: (value: number) => void, config: SpringConfig = SPRINGS.settle) {
    this.value = value;
    this.target = value;
    this.config = config;
  }

  get moving() { return this.frame !== 0; }

  /** Springs to `target`, from where it is now; `velocity` (units a second) replaces its own.
   *  With reduced motion it jumps there, unless `gesture`: the end of a move the reader's own finger
   *  started (a swipe let go mid-way), which carries on at their speed instead of cutting (16 Nov). */
  to(target: number, options: { velocity?: number; config?: SpringConfig; gesture?: boolean } = {}) {
    this.target = target;
    this.held = false;
    if (options.config) this.config = options.config;
    if (options.velocity !== undefined) this.velocity = options.velocity;
    if ((reducedMotion() && !options.gesture) || typeof requestAnimationFrame === 'undefined') { this.jump(target); return this; }
    if (!this.frame) { this.last = performance.now(); this.frame = requestAnimationFrame(this.tick); }
    return this;
  }

  /** Holds it at `value` (a finger has it): no motion until the next `to`. */
  set(value: number) {
    this.halt();
    this.held = true;
    this.velocity = 0;
    this.value = value;
    this.onChange(value);
  }

  /** At `value` at once, at rest. */
  jump(value: number) {
    this.target = value;
    this.set(value);
    this.held = false;
    this.settled();
  }

  /** Stops where it is. */
  stop() { this.halt(); this.velocity = 0; }

  /** Calls `fn` once it next comes to rest. */
  onRest(fn: () => void) { this.rest.push(fn); }

  private halt() { if (this.frame) cancelAnimationFrame(this.frame); this.frame = 0; }

  private settled() { const fns = this.rest; this.rest = []; fns.forEach((fn) => fn()); }

  private tick = (now: number) => {
    // A hidden tab hands back a long gap: take it in one bounded go, not a jump.
    const dt = Math.min((now - this.last) / 1000, 1 / 20);
    this.last = now;
    [this.value, this.velocity] = stepSpring(this.value, this.velocity, this.target, this.config, dt);
    const precision = this.config.precision ?? 0.001;
    if (Math.abs(this.value - this.target) < precision && Math.abs(this.velocity) < precision * 10) {
      this.frame = 0;
      this.value = this.target;
      this.velocity = 0;
      this.onChange(this.value);
      this.settled();
      return;
    }
    this.onChange(this.value);
    this.frame = requestAnimationFrame(this.tick);
  };
}

/** A spring owned by a component: stopped when it unmounts. `onChange` may change between renders. */
export function useSpring(initial: number, onChange: (value: number) => void, config?: SpringConfig) {
  const change = React.useRef(onChange);
  change.current = onChange;
  const [spring] = React.useState(() => new Spring(initial, (v) => change.current(v), config));
  React.useEffect(() => () => spring.stop(), [spring]);
  return spring;
}

// ---------------------------------------------------------------------------------------- gestures

/** The speed of a pointer, from its last few positions (units a second). */
export class VelocityTracker {
  private samples: { t: number; x: number }[] = [];
  add(x: number, t = performance.now()) {
    this.samples.push({ t, x });
    while (this.samples.length > 2 && t - this.samples[0].t > 100) this.samples.shift();
  }
  velocity() {
    const s = this.samples;
    if (s.length < 2) return 0;
    const first = s[0], last = s[s.length - 1];
    const dt = (last.t - first.t) / 1000;
    // Under a frame's worth of samples says nothing about speed (events that arrived together).
    return dt >= 0.012 ? (last.x - first.x) / dt : 0;
  }
  reset() { this.samples = []; }
}

/** Where a flick moving at `velocity` would come to rest, decelerating as a scroll does. */
export function project(position: number, velocity: number, deceleration = 0.998) {
  return position + (velocity / 1000) * deceleration / (1 - deceleration);
}

/** The snap point nearest where a flick would land. */
export function landing(position: number, velocity: number, snaps: number[]) {
  const end = project(position, velocity);
  return snaps.reduce((best, s) => (Math.abs(s - end) < Math.abs(best - end) ? s : best), snaps[0]);
}

export interface DragOptions {
  axis: 'x' | 'y';
  /** Pixels along the axis before it counts as a drag (a tap below that). */
  threshold?: number;
  /** A drag began: return false to leave this one alone (say, the wrong direction). */
  onStart?(e: PointerEvent): boolean | void;
  /** Moved: how far along the axis since the press, in pixels. */
  onMove(offset: number, e: PointerEvent): void;
  /** Let go: the offset and the speed along the axis, in pixels a second. */
  onEnd(offset: number, velocity: number): void;
  /** Elements a press inside does not drag. */
  ignore?: string;
}

/**
 * Drags along one axis, starting only when the pointer moves more along that axis than across it
 * (so a page still scrolls the other way). Spread the result onto the element; give it the
 * touch-action that leaves the other axis to the browser (`pan-y` for a sideways drag).
 */
export function useDrag(options: DragOptions) {
  const opts = React.useRef(options);
  opts.current = options;
  const onPointerDown = React.useCallback((down: React.PointerEvent<HTMLElement>) => {
    const { ignore = 'input, textarea, select, [data-no-drag]', threshold = 6 } = opts.current;
    if (down.button !== 0 || (down.target as Element).closest(ignore)) return;
    const el = down.currentTarget;
    const id = down.pointerId;
    const start = { x: down.clientX, y: down.clientY };
    const tracker = new VelocityTracker();
    let state: 'pending' | 'dragging' | 'ignored' = 'pending';
    const along = (e: PointerEvent) => (opts.current.axis === 'x' ? e.clientX - start.x : e.clientY - start.y);
    const across = (e: PointerEvent) => (opts.current.axis === 'x' ? e.clientY - start.y : e.clientX - start.x);
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      if (state === 'pending') {
        const a = Math.abs(along(e)), c = Math.abs(across(e));
        if (a < threshold && c < threshold) return;
        if (c > a || opts.current.onStart?.(e) === false) { state = 'ignored'; finish(); return; }
        state = 'dragging';
        try { el.setPointerCapture(id); } catch { /* gone */ }
        // A click that ends a drag is not a click.
        el.addEventListener('click', swallow, { capture: true, once: true });
      }
      last = along(e);
      tracker.add(last, e.timeStamp || performance.now());
      opts.current.onMove(last, e);
    };
    let last = 0;
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      // The browser took the touch over (a scroll): a cancel carries no position, so it ends where
      // the finger last was, at rest.
      if (e.type === 'pointercancel') {
        finish();
        if (state === 'dragging') opts.current.onEnd(last, 0);
        return;
      }
      finish();
      // The click a drag ends with comes straight after this with a mouse, a little later after a
      // touch; one that never comes is not waited for long.
      if (state === 'dragging') setTimeout(() => el.removeEventListener('click', swallow, { capture: true }), 400);
      if (state === 'dragging') {
        tracker.add(along(e), e.timeStamp || performance.now());
        opts.current.onEnd(along(e), tracker.velocity());
      }
    };
    // A finger held on it before it moves (a press-and-hold, then a drag) is not a long press: no
    // context menu, no text selected under it, either of which takes the finger away (17 Nov).
    const finger = down.pointerType === 'touch';
    const quiet = (ev: Event) => ev.preventDefault();
    const finish = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (finger) { window.removeEventListener('contextmenu', quiet, true); document.removeEventListener('selectstart', quiet, true); }
      if (state !== 'dragging') el.removeEventListener('click', swallow, { capture: true });
    };
    tracker.add(0, down.timeStamp || performance.now());
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    if (finger) { window.addEventListener('contextmenu', quiet, true); document.addEventListener('selectstart', quiet, true); }
  }, []);
  return { onPointerDown };
}

/** Eats the click a drag ends with: the browser's own, never one the code sends (a switch flipped
 *  by its drag). */
function swallow(e: Event) {
  if (!e.isTrusted) { e.currentTarget?.addEventListener('click', swallow, { capture: true, once: true }); return; }
  e.stopPropagation();
  e.preventDefault();
}

// ---------------------------------------------------------------------------------------- presence

/**
 * Something that opens and closes on a spring (a sheet, a dialog): `progress` runs 0 (gone) to 1
 * (open), and it stays `present` (mounted) until a close has finished, so closing can be seen and
 * turned round. `drive(p)` writes the progress to the page; a gesture holds it with `spring.set`.
 */
export function usePresence(open: boolean, drive: (progress: number) => void, motion: Motion = MOTION.overlay) {
  const [present, setPresent] = React.useState(open);
  const spring = useSpring(open ? 1 : 0, drive, motion.in);
  // (a layout effect: a close's first look is drawn with the commit that closed it, so nothing the
  // commit changed, a select's tick moving to its new row, shows for a frame before it)
  React.useLayoutEffect(() => {
    if (open) {
      setPresent(true);
      // Drawn where it is (closed, or turning round from a close), then sprung open: aimed open before that first drawing, so
      // the first frame is an opening one, not the last of a close (a select's copy of its trigger blinked off for it).
      requestAnimationFrame(() => { if (!spring.held) spring.to(1, { config: motion.in }); drive(spring.value); });
    } else if (spring.value > 0 || spring.moving) {
      spring.onRest(() => { if (spring.target === 0) setPresent(false); });
      spring.to(0, { config: motion.out });
      drive(spring.value);
    } else {
      setPresent(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, spring]);
  return { present, spring };
}

// ---------------------------------------------------------------------------------------- pop-ups

/** What a menu, popover, select or tooltip's content needs from its root: a ref to drive, and the
 *  look it starts with. */
export interface Pop {
  ref(el: HTMLElement | null): void;
  style: React.CSSProperties;
  /** For the content's onCloseAutoFocus: focus goes back to the trigger without scrolling to it (2 Dec 2026: scrolled away, a
   *  menu closing scrolled the page back to its trigger once it had finished closing), and only if it was in the pop-up or nowhere. */
  returnFocus(e: Event): void;
}
export const PopContext = React.createContext<Pop | null>(null);

/** Where each open pop-up's trigger was when it opened (its trigger names it in aria-controls only
 *  while open, so a closing one is drawn back into where its trigger was). */
const anchors = new WeakMap<HTMLElement, DOMRect>();

function anchorOf(el: HTMLElement): DOMRect | undefined {
  let r = anchors.get(el);
  if (!r) {
    const trigger = triggerOf(el);
    if (trigger) { r = trigger.getBoundingClientRect(); anchors.set(el, r); }
  }
  return r;
}

/** The trigger that names `el` (aria-controls), while it does. */
function triggerOf(el: HTMLElement): HTMLElement | null {
  if (!el.id) return null;
  const id = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(el.id) : el.id.replace(/["\\]/g, '\\$&');
  return el.ownerDocument.querySelector<HTMLElement>(`[aria-controls="${id}"]`);
}

/** A select's list laid over its trigger (item-aligned) with a chosen row is drawn, from its first frame open to its last frame
 *  closing, as a copy of the trigger on top of it (1 Dec 2026): the chosen row's words where the trigger's are, its tick
 *  where the trigger's arrow is, in the same colours, then grown into the list. The trigger's own words and arrow are hidden all
 *  that time (data-covered, styles.css), so a choice changes them at once under the list and nothing is ever drawn twice; on the
 *  last frame closing, the copy lies on them to the pixel, and the two swap in that one frame. */
const covered = new WeakMap<HTMLElement, HTMLElement>();
function cover(el: HTMLElement) {
  if (el.dataset.slot !== 'select-content' || el.dataset.position !== 'item-aligned') return;
  let trigger = covered.get(el);
  if (!trigger) {
    const t = triggerOf(el);
    if (!t || !el.querySelector("[data-slot='select-item'][data-state='checked']")) return;
    covered.set(el, (trigger = t));
  }
  trigger.dataset.covered = '';
}
function uncover(el: HTMLElement) {
  unfitWords(el);
  const trigger = covered.get(el);
  if (trigger && trigger.dataset.covered !== undefined) {
    delete trigger.dataset.covered;
    // Its bar held a moment: closed, it is neither open nor focused until the focus comes back to it (Radix gives it back a task
    // later), and the bar would start to shrink and grow back in between (styles.css data-settling).
    trigger.dataset.settling = '';
    const done = () => { delete trigger.dataset.settling; trigger.removeEventListener('focus', done); };
    trigger.addEventListener('focus', done);
    setTimeout(done, 250);
  }
  covered.delete(el);
}

/** The chosen row's words on a select's copy of its trigger are as wide as the trigger's at nothing open and their own open, so
 *  words longer than the trigger end in … where the trigger's do and never run under the tick turning into its arrow (*  1 Dec 2026). Its row and the tick move in a straight line between two places where they do not meet, so they never meet. */
const words = new WeakMap<HTMLElement, { span: HTMLElement; own: number; fit: number; width: string }>();
function fitWords(el: HTMLElement, q: number) {
  const trigger = covered.get(el);
  const span = el.querySelector<HTMLElement>("[data-slot='select-item'][data-state='checked'] [data-slot='select-item-text']");
  const value = trigger?.querySelector<HTMLElement>("[data-slot='select-value']");
  if (!span || !value) return;
  let w = words.get(el);
  // (closing on another row: that row's words)
  if (!w || w.span !== span) {
    if (w) w.span.style.maxWidth = '';
    span.style.maxWidth = '';
    // The list keeps its width while they narrow: it is as wide as its widest row, and narrowing with them it would draw the tick
    // back over them.
    const width = w?.width ?? el.style.width;
    const own = span.scrollWidth, fit = value.clientWidth;
    // (only when they narrow, and never narrower than the trigger: on its first frame opening, Radix has not yet made it as wide as
    // the trigger, and held there it opened narrower than the field, 1 Dec 2026)
    if (!w && own > fit) el.style.width = `${Math.max(el.getBoundingClientRect().width, trigger!.getBoundingClientRect().width)}px`;
    w = { span, own, fit, width };
    words.set(el, w);
  }
  span.style.maxWidth = w.own > w.fit ? `${(w.fit + (w.own - w.fit) * Math.max(0, Math.min(1, q))).toFixed(2)}px` : '';
}
function unfitWords(el: HTMLElement) {
  const w = words.get(el);
  if (w) { w.span.style.maxWidth = ''; el.style.width = w.width; }
  words.delete(el);
}

/** How near closed (progress) a select's list is drawn as landed on its trigger: at most this, and never more than a third of a
 *  pixel from it on the page, so a far row's list does not snap the last pixel or two (3 Dec 2026: "completely smooth"). */
const LANDED = 0.005;
function landedBelow(el: HTMLElement) {
  const land = landings.get(el);
  return land ? Math.min(LANDED, 0.33 / Math.max(1, land.span)) : LANDED;
}

/** For a select closing: its chosen row's box and how far the list must move to put it on the
 *  trigger, read once, as it starts to close. */
const landings = new WeakMap<HTMLElement, { row: DOMRect; trigger: DOMRect; dy: number; span: number } | null>();
function landingOf(el: HTMLElement) {
  if (!landings.has(el)) {
    const row = el.querySelector<HTMLElement>("[data-slot='select-item'][data-state='checked']")?.getBoundingClientRect();
    const trigger = anchorOf(el);
    const box = el.getBoundingClientRect();
    const dy = row && trigger ? trigger.top + (trigger.height - row.height) / 2 - row.top : 0;
    // (the farthest anything travels on its way: the list, or an edge of its box)
    const span = trigger ? Math.max(Math.abs(dy), trigger.top - box.top, box.bottom - trigger.bottom) : 0;
    landings.set(el, row && trigger ? { row, trigger, dy, span } : null);
  }
  return landings.get(el);
}

/** A select's list chosen in before it had finished opening turns round half open, in place: the landing would draw its list
 *  already that far along its way to the trigger (it sets out from the list open), so that much is kept back and let go as it
 *  closes, all of it at the turn and none of it landed: list and tick set out from where they are instead of jumping onto the
 *  landing's path (1 Dec 2026). (Its box needs nothing: it is clipped round the trigger from wherever the list is.)
 *  From open there is none, and it lands as before. */
const turns = new WeakMap<HTMLElement, { q0: number; dy: number }>();
/** How far open a pop-up was last drawn opening. */
const opened = new WeakMap<HTMLElement, number>();
function turnOf(el: HTMLElement, dy: number) {
  turns.delete(el);
  const q = opened.get(el) ?? 1;
  if (q > 0 && q < 0.999) turns.set(el, { q0: q, dy: -dy * (1 - q) });
}

/** How far a select's box, drawn `q` open round its trigger, lies across the row chosen as it turns to close (0 from open). */
const holds = new WeakMap<HTMLElement, { top: number; bottom: number }>();
function overlapAt(el: HTMLElement, land: { row: DOMRect; trigger: DOMRect }, q: number) {
  if (q >= 1) return { top: 0, bottom: 0 };
  const box = el.getBoundingClientRect();
  const top = box.top + Math.max(0, land.trigger.top - box.top) * (1 - q), bottom = box.bottom - Math.max(0, box.bottom - land.trigger.bottom) * (1 - q);
  return { top: Math.max(0, top - land.row.top), bottom: Math.max(0, land.row.bottom - bottom) };
}

/** How a pop-up looks at progress `p` (0.13): it grows out of its trigger, in place. A menu, select,
 *  popover or list starts as its trigger's own box (a select's list, laid over its trigger, grows
 *  round the chosen row) or as a line along the trigger's edge (a menu under it grows down from it),
 *  and its edges travel out to its own; what is in it never moves and nothing fades. Closing, it
 *  goes back into the trigger. A tooltip only fades, 4px off its side. */
export function popLook(el: HTMLElement, p: number) {
  const q = Math.max(0, Math.min(1, p));
  const side = el.dataset.side ?? 'bottom';
  el.style.scale = '';
  if (el.dataset.slot === 'tooltip-content') {
    const away = (1 - q) * 4;
    el.style.opacity = String(q);
    el.style.translate = side === 'top' ? `0 ${away}px` : side === 'left' ? `${away}px 0` : side === 'right' ? `${-away}px 0` : `0 ${-away}px`;
    return;
  }
  // Closed all the way: its box goes with it (a select's list is kept, hidden, while closed, so it is
  // not enough to wait for it to go).
  if (q <= 0.001 && el.dataset.closing !== undefined) { unclip(el); el.style.opacity = '0'; uncover(el); return; }
  // Opaque from the first frame: at nothing open it is its trigger's box (or a line), not an empty one.
  el.style.opacity = '1';
  cover(el);
  if (q >= 1 && el.dataset.closing === undefined) unfitWords(el); else fitWords(el, q < landedBelow(el) ? 0 : q);
  // (a chosen row's highlight comes in with the list and goes with it: none on the trigger's copy)
  el.style.setProperty('--pop-q', q.toFixed(3));
  // A select closing on a choice: the chosen row slides onto the trigger as the box closes into the
  // trigger's, so where it ends is the trigger's own text, and nothing is swapped when it goes.
  if (el.dataset.closing !== undefined && el.dataset.slot === 'select-content') {
    const first = !landings.has(el);
    const land = landingOf(el);
    if (land) {
      // The spring's last sliver (a few hundredths of a pixel to go) is drawn landed, box, row and tick, so the frame before the copy
      // goes is the trigger to the pixel, not a hair off it.
      const g = q < landedBelow(el) ? 0 : q;
      if (first) turnOf(el, land.dy);
      const turn = turns.get(el);
      const w = turn ? Math.min(1, g / turn.q0) : 0;
      const dy = land.dy * (1 - g) + (turn ? turn.dy * w : 0);
      el.style.translate = `0 ${dy.toFixed(2)}px`;
      // Its box never crosses the chosen row on its way (3 Dec 2026): the edge that would reach the row stops at the row's
      // edge and goes on with it as it slides onto the trigger; the other edge is free. (Not for a row taller than the trigger: there
      // the box could not end as the trigger's.)
      // Turned round half open, the box may already lie across the row chosen: that edge is left free (held to the row, it would
      // jump out to it, or back), and goes straight on to the trigger.
      if (first) holds.set(el, overlapAt(el, land, turn?.q0 ?? 1));
      const o = holds.get(el) ?? { top: 0, bottom: 0 };
      const keep = land.row.height <= land.trigger.height + 0.5
        ? { top: o.top > 0.5 ? Infinity : land.row.top + dy, bottom: o.bottom > 0.5 ? -Infinity : land.row.bottom + dy } : undefined;
      clipFrom(el, land.trigger, g, side, keep, dy);
      morphArrow(el, g, dy, land.dy);
      return;
    }
    // Nothing chosen: the box shrinks back into the trigger's box, rows and all, fading as it goes, so
    // the trigger shows through it and is all that is left at the end.
    const t = anchorOf(el);
    if (t) {
      el.style.translate = '';
      clipFrom(el, t, q, side);
      // gone before it reaches the trigger, so its rows never lie over the trigger's words
      fade(el, Math.max(0, (q - 0.35) / 0.65));
      return;
    }
  }
  landings.delete(el);
  turns.delete(el);
  opened.set(el, q);
  fade(el, 1);
  el.style.translate = '';
  if (el.dataset.slot === 'select-content') {
    morphArrow(el, q, 0, 0);
    // open and at rest: where its tick is, for a choice of another row to set out from
    if (q >= 1) { const t = tickOf(el); if (t) ticks.set(el, t.getBoundingClientRect()); }
  }
  if (q >= 1) { unclip(el); return; }
  const a = anchorOf(el);
  clipFrom(el, a ?? null, q, side);
}

// A select's arrow turns into its chosen row's tick: the tick starts as the trigger's arrow, where the
// arrow is, and bends into a tick as it travels to its place with the box's edge; closing, it goes back.
// Both are three points of one line (lucide's chevron-down and check), so one is drawn on the way to
// the other.
const ARROW = [[6, 9], [12, 15], [18, 9]], TICK = [[4, 12], [9, 17], [20, 6]];
const arrows = new WeakMap<HTMLElement, {
  svg: SVGElement; path: SVGPathElement; d: string; dx: number; dy: number; landDy: number; fromX: number; fromY: number;
  /** its untranslated place, where it was last drawn, and (turned round half open) how far that was off the new path at `q0` */
  kx: number; ky: number; at?: { x: number; y: number }; cx?: number; cy?: number; q0?: number;
}>();
/** Where the chosen row's tick was while a select was open: choosing another, the tick travels from
 *  there to its new row (and on into the arrow) instead of jumping rows (29 Nov 2026). */
const ticks = new WeakMap<HTMLElement, DOMRect>();
const tickOf = (el: HTMLElement) => el.querySelector<SVGElement>("[data-slot='select-item'][data-state='checked'] [data-slot='select-item-indicator'] svg");
function morphArrow(el: HTMLElement, q: number, listDy: number, landDy: number) {
  let a = arrows.get(el);
  const was = a?.at;
  // (not found yet is not kept: the list may not be in its place on its first frame)
  if (!a || a.landDy !== landDy) {
    if (a) { a.svg.style.translate = ''; a.path.setAttribute('d', a.d); }
    a = undefined;
    const trigger = triggerOf(el);
    const arrow = trigger && [...trigger.children].reverse().find((c) => c.tagName.toLowerCase() === 'svg');
    const svg = tickOf(el);
    const path = svg?.querySelector('path');
    if (arrow && svg && path) {
      const c = arrow.getBoundingClientRect(), k = svg.getBoundingClientRect();
      // where the tick will be once the list has landed (it is `listDy` along now)
      const dy = c.top - (k.top - listDy + landDy);
      // only where its row lies on the trigger (a list laid over it), not one opening below it
      // closing on another row: the tick sets out from where the old one was (its row as it was, untranslated)
      // (turned round half open, it was never at rest: it sets out from where it was drawn last, below)
      const turned = turns.has(el) && was;
      const old = el.dataset.closing !== undefined && !turned ? ticks.get(el) : undefined;
      const fromX = old ? old.left - k.left : 0, fromY = old ? old.top - (k.top - listDy) : 0;
      if (Math.abs(dy) < c.height * 2) {
        a = { svg, path, d: path.getAttribute('d') ?? '', dx: c.left - k.left, dy, landDy, fromX, fromY, kx: k.left, ky: k.top - listDy };
        if (turned && was && q > 0) {
          a.q0 = q;
          a.cx = was.x - (a.kx + a.dx * (1 - q));
          a.cy = was.y - (a.ky + listDy + a.dy * (1 - q));
        }
      }
    }
    if (a) arrows.set(el, a);
  }
  if (!a) return;
  // Open (not on its first frame closing, where it has not moved yet but its tick must already be drawn where the old one was:
  // drawn on its new row that one frame, it read as a second arrow; 1 Dec 2026).
  if (q >= 1 && el.dataset.closing === undefined) {
    a.path.setAttribute('d', a.d);
    a.svg.style.translate = a.svg.style.opacity = '';
    arrows.delete(el);
    return;
  }
  const at = ARROW.map(([x, y], i) => `${(x + (TICK[i][0] - x) * q).toFixed(2)} ${(y + (TICK[i][1] - y) * q).toFixed(2)}`);
  a.path.setAttribute('d', `M${at.join(' L')}`);
  const w = a.q0 ? Math.min(1, q / a.q0) : 0;
  const tx = a.dx * (1 - q) + a.fromX * q + (a.cx ?? 0) * w, ty = a.dy * (1 - q) + a.fromY * q + (a.cy ?? 0) * w;
  a.svg.style.translate = `${tx.toFixed(2)}px ${ty.toFixed(2)}px`;
  a.at = { x: a.kx + tx, y: a.ky + listDy + ty };
  a.svg.style.opacity = (0.5 + 0.5 * q).toFixed(3);
}

/** Draws `el` `q` of the way from `from` (a box on the page: where it grows out of) to its own box, as
 *  its box itself growing (29 Nov 2026): a frame carries its background, border, shadow (and a
 *  select's line along the bottom) at that size, whole at every size, and what is in it is clipped to
 *  the frame. With no `from`, it grows out of a line along the edge of the side it opened on. */
/** The last stretch of a closing pop-up (progress under this) in which its frame fades out. */
const FRAME_FADE = 0.15;

function clipFrom(el: HTMLElement, from: DOMRect | null, q: number, side = 'bottom', keep?: { top: number; bottom: number }, dy = 0) {
  const box = el.getBoundingClientRect();
  const w = box.width, h = box.height;
  const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));
  // (`dy`, how far its list is moved: its edges travel on the page between the trigger's and where they are open, not with the list,
  // which drew the edge away from the trigger and back on a far row, 3 Dec 2026)
  const top = box.top - dy, bottom = box.bottom - dy;
  const start = from
    ? [clamp(from.top - top, h), clamp(box.right - from.right, w), clamp(bottom - from.bottom, h), clamp(from.left - box.left, w)]
    : side === 'top' ? [h, 0, 0, 0] : side === 'left' ? [0, 0, 0, w] : side === 'right' ? [0, w, 0, 0] : [0, 0, h, 0];
  let [t, r, b, l] = start.map((v) => v * (1 - q));
  if (dy) { t = clamp(t - dy, h); b = clamp(b + dy, h); }
  // (`keep`, a stretch on the page its top and bottom edges never pass: they stop at it and go on with it; ±Infinity leaves one free)
  if (keep) { t = Math.min(t, clamp(keep.top - box.top, h)); b = Math.min(b, clamp(box.bottom - keep.bottom, h)); }
  const frame = frameOf(el);
  el.style.clipPath = `inset(${[t, r, b, l].map((v) => `${v.toFixed(2)}px`).join(' ')} round var(--radius-md, 4px))`;
  el.dataset.clipping = '';
  frame.style.left = `${(box.left + l).toFixed(2)}px`;
  frame.style.top = `${(box.top + t).toFixed(2)}px`;
  frame.style.width = `${Math.max(0, w - l - r).toFixed(2)}px`;
  frame.style.height = `${Math.max(0, h - t - b).toFixed(2)}px`;
  // (nothing of it out yet, as on a first frame before it is in its place: no stray edge)
  frame.style.visibility = w - l - r < 1 || h - t - b < 1 ? 'hidden' : '';
  // Its shadow grows with it and goes with it (29 Nov 2026): at nothing open there is no
  // shadow, so no line of it is left under the trigger; the last sliver of the box fades out too.
  frame.style.boxShadow = shadowAt(shadows.get(frame) ?? '', q);
  const trigger = covered.get(el);
  if (trigger) {
    // A select's copy of its trigger never fades: it covers the trigger all the way, its edge turning into the trigger's edge
    // (its background is the field's own), so at nothing open it is the trigger to the pixel. Landed, its box is left to the
    // trigger's own, the same to the pixel but for how its own layer smooths the rounded corners: only its words and tick are drawn.
    frame.style.opacity = q <= 0 ? '0' : '';
    const edge = edges.get(frame) ?? { top: frame.style.borderTopColor, bottom: frame.style.borderBottomColor };
    edges.set(frame, edge);
    const look = getComputedStyle(trigger);
    const mix = (own: string, theirs: string) => (q >= 1 ? own : `color-mix(in srgb, ${own} ${(q * 100).toFixed(2)}%, ${theirs})`);
    frame.style.borderColor = mix(edge.top, look.borderTopColor);
    frame.style.borderBottomColor = mix(edge.bottom, look.borderBottomColor);
    return;
  }
  frame.style.opacity = q < FRAME_FADE ? (q / FRAME_FADE).toFixed(3) : '';
}

/** Keeps a pop-up's box on its content's height: when what is in it changes (rows come, a row goes, a tab is chosen), its
 *  height springs from the old to the new (MOTION.size: in growing, out shrinking) rather than jumping. Measured as the change
 *  lands, before it is drawn, so no frame shows the new height first; while it moves, what is in it is clipped rather than given
 *  a scrollbar, and the box gets its own height and overflow back at rest (3 Dec 2026: "should smoothly extend
 *  and collapse instead of abrupt jump"). Not while it is growing out of its trigger (its frame has the motion then); none with
 *  reduced motion. Returns a stop. */
export function followContentHeight(el: HTMLElement) {
  if (typeof MutationObserver === 'undefined' || typeof requestAnimationFrame === 'undefined') return () => {};
  let last = el.offsetHeight;
  const rest = () => { el.style.height = ''; el.style.overflow = ''; };
  const spring = new Spring(last, (v) => { el.style.height = `${v}px`; }, { ...MOTION.size.in, precision: 0.5 });
  const measure = () => {
    const was = el.style.height;
    el.style.height = '';
    const h = el.offsetHeight;
    el.style.height = was;
    if (h === last || el.dataset.clipping !== undefined || reducedMotion() || !el.isConnected) { last = h; if (!spring.moving) rest(); return; }
    if (!spring.moving) spring.set(last);
    last = h;
    el.style.overflow = 'hidden';
    spring.onRest(rest);
    spring.to(h, { config: { ...(h > spring.value ? MOTION.size.in : MOTION.size.out), precision: 0.5 } });
  };
  // A mutation's callback runs in the same task as the change, before the page is drawn.
  const watch = new MutationObserver(measure);
  watch.observe(el, { childList: true, subtree: true, characterData: true });
  return () => { watch.disconnect(); spring.stop(); };
}

/** A closing pop-up and its frame at opacity `q` together. */
function fade(el: HTMLElement, q: number) {
  const o = q >= 1 ? '' : q.toFixed(3);
  if (o) el.style.opacity = o;
  const f = frames.get(el);
  if (f) f.style.opacity = o;
}

/** The frame that is a growing pop-up's box: its own look (read before it is hidden, styles.css "Pop-ups
 *  growing"), drawn just under it on the page. */
const frames = new WeakMap<HTMLElement, HTMLElement>();
const shadows = new WeakMap<HTMLElement, string>();
/** A frame's own edge colours, before a select's copy blends them into its trigger's. */
const edges = new WeakMap<HTMLElement, { top: string; bottom: string }>();
/** A box-shadow with every colour's alpha times `q` (0: none at all), but for an inset one, which is the box's own edge (a select's
 *  line along its bottom, the trigger's bar), kept whole. */
function shadowAt(shadow: string, q: number) {
  if (!shadow || q >= 1) return shadow;
  const parts = shadow.split(/,(?![^(]*\))/).map((p) => p.trim());
  const kept = parts.map((part) => {
    if (/\binset\b/.test(part)) return part;
    if (q <= 0) return null;
    return part.replace(/rgba?\(([^)]*)\)/g, (_, inner: string) => {
      const c = inner.split(/[\s,/]+/).filter(Boolean);
      const a = c.length > 3 ? parseFloat(c[3]) * (c[3].endsWith('%') ? 0.01 : 1) : 1;
      return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${+(a * q).toFixed(3)})`;
    });
  }).filter((p): p is string => p !== null);
  return kept.length ? kept.join(', ') : 'none';
}

function frameOf(el: HTMLElement) {
  let f = frames.get(el);
  if (f) return f;
  const doc = el.ownerDocument;
  const look = getComputedStyle(el);
  f = doc.createElement('div');
  f.dataset.slot = 'pop-frame';
  f.setAttribute('aria-hidden', 'true');
  Object.assign(f.style, {
    // its whole background, a select's line along its bottom with it
    backgroundColor: look.backgroundColor, backgroundImage: look.backgroundImage, backgroundSize: look.backgroundSize,
    backgroundPosition: look.backgroundPosition, backgroundRepeat: look.backgroundRepeat, borderRadius: look.borderRadius,
    border: `${look.borderTopWidth || '1px'} solid ${look.borderTopColor}`,
  });
  shadows.set(f, look.boxShadow === 'none' ? '' : look.boxShadow);
  // just before the pop-up's own layer, so it is under it and over what it opens on
  let top: HTMLElement = el;
  while (top.parentElement && top.parentElement !== doc.body) top = top.parentElement;
  if (top.parentElement === doc.body) doc.body.insertBefore(f, top); else doc.body.append(f);
  frames.set(el, f);
  return f;
}

/** Done growing (or gone): its own look back, no clip, no frame. */
function unclip(el: HTMLElement) {
  el.style.clipPath = '';
  delete el.dataset.clipping;
  frames.get(el)?.remove();
  frames.delete(el);
}

const inDevelopment = (import.meta as { env?: { DEV?: boolean } }).env?.DEV !== false;

/** What a persistent pop-up is drawn with while open (1 Dec 2026): the rest of the screen greyed, its trigger drawn on top of
 *  everything (a copy where it is, so one under another element still shows) with an outline round it, and a hint below saying how to
 *  leave it. All of it is hidden only while the trigger is off the screen, and back when it is on it again. The shade takes a press (a
 *  press outside closes it, as any pop-up) and passes the wheel on to what is under it, so the page still scrolls. */
function spotlight(content: HTMLElement): () => void {
  const doc = content.ownerDocument;
  const trigger = triggerOf(content);
  if (!trigger) return () => undefined;
  const wrapper = content.closest<HTMLElement>('[data-radix-popper-content-wrapper]');
  const layer = Number(getComputedStyle(wrapper ?? content).zIndex) || 50;
  const shade = doc.createElement('div');
  shade.dataset.slot = 'pop-shade';
  shade.setAttribute('aria-hidden', 'true');
  // (pointer events on, though a modal menu or select turns them off on the body: the wheel must reach it to be passed on)
  Object.assign(shade.style, { position: 'fixed', inset: '0', zIndex: String(layer - 1), background: 'var(--scrim)', pointerEvents: 'auto' });
  const copy = trigger.cloneNode(true) as HTMLElement;
  copy.removeAttribute('id');
  copy.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  copy.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  copy.dataset.popTrigger = '';
  const look = getComputedStyle(trigger);
  Object.assign(copy.style, {
    position: 'fixed', margin: '0', zIndex: String(layer - 1), pointerEvents: 'none', boxSizing: 'border-box',
    color: look.color, font: look.font, background: /,\s*0\)$/.test(look.backgroundColor) ? 'var(--background)' : look.backgroundColor,
    borderRadius: look.borderRadius, outline: '2px solid var(--ring)', outlineOffset: '3px',
  });
  const hint = doc.createElement('div');
  hint.dataset.slot = 'pop-hint';
  hint.textContent = 'Esc or click outside to close';
  Object.assign(hint.style, {
    position: 'fixed', zIndex: String(layer - 1), pointerEvents: 'none', whiteSpace: 'nowrap', font: '500 12px/1.5 var(--font-sans, system-ui)',
    color: 'var(--popover-foreground)', background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: '999px', padding: '2px 10px',
  });
  doc.body.append(shade, copy, hint);
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    shade.style.pointerEvents = 'none';
    const under = doc.elementFromPoint(e.clientX, e.clientY);
    shade.style.pointerEvents = 'auto';
    const scroller = (from: Element | null) => {
      while (from && !(from.scrollHeight > from.clientHeight && /(auto|scroll)/.test(getComputedStyle(from).overflowY))) from = from.parentElement;
      return from;
    };
    // (under a modal menu or select the page takes no pointer, so what is under the wheel may not be found: then what holds the trigger)
    (scroller(under) ?? scroller(trigger) ?? doc.scrollingElement)?.scrollBy({ top: e.deltaY, left: e.deltaX });
  };
  shade.addEventListener('wheel', onWheel, { passive: false });
  let frame = 0;
  const place = () => {
    const r = trigger.getBoundingClientRect();
    const off = r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth;
    for (const n of [copy, hint]) n.style.visibility = off ? 'hidden' : '';
    if (wrapper) wrapper.style.visibility = off ? 'hidden' : '';
    Object.assign(copy.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    // below the trigger and its pop-up, whichever ends lower, on the screen
    const c = content.getBoundingClientRect();
    const below = Math.max(r.bottom, c.bottom) + 10;
    const h = hint.offsetHeight, w = hint.offsetWidth;
    const top = below + h > innerHeight - 8 ? Math.min(r.top, c.top) - 10 - h : below;
    hint.style.top = `${Math.max(8, top)}px`;
    hint.style.left = `${Math.min(innerWidth - 8 - w, Math.max(8, r.left + r.width / 2 - w / 2))}px`;
    frame = requestAnimationFrame(place);
  };
  place();
  return () => {
    cancelAnimationFrame(frame);
    shade.removeEventListener('wheel', onWheel);
    shade.remove(); copy.remove(); hint.remove();
    if (wrapper) wrapper.style.visibility = '';
  };
}

/** How long after opening a scroll does not close a pop-up: the scrolls its own opening makes. */
const SCROLL_GRACE_MS = 150;

/**
 * A pop-up's root: open state (controlled or not) and a spring for its content, kept mounted
 * until a close has finished. Pass `present` and `setOpen` to the Radix root, and `pop` to
 * PopContext for the content.
 */
export function usePopRoot(openProp: boolean | undefined, defaultOpen: boolean | undefined, onOpenChange: ((open: boolean) => void) | undefined, motion: Motion = MOTION.pop) {
  const [own, setOwn] = React.useState(defaultOpen ?? false);
  const open = openProp ?? own;
  const change = React.useRef(onOpenChange);
  change.current = onOpenChange;
  const setOpen = React.useCallback((next: boolean) => { if (openProp === undefined) setOwn(next); change.current?.(next); }, [openProp]);
  const node = React.useRef<HTMLElement | null>(null);
  const opener = React.useRef<HTMLElement | null>(null);
  const { present, spring } = usePresence(open, (p) => {
    const el = node.current;
    if (!el) return;
    if (spring.target === 0) el.dataset.closing = ''; else delete el.dataset.closing;
    popLook(el, p);
    // Closing, it no longer takes the pointer: what is under it is what a click reaches. Open, it
    // takes it: 'auto', not '' (which would wipe the 'auto' Radix puts on a modal menu while it
    // turns the page's pointer off, leaving the open menu unclickable, 16 Nov).
    el.style.pointerEvents = spring.target === 0 ? 'none' : 'auto';
  }, motion);
  // Open, it closes when the page or any list outside it scrolls (1 Dec 2026: "just hide them when scrolled"); a persistent one
  // (data-persistent, the content's `persistent`) stays, and is hidden while its trigger is out of view instead. What it scrolls itself
  // (its own list) and the first moments after it opens (a list scrolled to its chosen row, focus brought into view) do not count.
  // A persistent one with no trigger, only an anchor (a field's suggestions, which open as the person types), stays open quietly: no
  // shade over the page they are typing in, no warning (3 Dec 2026).
  React.useEffect(() => {
    if (!open) return;
    // (the content comes a frame or two after `open`, its portal mounting first: wait for it)
    let unlight: (() => void) | undefined;
    let waiting = 0;
    const light = () => {
      const el = node.current;
      if (!el) { waiting = requestAnimationFrame(light); return; }
      if (el.dataset.persistent === undefined || !triggerOf(el)) return;
      if (inDevelopment) console.warn('A persistent pop-up stays open while the page scrolls: an extreme edge case. A form, a sheet or a dialog almost always fits better; use one unless nothing else can.', el);
      unlight = spotlight(el);
    };
    light();
    const since = performance.now();
    const onScroll = (e: Event) => {
      const el = node.current;
      if (!el || el.dataset.persistent !== undefined || performance.now() - since < SCROLL_GRACE_MS) return;
      if (e.target instanceof Node && el.contains(e.target)) return;
      // nor a menu's list over it: its submenu, in a portal of its own, scrolled to its chosen row or by hand (3 Dec 2026)
      if (e.target instanceof Element && e.target.closest('[data-radix-menu-content]')) return;
      setOpen(false);
    };
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => { cancelAnimationFrame(waiting); window.removeEventListener('scroll', onScroll, { capture: true }); unlight?.(); };
  }, [open, setOpen]);
  const pop = React.useMemo<Pop>(() => ({
    // gone (or swapped for another, as a select's loading box is for its list): its frame goes with it
    ref: (el) => { if (node.current && node.current !== el) { unclip(node.current); uncover(node.current); } node.current = el; if (el) { opener.current = triggerOf(el) ?? opener.current; popLook(el, spring.value); } },
    style: { opacity: spring.value },
    returnFocus: (e) => {
      e.preventDefault();
      const at = document.activeElement;
      // (focus somewhere else on the page stays there; in the pop-up, or gone with it, it comes back)
      if (at && at !== document.body && at.isConnected && !node.current?.contains(at)) return;
      opener.current?.focus({ preventScroll: true });
    },
  }), [spring]);
  return { open, present, setOpen, pop };
}

// ---------------------------------------------------------------------------------------- opening in place

const OPENS = "[data-slot='accordion-content'], [data-slot='disclosure']";
const isOpen = (el: HTMLElement) => el.dataset.state === 'open' || el.hasAttribute('data-open');

/** Draws something that opens in place (an accordion panel, a sidebar chapter) at progress `p`:
 *  its row grows from nothing to its height (a grid row of p·fr), and its text rises in. */
function openLook(el: HTMLElement, p: number) {
  const q = Math.max(0, p);
  el.style.gridTemplateRows = `${q.toFixed(4)}fr`;
  el.style.visibility = q > 0.001 || isOpen(el) ? 'visible' : 'hidden';
  const body = el.querySelector<HTMLElement>(":scope > [data-slot='accordion-body'], :scope > * > [data-slot='accordion-body']");
  if (body) { body.style.opacity = String(Math.min(1, q)); body.style.translate = `0 ${((1 - Math.min(1, q)) * -4).toFixed(2)}px`; }
}

const opening = new WeakMap<HTMLElement, Spring>();

/** Puts everything that opens in place on a spring: opened or closed mid-way, it turns round from
 *  where it is. Watches the page, so it covers what the app renders too. Call once, at start-up. */
export function installOpenSprings(doc: Document = document) {
  if (once(doc, 'open')) return;
  const follow = (el: HTMLElement, first: boolean) => {
    let spring = opening.get(el);
    if (!spring) {
      spring = new Spring(isOpen(el) ? 1 : 0, (p) => openLook(el, p), MOTION.open.in);
      opening.set(el, spring);
      openLook(el, spring.value);
      if (first) return;
    }
    spring.to(isOpen(el) ? 1 : 0, { config: isOpen(el) ? MOTION.open.in : MOTION.open.out });
  };
  doc.querySelectorAll<HTMLElement>(OPENS).forEach((el) => follow(el, true));
  new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'attributes') { const el = r.target as HTMLElement; if (el.matches?.(OPENS)) follow(el, false); continue; }
      r.addedNodes.forEach((n) => {
        if (!(n instanceof HTMLElement)) return;
        if (n.matches(OPENS)) follow(n, true);
        n.querySelectorAll<HTMLElement>(OPENS).forEach((el) => follow(el, true));
      });
    }
  }).observe(doc.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-state', 'data-open'] });
}

/** True when `what` is already installed on `doc`, and marks it installed: each installer watches the
 *  page once, however often start-up code (or a hot reload) calls it, so no motion runs twice. */
const installed = new WeakMap<Document, Set<string>>();
function once(doc: Document, what: string) {
  const done = installed.get(doc) ?? new Set<string>();
  installed.set(doc, done);
  if (done.has(what)) return true;
  done.add(what);
  return false;
}

// ---------------------------------------------------------------------------------------- lists

const LISTS = '.data-table > tbody, [data-spring-list]';
/** More rows than this changing at once (a search narrowing a table) just change, no motion. */
const LIST_BURST = 8;

/** A row this module is taking off the page. The mark is an empty attribute (`data-leaving`), so test
 *  for the attribute: its value is '', which is falsy, and reading it as a flag let the module take
 *  its own leaving rows for new ones, and their removal for a new removal, forever (16 Nov). */
const leaving = (n: Node): n is HTMLElement => n instanceof HTMLElement && n.hasAttribute('data-leaving');

/** Where each row is, so rows that move when another leaves can be sprung from there. */
const tops = (rows: Element[]) => new Map(rows.map((r) => [r, r.getBoundingClientRect().top]));

/** Slides rows from where they were to where they are now (a gap closing above them). */
function settleRows(before: Map<Element, number>) {
  before.forEach((top, row) => {
    if (!(row instanceof HTMLElement) || !row.isConnected) return;
    const dy = top - row.getBoundingClientRect().top;
    if (Math.abs(dy) < 1) return;
    const s = new Spring(dy, (y) => { row.style.translate = Math.abs(y) < 0.5 ? '' : `0 ${y}px`; }, MOTION.row.in);
    s.to(0);
  });
}

/**
 * Rows of a table (`.data-table`) or any `[data-spring-list]` spring in when added and out when
 * removed: a new row rises in and fades up; a removed one is held where it was, fades and slides
 * aside, then goes, and the rows below close the gap on a spring. The app removes rows as it
 * always did; this watches the page. Call once, at start-up.
 */
export function installListSprings(doc: Document = document) {
  if (reducedMotion() || once(doc, 'list')) return;
  new MutationObserver((records) => {
    for (const r of records) {
      const list = r.target as HTMLElement;
      if (r.type !== 'childList' || !list.matches?.(LISTS)) continue;
      const added = [...r.addedNodes].filter((n): n is HTMLElement => n instanceof HTMLElement && !leaving(n));
      // A node React moved is removed and added again: still connected, so not leaving.
      const removed = [...r.removedNodes].filter((n): n is HTMLElement => n instanceof HTMLElement && !n.isConnected && !leaving(n));
      if (added.length + removed.length > LIST_BURST) continue;
      for (const row of added) {
        const s = new Spring(0, (p) => { row.style.opacity = p >= 1 ? '' : String(Math.min(1, p)); row.style.translate = p >= 1 ? '' : `0 ${((1 - p) * 8).toFixed(2)}px`; }, MOTION.row.in);
        s.set(0);
        s.to(1);
      }
      for (const row of removed) {
        // Put it back where it was, for as long as it takes to leave (React no longer owns it).
        const next = r.nextSibling && r.nextSibling.parentNode === list ? r.nextSibling : null;
        row.dataset.leaving = '';
        row.setAttribute('aria-hidden', 'true');
        row.style.pointerEvents = 'none';
        list.insertBefore(row, next);
        const leave = new Spring(1, (p) => { row.style.opacity = String(Math.max(0, p)); row.style.translate = `${((1 - p) * 24).toFixed(2)}px 0`; }, MOTION.row.out);
        leave.onRest(() => {
          const others = [...list.children].filter((c) => c !== row);
          const before = tops(others);
          row.remove();
          settleRows(before);
        });
        leave.to(0);
      }
    }
  }).observe(doc.body, { subtree: true, childList: true });
}
