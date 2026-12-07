"use client"

import * as React from "react"
import { cn } from "../lib/utils"
import { Checkbox as CheckboxPrimitive } from "radix-ui"
import { useFieldControl } from "./field-context"
import type { ProjectColour } from "../lib/palette"

const BOX =
  "peer size-4 shrink-0 rounded-[4px] border border-input shadow-xs transition-[background-color,border-color,box-shadow,scale] duration-(--dur-quick) outline-none active:scale-90 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/35 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground dark:bg-field aria-invalid:focus-visible:ring-destructive/35 dark:data-[state=checked]:bg-primary"

/** Custom (3 Dec 2026: "use the kits checkbox, extend it to support custom colors"): checked in a workspace's own
 *  colour (lib/palette.ts PROJECT_COLOURS, the project-* tokens), its tick in on-tone (white in light, near black in dark: 3:1 on
 *  every one, palette.ts CONTRAST). Written out whole for Tailwind to find. */
const CHECKED_IN: Record<ProjectColour, string> = {
  blue: "data-[state=checked]:border-project-blue data-[state=checked]:bg-project-blue dark:data-[state=checked]:bg-project-blue data-[state=checked]:text-on-tone",
  amber: "data-[state=checked]:border-project-amber data-[state=checked]:bg-project-amber dark:data-[state=checked]:bg-project-amber data-[state=checked]:text-on-tone",
  violet: "data-[state=checked]:border-project-violet data-[state=checked]:bg-project-violet dark:data-[state=checked]:bg-project-violet data-[state=checked]:text-on-tone",
  teal: "data-[state=checked]:border-project-teal data-[state=checked]:bg-project-teal dark:data-[state=checked]:bg-project-teal data-[state=checked]:text-on-tone",
  pink: "data-[state=checked]:border-project-pink data-[state=checked]:bg-project-pink dark:data-[state=checked]:bg-project-pink data-[state=checked]:text-on-tone",
  green: "data-[state=checked]:border-project-green data-[state=checked]:bg-project-green dark:data-[state=checked]:bg-project-green data-[state=checked]:text-on-tone",
  orange: "data-[state=checked]:border-project-orange data-[state=checked]:bg-project-orange dark:data-[state=checked]:bg-project-orange data-[state=checked]:text-on-tone",
  lime: "data-[state=checked]:border-project-lime data-[state=checked]:bg-project-lime dark:data-[state=checked]:bg-project-lime data-[state=checked]:text-on-tone",
}

/** The tick (or, for a wrong answer, a cross). Each stroke draws itself in and out (styles.css, Motion). */
function Tick({ cross = false, className }: { cross?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("size-3.5 fill-none stroke-current stroke-[3] [stroke-linecap:round] [stroke-linejoin:round]", className)}>
      {cross
        ? <><path data-slot="checkbox-tick" pathLength={1} d="M7 7l10 10" /><path data-slot="checkbox-tick" pathLength={1} d="M17 7L7 17" /></>
        : <path data-slot="checkbox-tick" pathLength={1} d="M5 12.5l4.5 4.5L19 7.5" />}
    </svg>
  )
}

function Checkbox({
  className,
  color,
  ...props
}: Omit<React.ComponentProps<typeof CheckboxPrimitive.Root>, "color"> & {
  /** Checked in this workspace colour instead of the primary. */
  color?: ProjectColour
}) {
  // Custom: inside a Field or FieldCheck, its id and description come from it (field-context.ts).
  const wired = useFieldControl(props)
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      data-color={color}
      className={cn(BOX, color && CHECKED_IN[color], className)}
      {...wired}
    >
      {/* Custom: always mounted, so the tick can draw itself in and out (styles.css, Motion). */}
      <CheckboxPrimitive.Indicator
        forceMount
        data-slot="checkbox-indicator"
        className="grid place-content-center text-current"
      >
        <Tick />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}

/**
 * Custom: the checkbox's look without its control, for a row that is itself the control (an
 * answer option). With `morph`, what it shows unchecked (a letter) shrinks away as it fills and the
 * tick draws in, and back. `tone` marks a checked answer right (green tick) or wrong (red cross).
 */
function CheckboxMark({
  checked,
  morph,
  tone,
  color,
  className,
  ...props
}: Omit<React.ComponentProps<"span">, "children" | "color"> & { checked: boolean; morph?: React.ReactNode; tone?: "ok" | "bad"
  /** Checked in this workspace colour (as Checkbox's). */
  color?: ProjectColour }) {
  return (
    <span
      data-slot="checkbox"
      data-state={checked ? "checked" : "unchecked"}
      data-tone={tone}
      data-color={color}
      aria-hidden
      className={cn(
        BOX,
        "relative grid place-items-center",
        tone === "ok" && "data-[state=checked]:border-ok data-[state=checked]:bg-ok data-[state=checked]:text-on-tone dark:data-[state=checked]:bg-ok",
        tone === "bad" && "data-[state=checked]:border-bad data-[state=checked]:bg-bad data-[state=checked]:text-on-tone dark:data-[state=checked]:bg-bad",
        !tone && color && CHECKED_IN[color],
        className
      )}
      {...props}
    >
      {morph !== undefined && <span data-slot="checkbox-morph">{morph}</span>}
      <span data-slot="checkbox-indicator" className="absolute inset-0 grid place-items-center">
        <Tick cross={tone === "bad"} className="size-[62%]" />
      </span>
    </span>
  )
}

export { Checkbox, CheckboxMark, CHECKED_IN }
