// Carried over from the app's kit as it is (components/MessageRail/railZoom.web.ts).
// Forked because the opening (R13, round 10: "it just pops in, instead transition the rail, i.e expand the spacing between the dots, reveal with fade text for
// the right direction") moves elements already laid out at their final places, from places that depend on where the pane opened, which a recipe cannot hold.
// Web Animations on the drawn rows, nothing measured or corrected while it runs:
// - each row starts on its resting tick (`pitch` apart about the anchored row) and spreads to its place; the anchored row never moves, so it stays on its tick
//   and under the pointer in every frame. Rows are moved, not squeezed: the ticks are seen spreading apart.
// - each row's circle starts as the resting tick it came from, in its colour, and rounds out while the rows spread.
// - the text fades in and slides in from the rail's side once the rows have room for it.
// - the card grows out of the rail's strip to the pane.
// The rows' inner elements move, so the dock (railDock.web.ts), which moves their places, composes with it. Under reduced motion the caller does not call it.
const easing = { easeStandard: "cubic-bezier(0.2, 0, 0, 1)" } as const;

/** The spread of the rows, the text's delay and fade, and the whole opening, in ms. */
export const SPREAD_MS = 240;
const TEXT_DELAY_MS = 120;
const TEXT_MS = 180;
export const OPEN_MS = Math.max(SPREAD_MS, TEXT_DELAY_MS + TEXT_MS);
/** The close: the text leaves first, in less time than the rows take to close up. */
const CLOSE_MS = 240;
const TEXT_OUT_MS = 110;
const BAND_MS = 140;
/** Room left between the card's strip and the ticks at the end of the close. */
const TEXT_GAP = 4;
/** Slow at both ends, so the spread is seen rather than over in a frame. */
const SPREAD_EASE = "cubic-bezier(0.4, 0, 0.2, 1)";
/** How far the text comes in from, toward the rail. */
const TEXT_FROM_PX = 16;
/** The card's corner radius (railPaneRecipe's "lg") and room for its shadow, which the reveal's clip must not cut off at its end. */
const CARD_RADIUS = 10;
const SHADOW_ROOM = 32;
/** A resting tick's thickness, px. */
const TICK_H = 2;

export interface PaneOpening {
  rowsId: string;
  cardId: string;
  /** The rail's root, which holds the resting ticks the rows start from. */
  railId: string;
  /** The anchored row's slot. Each row carries its place among the ticks (`data-rail-at`), and the resting ticks are `pitch` apart. */
  anchorSlot: number;
  pitch: number;
  /** Where the card starts, as insets from its final box, px: the column the resting ticks of the drawn rows take, at the rail's x. */
  cardFrom: { top: number; bottom: number; left: number };
  /** The width of the circles' column, px: a circle is centred in it, a tick ends at its end edge. */
  dotColumn: number;
  /** The white band beside the ticks: it fades as the pane opens. */
  bandId: string;
}

interface Cut {
  top: number;
  bottom: number;
}
const NO_CUT: Cut = { top: 0, bottom: 0 };
const insetOf = ({ top, bottom }: Cut) => `inset(${top}px 0px ${bottom}px 0px)`;

/** A resting tick for a row's id, and the slots' clip it is drawn inside: a tick sliding past an end of the window is cut by that clip, which a row would not be. */
const restingTicks = (rail: HTMLElement | null) => {
  const clip = rail?.querySelector<HTMLElement>("[data-rail-ticks]")?.getBoundingClientRect() ?? null;
  return {
    of: (place: HTMLElement) => {
      const id = place.querySelector<HTMLElement>("[data-rail-row]")?.dataset.railRow;
      return id === undefined ? null : rail?.querySelector<HTMLElement>(`[data-rail-stack] [data-rail-tick][data-rail-msg-id="${CSS.escape(id)}"]`) ?? null;
    },
    whole: (box: DOMRect) => clip === null || (box.top >= clip.top && box.bottom <= clip.bottom),
    /** How much of a tick the slots' clip cuts off at each end, as it is painted, px. */
    cut: (box: DOMRect): Cut => (clip === null ? NO_CUT : { top: Math.max(0, painted(clip.top) - painted(box.top)), bottom: Math.max(0, painted(box.top) + box.height - painted(clip.bottom)) }),
  };
};

