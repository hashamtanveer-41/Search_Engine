"use client"

import * as React from "react"
import { cn } from "../lib/utils"
import { Progress as ProgressPrimitive } from "radix-ui"
import { useSpring } from "../lib/motion"
import { TONE_FILL, type Tone } from "../lib/tone"

// Custom: the fill moves to a new value on a spring (lib/motion), from wherever it is, instead
// of a CSS transition; it is drawn at its value on the first frame.
// Custom: `tone` colours the bar by what it says (a quota near its end in warn, a failed upload in bad).
const TRACK: Record<Tone, string> = { neutral: "bg-neutral-line", info: "bg-info-line", ok: "bg-ok-line", warn: "bg-warn-line", bad: "bg-bad-line" }

function Progress({
  className,
  value,
  tone,
  ...props
}: React.ComponentProps<typeof ProgressPrimitive.Root> & { tone?: Tone }) {
  const fill = React.useRef<HTMLDivElement>(null)
  const draw = (v: number) => { if (fill.current) fill.current.style.transform = `translateX(-${100 - Math.max(0, Math.min(100, v))}%)` }
  const spring = useSpring(value || 0, draw)
  React.useEffect(() => { spring.to(value || 0) }, [spring, value])
  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      className={cn(
        "relative h-2 w-full overflow-hidden rounded-full",
        tone ? TRACK[tone] : "bg-track",
        className
      )}
      // Custom: the value goes to Radix too, so the bar says it (aria-valuenow); null is indeterminate.
      value={value}
      data-tone={tone}
      {...props}
    >
      <ProgressPrimitive.Indicator
        ref={(el) => { fill.current = el; if (el) draw(spring.value) }}
        data-slot="progress-indicator"
        className={cn("h-full w-full flex-1", tone ? TONE_FILL[tone] : "bg-primary")}
      />
    </ProgressPrimitive.Root>
  )
}

export { Progress }
