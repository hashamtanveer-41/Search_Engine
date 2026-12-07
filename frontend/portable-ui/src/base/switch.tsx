"use client"

import * as React from "react"
import { cn } from "../lib/utils"
import { Switch as SwitchPrimitive } from "radix-ui"
import { useFieldControl } from "./field-context"
import { landing, MOTION, useDrag, useSpring } from "../lib/motion"

// Custom: the knob is a spring. A press flips it from wherever it is; it can also be dragged
// along the track, or flicked, and lands on the side the drag's speed carries it to.
//
// Its look (0.13): an outlined pill when off and a filled one when on, with a small round knob that
// slides and never changes shape. What it looks like follows where the knob is, not its state: the
// track's fill, its outline and the knob's colour are mixed by `--switch-p` (0 off, 1 on), which the
// spring writes each frame. So a knob held half way, or turned round mid-way, is a half-way switch,
// never one that has already jumped to its new colours. Held down, the knob grows a little.

/** Where the knob sits: its left (px into the track's inside) and its diameter. `p` is where it is
 *  (0 off, 1 on); a spring overshooting past either end is held at that end. */
export function switchLook(p: number, inner: number, size: number) {
  const t = Math.max(0, Math.min(1, p))
  const d = Math.min(size, inner)
  return { x: t * Math.max(0, inner - d), size: d }
}

function Switch({
  className,
  size = "default",
  onPointerDown,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root> & {
  size?: "sm" | "default"
}) {
  // Custom: inside a Field or FieldCheck, its id and description come from it (field-context.ts).
  const wired = useFieldControl(props)
  const root = React.useRef<HTMLButtonElement>(null)
  const thumb = React.useRef<HTMLSpanElement>(null)
  const draw = () => {
    const el = thumb.current
    const track = root.current
    if (!el || !track) return
    const pad = 3 // inside the 1 px outline
    const inner = Math.max(0, track.clientWidth - pad * 2)
    const base = Math.max(0, track.clientHeight - pad * 2)
    const look = switchLook(knob.value, inner, base)
    el.style.setProperty("--switch-x", `${look.x.toFixed(2)}px`)
    track.style.setProperty("--switch-p", Math.max(0, Math.min(1, knob.value)).toFixed(3))
  }
  const room = () => Math.max(1, (root.current?.clientWidth ?? 40) - (root.current?.clientHeight ?? 20))
  const knob = useSpring(props.checked ?? props.defaultChecked ? 1 : 0, () => draw())
  const on = () => root.current?.dataset.state === "checked"
  // Follows the state however it changes (a press, the keyboard, a parent), from where the knob is.
  React.useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    knob.jump(on() ? 1 : 0)
    draw()
    const watch = new MutationObserver(() => { if (!knob.held) knob.to(on() ? 1 : 0, { config: MOTION.knob.in }) })
    watch.observe(el, { attributes: true, attributeFilter: ["data-state"] })
    return () => watch.disconnect()
  }, [knob]) // eslint-disable-line react-hooks/exhaustive-deps
  const drag = useDrag({
    axis: "x",
    threshold: 3,
    onStart: () => { if (props.disabled) return false },
    onMove: (offset) => {
      knob.set(Math.max(0, Math.min(1, (on() ? 1 : 0) + offset / room())))
    },
    onEnd: (offset, velocity) => {
      const p = Math.max(0, Math.min(1, (on() ? 1 : 0) + offset / room()))
      const v = velocity / room()
      const end = landing(p, v, [0, 1])
      knob.to(end, { velocity: v })
      // After the drag's own click has been swallowed (lib/motion), so this one counts.
      if ((end === 1) !== on()) setTimeout(() => root.current?.click(), 0)
    },
  })
  return (
    <SwitchPrimitive.Root
      ref={root}
      data-slot="switch"
      data-size={size}
      onPointerDown={(e) => { onPointerDown?.(e); drag.onPointerDown(e) }}
      className={cn(
        // The track: outlined off, filled on, mixed by --switch-p (styles.css, "Switch"); padded 3 px inside
        // its 1 px outline, so the knob never touches its edge.
        "peer group/switch relative inline-flex shrink-0 items-center overflow-hidden rounded-full border p-[3px] outline-none touch-pan-y focus-visible:ring-[3px] focus-visible:ring-ring/35 disabled:cursor-not-allowed disabled:opacity-50 data-[size=default]:h-5 data-[size=default]:w-10 data-[size=sm]:h-4 data-[size=sm]:w-8 select-none [-webkit-touch-callout:none]",
        className
      )}
      {...wired}
    >
      <SwitchPrimitive.Thumb
        ref={thumb}
        data-slot="switch-thumb"
        className={cn(
          // Placed by switchLook; its colour mixed by --switch-p. Held, it grows (styles.css).
          "pointer-events-none absolute top-1/2 left-[3px] block translate-x-[var(--switch-x,0px)] -translate-y-1/2 rounded-full group-data-[size=default]/switch:size-3 group-data-[size=sm]/switch:size-2"
        )}
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
