// Carried over from the app's kit as it is (components/MessageRail/railPointer.web.ts).
// Forked because the resting rail needs where the pointer is over it (R11, R12), which a Pressable's hover does not say: the stack's ticks are marks, not
// buttons, so the rail is one tab stop and not one per tick (R25). One rect read per move, against the stack that does not move while it is read; nothing
// is measured during an animation, which is what drifted under browser zoom before (round 7).
export interface RailPointerHandlers {
  /** `y` is px from the stack's top; `buttons` the pointer's pressed buttons. */
  move(y: number, buttons: number): void;
  leave(): void;
}

/** Follows mouse and pen pointers over the element with this id. Touch is left to `onPress`, which has no hover. Returns the unsubscribe. */
export function watchRailPointer(id: string, handlers: RailPointerHandlers): () => void {
  const el = document.getElementById(id);
  if (!el) return () => {};
  const move = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    handlers.move(e.clientY - el.getBoundingClientRect().top, e.buttons);
  };
  const leave = (e: PointerEvent) => {
    if (e.pointerType !== "touch") handlers.leave();
  };
  el.addEventListener("pointerenter", move);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerleave", leave);
  return () => {
    el.removeEventListener("pointerenter", move);
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerleave", leave);
  };
}

/** Hands the vertical wheel over the element with this id to `onWheel`, in px (R10: the thread scrolls under the resting rail as anywhere over it). */
export function watchRailWheel(id: string, onWheel: (deltaY: number) => void): () => void {
  const el = document.getElementById(id);
  if (!el) return () => {};
  const wheel = (e: WheelEvent) => onWheel(e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * el.clientHeight : e.deltaY);
  el.addEventListener("wheel", wheel, { passive: true });
  return () => el.removeEventListener("wheel", wheel);
}

/** Calls `onOutside` for a press anywhere outside the element with this id: a touch-opened pane closes on a tap elsewhere (R28). */
export function watchOutsidePress(id: string, onOutside: () => void): () => void {
  const down = (e: PointerEvent) => {
    const el = document.getElementById(id);
    if (el && e.target instanceof Node && !el.contains(e.target)) onOutside();
  };
  document.addEventListener("pointerdown", down, true);
  return () => document.removeEventListener("pointerdown", down, true);
}