/** A resting tick's centre as it is painted: a laid-out box is snapped to whole device pixels (a tick mid-slide has a fractional top), a transformed row is not. */
const painted = (y: number): number => {
  const device = window.devicePixelRatio || 1;
  return Math.round(y * device) / device;
};
const paintedCentre = (box: DOMRect): number => painted(box.top) + box.height / 2;

/** Lets go of the time-based animations under `el`, the opening's when it is closed halfway through. */
const letGo = (el: Element | null | undefined, subtree = false) => {
  el?.getAnimations?.({ subtree }).filter((a) => a.timeline === document.timeline && Number.isFinite(a.effect?.getComputedTiming().endTime)).forEach((a) => a.cancel());
};

/** A row's circle as it is drawn. */
const asDot = (mark: HTMLElement): Keyframe => {
  const { width, height, top, right, backgroundColor, clipPath } = getComputedStyle(mark);
  return { width, height, top, right, backgroundColor, ...(clipPath && clipPath !== "none" ? { clipPath } : {}) };
};

/** The two ends of a morph. A clip only where a tick is cut: a clip's edge is not snapped to device pixels as a box's is, so on a fractional position it would soften the mark. */
const morph = (from: Keyframe, to: Keyframe): Keyframe[] => (from.clipPath === to.clipPath || (from.clipPath && to.clipPath) ? [from, to] : [{ clipPath: insetOf(NO_CUT), ...from }, { clipPath: insetOf(NO_CUT), ...to }]);

/**
 * A row's circle as the resting tick it came from or goes to: the tick's own size, its end on the rail's x, its middle on the row's. By size, not by a scale: a scaled
 * circle is a thin ellipse, which is not the shape of a tick, and it would change shape in the frame the pane appears or goes. Null when there is nothing to morph.
 */
const asTick = (mark: HTMLElement, tick: HTMLElement | null, box: DOMRect | undefined, dotColumn: number, cut: Cut = NO_CUT): Keyframe | null => {
  const across = mark.offsetWidth;
  const width = box?.width || Number(mark.dataset.railRestW);
  const height = box?.height || TICK_H;
  if (!(across > 0) || !(width > 0)) return null;
  const { top, right, backgroundColor } = getComputedStyle(mark);
  return {
    // (centred on the mark's own height: a dot's is its width, a to-or-from arrow's shaft is a tick's)
    // (a dot sits in the middle of the dots' column, so its tick's end is half the rest of the column further right; a to-or-from shaft already ends
    // on the rail's x, and moving it would shift its chevron a pixel and a half as the morph lands: 2 Dec 2026, "slight layout shift")
    width: `${width}px`, height: `${height}px`, top: `${parseFloat(top) + (mark.offsetHeight - height) / 2}px`,
    right: `${parseFloat(right) - (mark.dataset.railRowHead ? 0 : (dotColumn - across) / 2)}px`,
    backgroundColor: tick ? getComputedStyle(tick).backgroundColor : backgroundColor,
    // A tick half past an end of the window is cut by the slots' clip, which a row is not: the mark is cut the same.
    ...(cut.top > 0 || cut.bottom > 0 ? { clipPath: insetOf(cut) } : {}),
  };
};

const FULL_CARD = `inset(-${SHADOW_ROOM}px -${SHADOW_ROOM}px -${SHADOW_ROOM}px -${SHADOW_ROOM}px round ${CARD_RADIUS}px)`;

