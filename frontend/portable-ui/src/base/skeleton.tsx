// Skeleton: the place something will be while it loads (29 Nov 2026: it replaces Either).
//
// On its own, a pulsing block: <Skeleton className="h-4 w-32" />. Given `loading`, it holds what loads:
// a pulsing block (or `placeholder`, any JSX, in place of the block) while `loading` is true, then its
// children in the same box. The box is the point: what loads must take the skeleton's size, so nothing
// round it moves when it arrives. In development it says so when it does not (the box changed size, or
// what loaded spills out of it) as an error; `allowResize` makes that a warning, for a place where it
// is meant to.
//
//   <Skeleton loading={!student} className="h-5 w-40">{student?.name}</Skeleton>
import * as React from "react"
import { cn } from "../lib/utils"

const inDevelopment = (import.meta as { env?: { DEV?: boolean } }).env?.DEV !== false

/** How a box's size changed between two looks, or null when it did not (within half a pixel). */
function sizeChange(before: { width: number; height: number }, el: HTMLElement): string | null {
  const after = el.getBoundingClientRect()
  const spills = el.scrollWidth > el.clientWidth + 0.5 || el.scrollHeight > el.clientHeight + 0.5
  const moved = Math.abs(after.width - before.width) > 0.5 || Math.abs(after.height - before.height) > 0.5
  if (!moved && !spills) return null
  const px = (r: { width: number; height: number }) => `${Math.round(r.width)}×${Math.round(r.height)}`
  return moved ? `${px(before)} while loading, ${px(after)} loaded` : `what loaded (${el.scrollWidth}×${el.scrollHeight}) spills out of its ${px(after)} box`
}

function Skeleton({
  loading,
  placeholder,
  allowResize = false,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  /** Given, it holds what loads: the skeleton while true, its children once false. */
  loading?: boolean
  /** What shows while loading in place of the pulsing block: any JSX (a "Loading…" row). */
  placeholder?: React.ReactNode
  /** What loads may take another size than the skeleton: a warning in development, not an error. */
  allowResize?: boolean
}) {
  const box = React.useRef<HTMLDivElement>(null)
  const wasLoading = React.useRef<{ width: number; height: number } | null>(null)
  const holds = loading !== undefined
  const empty = holds && !loading && (children === undefined || children === null || children === false)

  React.useLayoutEffect(() => {
    const el = box.current
    if (!inDevelopment || !holds || !el) return
    if (loading) { const r = el.getBoundingClientRect(); wasLoading.current = { width: r.width, height: r.height }; return }
    const before = wasLoading.current
    wasLoading.current = null
    const change = before && sizeChange(before, el)
    if (!change) return
    const say = allowResize ? console.warn : console.error
    say(`Skeleton changed size when it loaded (${change}): give it the size of what it holds${allowResize ? "" : ", or allowResize where it is meant to"}.`, el)
  }, [holds, loading, allowResize])

  if (empty) return null
  const block = !holds || (loading && placeholder === undefined)
  return (
    <div
      ref={box}
      data-slot="skeleton"
      data-loading={holds ? String(!!loading) : undefined}
      aria-busy={loading || undefined}
      className={cn(block && "animate-pulse rounded-md bg-accent", holds && "overflow-hidden", className)}
      {...props}
    >
      {holds ? (loading ? placeholder : children) : children}
    </div>
  )
}

export { Skeleton }
