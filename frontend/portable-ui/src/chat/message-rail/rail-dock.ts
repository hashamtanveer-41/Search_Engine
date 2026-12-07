// Carried over from the app's kit as it is (components/MessageRail/railDock.web.ts).
// Forked because the dock (round 9: "like a macos dock, sliding across even when zoomed should indicate the same type of motion") follows the pointer over the
// open pane every frame, which a render per pointer move would make slow. Each drawn row ([data-rail-row-slot]) keeps its place in the layout (its offset and
// height, which a time separator's own height changes) and is moved from it by railDock(): it grows about its tick's end, which stays on the rail's x, and the rows around make room, so the row
// under the pointer stays under it. Only the transform changes: the text keeps the one width RailPane gave it, which fits the pane at the largest size, so a
// row shows the same characters at every size and its author never leaves the pane (round 10: no ellipsis churn). The pointer is read
// against the rows' scroller, which nothing transforms, so the zoom that opens the pane does not skew it. The dock rises when the pointer comes onto the rows
// and settles when it leaves, over a short ease, rather than jumping.
import { RAIL_DOCK_PEAK, railDock } from "./rail-math";
const motion = { durFast: 120 } as const;

export interface RailDockOptions {
  /** From a row's end edge to its tick's end edge: rows grow about that point. */
  tickRight: number;
  /** Where the pointer is among the rows when the pane opens under it, in px from the rows' top; null when it did not open under a pointer. */
  at: number | null;
  /** How long the dock takes to rise there as the pane opens, ms. */
  riseMs: number;
}

/** How long the dock takes to rise and to settle. */
const EASE_MS = motion.durFast;

export function watchRailDock(contentId: string, { tickRight, at, riseMs }: RailDockOptions): () => void {
  const content = document.getElementById(contentId);
  const scroller = content?.closest<HTMLElement>("[data-rail-pane-scroll]") ?? null;
  if (!content || !scroller) return () => {};
  // A grown row reaches past its box sideways (it grows about its tick, which is short of the row's end); clipped there, it neither shows outside the pane nor
  // stretches what the pane can scroll. Up and down the pane keeps room for it (RAIL_DOCK_ROOM).
  const overflowWas = content.style.overflow;
  content.style.overflow = "clip";
  let frame = 0;
  // The pointer's height on the page while it is over the rows: the rows under it change when the pane scrolls under a still pointer, so where it is among
  // them is worked out per frame. `pointer` keeps the last place, which the dock settles about after the pointer leaves.
  let clientY: number | null = null;
  let pointer: number | null = at;
  // Opened under the pointer, the dock rises there with the opening (round 10), not at full size in its first frame; later rises and settles take EASE_MS.
  let strength = 0;
  let target = at === null ? 0 : 1;
  let rise = riseMs;
  let last = 0;
  // What was last written to each element, so a frame that changes nothing for a row writes nothing to it.
  const written = new WeakMap<HTMLElement, Partial<Record<"transform" | "transformOrigin", string>>>();
  const write = (el: HTMLElement, key: "transform" | "transformOrigin", value: string) => {
    const was = written.get(el) ?? {};
    if (was[key] === value) return;
    el.style[key] = value;
    written.set(el, { ...was, [key]: value });
  };

  const apply = (now: number) => {
    frame = 0;
    if (clientY !== null) pointer = clientY - scroller.getBoundingClientRect().top + scroller.scrollTop;
    if (strength !== target) {
      const step = (last ? now - last : 0) / rise;
      strength = target > strength ? Math.min(target, strength + step) : Math.max(target, strength - step);
      last = strength === target ? 0 : now;
      if (strength === target) rise = EASE_MS;
      if (strength !== target) schedule();
    }
    const width = content.clientWidth;
    const origin = width - tickRight;
    // Smoothstep: the rise and the settle start and end gently.
    const peak = 1 + (RAIL_DOCK_PEAK - 1) * strength * strength * (3 - 2 * strength);
    for (const row of Array.from(content.querySelectorAll<HTMLElement>("[data-rail-row-slot]"))) {
      if (pointer === null || peak === 1) {
        write(row, "transform", "");
        continue;
      }
      // Where the row is laid out (its own height: a time separator is shorter than a row), not where a row of that slot would be.
      const top = row.offsetTop;
      const { scale, shift } = railDock(top, top + row.offsetHeight, pointer, { peak });
      write(row, "transformOrigin", `${origin}px 50%`);
      write(row, "transform", `translateY(${shift.toFixed(2)}px) scale(${scale.toFixed(4)})`);
    }
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(apply);
  };
  const move = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    clientY = e.clientY;
    target = 1;
    schedule();
  };
  const leave = () => {
    clientY = null;
    target = 0;
    schedule();
  };
  // Rows the pane draws later (it scrolled, or took in older messages) take the dock at once.
  const scrolled = () => schedule();
  const added = new MutationObserver(schedule);
  added.observe(content, { childList: true });
  scroller.addEventListener("pointermove", move);
  scroller.addEventListener("pointerleave", leave);
  scroller.addEventListener("scroll", scrolled, { passive: true });
  if (at !== null) schedule();
  return () => {
    scroller.removeEventListener("pointermove", move);
    scroller.removeEventListener("pointerleave", leave);
    scroller.removeEventListener("scroll", scrolled);
    added.disconnect();
    if (frame) cancelAnimationFrame(frame);
    content.style.overflow = overflowWas;
  };
}