export function openPane({ rowsId, cardId, railId, anchorSlot, pitch, cardFrom, dotColumn, bandId }: PaneOpening): () => void {
  // What it starts, so the caller can take it back: React runs a layout effect twice on mount under StrictMode, and a second opening read each
  // circle mid-morph, as the tick it was, and so morphed tick to tick and snapped to a circle at the end (30 Nov 2026: "ticks not animating").
  const started: Animation[] = [];
  const animate = (el: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions) => { started.push(el.animate(keyframes, options)); };
  const rows = document.getElementById(rowsId);
  const card = document.getElementById(cardId);
  const rail = document.getElementById(railId);
  if (rows && typeof rows.animate === "function") {
    // The rows start a tick apart, so at first they overlap: the anchored row, which the pointer is on, is drawn above its neighbours so it is the one under
    // the pointer (a press there jumps to it). Once spread, rows do not overlap, so it can stay there.
    const anchored = rows.querySelector<HTMLElement>(`[data-rail-row-slot="${anchorSlot}"]`);
    if (anchored) anchored.style.zIndex = "1";
    const anchoredTick = Number(anchored?.dataset.railAt ?? 0);
    const anchoredMid = anchored ? anchored.offsetTop + anchored.offsetHeight / 2 : 0;
    const ticks = restingTicks(rail);
    const top = painted(rows.getBoundingClientRect().top);
    const taken = new Set<HTMLElement>();
    // Read everything, then start everything: an animation of a size dirties the layout, and a read after it would lay the page out again, once per row.
    const read = Array.from(rows.querySelectorAll<HTMLElement>("[data-rail-row-slot]")).map((place) => {
      const tick = ticks.of(place);
      const box = tick?.getBoundingClientRect();
      const mid = place.offsetTop + place.offsetHeight / 2;
      // From its own resting tick where that is laid out, so the first frame is the rest state to the pixel; otherwise the place its tick would be at, from
      // the anchored row's, a tick apart per tick: a separator or an edge row has no tick of its own.
      const from = box && box.height > 0
        ? paintedCentre(box) - (top + mid)
        : (Number(place.dataset.railAt) - anchoredTick) * pitch - (mid - anchoredMid);
      const mark = place.querySelector<HTMLElement>("[data-rail-row-tick]");
      return { row: place.firstElementChild as HTMLElement | null, tick, from, mark, shape: mark ? asTick(mark, tick, box, dotColumn, box ? ticks.cut(box) : NO_CUT) : null, dot: mark ? asDot(mark) : null, text: place.querySelector<HTMLElement>("[data-rail-row-text]") };
    });
    for (const { row, tick, from, mark, shape, dot, text } of read) {
      if (row && from !== 0) animate(row, [{ transform: `translateY(${from}px)` }, { transform: "none" }], { duration: SPREAD_MS, easing: SPREAD_EASE });
      if (tick) taken.add(tick);
      // The circle starts as the resting tick it came from, its end on the rail's x, and rounds out as the rows spread (2026-11-08: "ticks at rest, circles in pane").
      if (mark && shape && dot) animate(mark, morph(shape, dot), { duration: SPREAD_MS, easing: SPREAD_EASE });
      if (text) animate(text, [{ opacity: 0, transform: `translateX(${TEXT_FROM_PX}px)` }, { opacity: 1, transform: "none" }], {
        duration: TEXT_MS, delay: TEXT_DELAY_MS, easing: easing.easeStandard, fill: "backwards",
      });
    }
    for (const tick of Array.from(rail?.querySelectorAll<HTMLElement>("[data-rail-stack] [data-rail-tick]") ?? [])) {
      if (!taken.has(tick)) animate(tick, [{ opacity: 1 }, { opacity: 0 }], { duration: SPREAD_MS, easing: SPREAD_EASE });
    }
  }
  if (rail && typeof rail.animate === "function") {
    for (const arrow of Array.from(rail.querySelectorAll<HTMLElement>("[data-rail-scroll-arrows]"))) {
      animate(arrow, [{ opacity: 0 }, { opacity: 1 }], { duration: TEXT_MS, delay: TEXT_DELAY_MS, easing: easing.easeStandard, fill: "backwards" });
    }
  }
  if (card && typeof card.animate === "function") {
    const { top, bottom, left } = cardFrom;
    // From nothing, so its first frame is the rail at rest; the close ends the same way.
    animate(card, [{ clipPath: `inset(${top}px 0px ${bottom}px ${left}px round ${CARD_RADIUS}px)`, opacity: 0 }, { clipPath: FULL_CARD, opacity: 1 }], { duration: SPREAD_MS, easing: SPREAD_EASE });
  }
  const band = document.getElementById(bandId);
  if (band && typeof band.animate === "function") animate(band, [{ opacity: 1 }, { opacity: 0 }], { duration: BAND_MS, easing: easing.easeStandard });
  return () => { for (const a of started) a.cancel(); };
}

