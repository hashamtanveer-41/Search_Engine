import * as React from "react"
import { ChevronDownIcon, ChevronUpIcon } from "lucide-react"

import { cn } from "../lib/utils"

/** How far a pointer resting on an arrow scrolls the list a frame (px). */
const STEP = 4

/** How strong an edge's arrow is with `p` (0 to 1) of the list past it: a quarter as soon as there is
 *  any, whole with all of it. */
export function arrowStrength(p: number) {
  if (p <= 0) return 0
  return p < 0.02 ? (p / 0.02) * 0.25 : Math.min(1, 0.25 + 0.75 * ((p - 0.02) / 0.98))
}

/**
 * A scrolling list's arrows (1 Dec 2026: "remove shim from all, instead just show arrow
 * instead, when can scroll"; then "always keep the arrow above, and fade it in progressively ...
 * binding to the scroll percent"): on a list longer than its box, an arrow at its top and one at its
 * bottom, always there, laid over the list's edges in the menu's own colour so nothing moves as it
 * scrolls, each as strong as how much of the list is past its edge: the top one none at the top and
 * whole at the end, the bottom one the other way. A pointer resting on one scrolls that way. Put it in
 * the positioned box the list scrolls in, with a ref to the list.
 */
function ScrollArrows({ list, className }: { list: React.RefObject<HTMLElement | null>; className?: string }) {
  const [overflows, setOverflows] = React.useState(false)
  const up = React.useRef<HTMLDivElement>(null)
  const down = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const el = list.current
    if (!el) return
    // read on the next frame, once however many times it is asked for: read as the list opens, it made the browser work out
    // the whole page's styles again between each of the changes opening it makes to the page (the page's scroll lock, its
    // pointer), half a second on a long page on a phone (3 Dec 2026)
    let frame = 0
    const measure = () => { if (!frame) frame = requestAnimationFrame(read) }
    const read = () => {
      frame = 0
      const max = el.scrollHeight - el.clientHeight
      setOverflows(max > 1)
      const p = max > 1 ? Math.min(1, Math.max(0, el.scrollTop / max)) : 0
      // written straight to the page on each scroll, not through a render
      const show = (a: HTMLDivElement | null, o: number) => {
        if (!a) return
        a.style.opacity = o.toFixed(3)
        a.style.pointerEvents = o > 0 ? "" : "none"
      }
      show(up.current, arrowStrength(p))
      show(down.current, arrowStrength(1 - p))
    }
    measure()
    el.addEventListener("scroll", read, { passive: true })
    const sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure)
    sizes?.observe(el)
    for (const c of el.children) sizes?.observe(c)
    const rows = typeof MutationObserver === "undefined" ? null : new MutationObserver(measure)
    rows?.observe(el, { childList: true, subtree: true })
    return () => { cancelAnimationFrame(frame); el.removeEventListener("scroll", read); sizes?.disconnect(); rows?.disconnect() }
  }, [list, overflows])
  if (!overflows) return null
  return (
    <>
      <Arrow ref={up} list={list} way={-1} className={className} />
      <Arrow ref={down} list={list} way={1} className={className} />
    </>
  )
}

function Arrow({ ref, list, way, className }: { ref: React.Ref<HTMLDivElement>; list: React.RefObject<HTMLElement | null>; way: 1 | -1; className?: string }) {
  const frame = React.useRef(0)
  const stop = () => { cancelAnimationFrame(frame.current); frame.current = 0 }
  const go = () => {
    stop()
    const step = () => {
      const el = list.current
      if (!el) return
      el.scrollTop += way * STEP
      frame.current = requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)
  }
  React.useEffect(() => stop, [])
  const Icon = way < 0 ? ChevronUpIcon : ChevronDownIcon
  return (
    <div
      ref={ref}
      aria-hidden
      // none until the list is read, on the frame after it comes (a constant, so a render never writes it again)
      style={{ opacity: 0 }}
      data-slot="scroll-arrow"
      data-edge={way < 0 ? "top" : "bottom"}
      className={cn(
        "absolute inset-x-0 z-10 flex cursor-default items-center justify-center bg-popover py-1 text-popover-foreground",
        way < 0 ? "top-0 rounded-t-[inherit]" : "bottom-0 rounded-b-[inherit]",
        className
      )}
      onPointerEnter={go}
      onPointerLeave={stop}
      onPointerDown={(e) => e.preventDefault()}
    >
      <Icon className="size-4" />
    </div>
  )
}

export { ScrollArrows }