export interface PaneClosed {
  ms: number;
  /** Settles when the rows have landed; null where that cannot be known. */
  finished: Promise<void> | null;
  /** Drops what the close holds on the resting ticks. For the moment the pane has gone and the ticks are drawn by their own styles again. */
  release: () => void;
  /** Runs the close backwards from where it is, back to the open pane; settles when it is there. */
  reverse: () => Promise<void>;
  /** The window moved while it closes: the rows follow the ticks, and ticks that came or went fade. */
  retrack: () => void;
}

export interface PaneClosing {
  rowsId: string;
  cardId: string;
  railId: string;
  pitch: number;
  dotColumn: number;
  bandId: string;
}

/**
 * The opening in reverse (2026-11-08: "the circle should turn back into ticks, the spacing back to normal, and rest transitions as well"): the text goes first, the
 * rows close up onto their resting ticks while each circle turns back into its tick, the dock settles, and the card shrinks back to the rail. Where each row lands is
 * read from its own resting tick, laid out and invisible under the pane, so the last frame is the rest state whatever the pane scrolled to in between. A
 * resting tick no row can land on cleanly (2026-11-08: "some ticks are instantly shown back") fades in where it is. Returns null when there is nothing to animate.
 */
export function closePane({ rowsId, cardId, railId, pitch, dotColumn, bandId }: PaneClosing): PaneClosed | null {
  const rows = document.getElementById(rowsId);
  const card = document.getElementById(cardId);
  const rail = document.getElementById(railId);
  if (!rows || !rail || typeof rows.animate !== "function") return null;
  const tops = painted(rows.getBoundingClientRect().top);
  const ticks = restingTicks(rail);
  const places = Array.from(rows.querySelectorAll<HTMLElement>("[data-rail-row-slot]")).map((place) => {
    const tick = ticks.of(place);
    const box = tick?.getBoundingClientRect();
    return { place, tick, box, along: Number(place.dataset.railAt), at: tops + place.offsetTop + place.offsetHeight / 2, target: box ? paintedCentre(box) : null };
  });
  const known = places.filter((p) => p.target !== null) as (typeof places[number] & { target: number })[];
  if (known.length === 0) return null;
  // Closed while it is still opening, everything starts from where it is, not from the open pane: read here, with the opening still applied, and the opening then let go.
  const band = document.getElementById(bandId);
  const now = (el: Element | null | undefined): CSSStyleDeclaration | null => (el ? getComputedStyle(el) : null);
  const started = places.map(({ place, tick, box }) => ({
    row: now(place.firstElementChild)?.transform ?? "none",
    opacity: Number(now(place.firstElementChild)?.opacity ?? 1),
    text: now(place.querySelector("[data-rail-row-text]")),
    mark: place.querySelector<HTMLElement>("[data-rail-row-tick]"),
    tick,
    box,
  })).map((was) => ({ ...was, dot: was.mark ? asDot(was.mark) : null, shape: was.mark ? asTick(was.mark, was.tick, was.box, dotColumn, was.box ? ticks.cut(was.box) : NO_CUT) : null, textFrom: { opacity: was.text?.opacity ?? "1", transform: was.text?.transform ?? "none" } }));
  const cardNow = now(card);
  const cardFrom = { clipPath: cardNow?.clipPath && cardNow.clipPath !== "none" ? cardNow.clipPath : FULL_CARD, opacity: Number(cardNow?.opacity ?? 1) };
  const bandFrom = band?.getAnimations?.().length ? Number(getComputedStyle(band).opacity) : 0;
  const resting = Array.from(rail.querySelectorAll<HTMLElement>("[data-rail-stack] [data-rail-tick]")).map((el) => ({ el, from: Number(getComputedStyle(el).opacity) }));
  const arrows = Array.from(rail.querySelectorAll<HTMLElement>("[data-rail-scroll-arrows]")).map((el) => ({ el, from: Number(getComputedStyle(el).opacity) }));
  const lowest = Math.min(...known.map((p) => p.target));
  const highest = Math.max(...known.map((p) => p.target));
  const cardBox = card?.getBoundingClientRect();
  const cardTo = cardBox ? {
    top: Math.max(0, lowest - pitch - cardBox.top),
    bottom: Math.max(0, cardBox.bottom - highest - pitch),
    left: Math.max(0, cardBox.width - (rail.getBoundingClientRect().right - (known[0].place.querySelector<HTMLElement>("[data-rail-row-tick]")?.getBoundingClientRect().left ?? cardBox.right)) - TEXT_GAP),
  } : null;
  letGo(rows, true);
  letGo(card);
  letGo(band);
  [...resting, ...arrows].forEach(({ el }) => letGo(el));
  const played: Animation[] = [];
  const all: Animation[] = [];
  const run = (el: Element, frames: Keyframe[], timing: KeyframeAnimationOptions): Animation => {
    const a = el.animate(frames, timing);
    all.push(a);
    return a;
  };
  const landed = new Map<HTMLElement, number>();
  const pairs: { row: HTMLElement; tick: HTMLElement; wasCut: boolean }[] = [];
  for (const [k, { place, tick, box, along, at, target }] of places.entries()) {
    const was = started[k];
    // A row with no tick to land on (an end row, a separator, a message the window has moved past) goes to where its tick would be, kept to the stack, and fades.
    const lands = !!tick && !!box;
    if (lands) landed.set(tick, box.top);
    const nearest = known.reduce((a, b) => (Math.abs(b.along - along) < Math.abs(a.along - along) ? b : a));
    const landing = target ?? Math.max(lowest, Math.min(highest, nearest.target + (along - nearest.along) * pitch));
    const row = place.firstElementChild as HTMLElement | null;
    const hold = { duration: CLOSE_MS, easing: SPREAD_EASE, fill: "forwards" as const };
    if (row && lands) {
      const { top: cutTop, bottom: cutBottom } = ticks.cut(box);
      pairs.push({ row, tick, wasCut: cutTop > 0 || cutBottom > 0 });
    }
    if (row) run(row, !lands
      ? [{ transform: was.row, opacity: was.opacity }, { transform: `translateY(${landing - at}px)`, opacity: 0 }]
      : [{ transform: was.row, opacity: was.opacity }, { transform: `translateY(${landing - at}px)`, opacity: 1 }], hold);
    // The dock's own transform, whatever it is now, settles to none.
    const dock = place.style.transform;
    if (dock) run(place, [{ transform: dock, transformOrigin: place.style.transformOrigin }, { transform: "none", transformOrigin: place.style.transformOrigin }], hold);
    if (was.mark && was.dot && was.shape) played.push(run(was.mark, morph(was.dot, was.shape), hold));
    const text = place.querySelector<HTMLElement>("[data-rail-row-text]");
    if (text) run(text, [was.textFrom, { opacity: 0, transform: `translateX(${TEXT_FROM_PX}px)` }], { duration: TEXT_OUT_MS, easing: easing.easeStandard, fill: "forwards" });
  }
  // The ticks no row is landing on come back here, under the rows' own close; they are hidden until the pane has gone, so this holds them until then.
  const fades = resting.filter(({ el }) => !landed.has(el)).map(({ el, from }) => run(el, [{ opacity: from }, { opacity: 1 }], { duration: CLOSE_MS, easing: SPREAD_EASE, fill: "forwards" }));
  const fading = new Set(resting.filter(({ el }) => !landed.has(el)).map(({ el }) => el));
  for (const { el, from } of arrows) run(el, [{ opacity: from }, { opacity: 0 }], { duration: TEXT_OUT_MS, fill: "forwards" });
  if (card && cardTo) {
    const { top, bottom, left } = cardTo;
    run(
      card,
      [
        cardFrom,
        { clipPath: `inset(${top}px 0px ${bottom}px ${left}px round ${CARD_RADIUS}px)`, opacity: 0 },
      ],
      { duration: CLOSE_MS, easing: SPREAD_EASE, fill: "forwards" },
    );
  }
  if (band) run(band, [{ opacity: bandFrom }, { opacity: 1 }], { duration: CLOSE_MS, easing: easing.easeStandard, fill: "backwards" });
  // The rows land when their animations end, a frame or two after this call (an animation starts with the next frame), so that is what ends the close.
  const finished = Promise.all(played.map((a) => a.finished)).then(() => undefined);
  const timeLeft = () => Math.max(16, CLOSE_MS - Number(played[0]?.currentTime ?? 0));
  const gone = new Set<HTMLElement>();
  const retrack = () => {
    // Each row follows its own tick, and a row whose tick has left the slots fades as the tick that takes over from it fades in.
    const left = timeLeft();
    const again = restingTicks(rail);
    for (const { row, tick, wasCut } of pairs) {
      if (gone.has(row)) continue;
      const now = tick.isConnected ? tick.getBoundingClientRect() : null;
      // A mark already cut for where its tick was would be cut in the wrong place now: it is one of those that fades.
      if (now && !wasCut && again.whole(now)) {
        // Through the `translate` property, which adds to the close's own transform and is painted to the same pixel as this row's tick.
        row.style.translate = `0px ${painted(now.top) - painted(landed.get(tick) ?? now.top)}px`;
        continue;
      }
      gone.add(row);
      run(row, [{ opacity: Number(getComputedStyle(row).opacity) }, { opacity: 0 }], { duration: left, fill: "forwards" });
      if (now && !fading.has(tick)) {
        fading.add(tick);
        fades.push(run(tick, [{ opacity: 0 }, { opacity: 1 }], { duration: left, fill: "forwards" }));
      }
    }
    for (const tick of Array.from(rail.querySelectorAll<HTMLElement>("[data-rail-stack] [data-rail-tick]"))) {
      if (landed.has(tick) || fading.has(tick)) continue;
      fading.add(tick);
      fades.push(run(tick, [{ opacity: 0 }, { opacity: 1 }], { duration: left, fill: "forwards" }));
    }
  };
  const reverse = (): Promise<void> => {
    all.forEach((a) => a.reverse());
    for (const { row } of pairs) {
      const followed = row.style.translate;
      if (!followed) continue;
      row.style.translate = "";
      all.push(row.animate([{ translate: followed }, { translate: "0px 0px" }], { duration: CLOSE_MS - timeLeft() + 16, easing: SPREAD_EASE }));
    }
    return Promise.all(all.map((a) => a.finished.catch(() => undefined))).then(() => {
      all.forEach((a) => a.cancel());
    });
  };
  return { ms: CLOSE_MS, finished: played.every((a) => a.finished) ? finished : null, release: () => fades.forEach((a) => a.cancel()), reverse, retrack };
}
