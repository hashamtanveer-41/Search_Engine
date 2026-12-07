"use client"

import * as React from "react"
import { cn } from "../lib/utils"
import { Tooltip as TooltipPrimitive } from "radix-ui"
import { MOTION, PopContext, usePopRoot } from "../lib/motion"

function TooltipProvider({
  delayDuration = 0,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delayDuration={delayDuration}
      {...props}
    />
  )
}

function Tooltip({ open, defaultOpen, onOpenChange, instant, delayDuration, ...props }: React.ComponentProps<typeof TooltipPrimitive.Root> & {
  /** Custom: opens at once under the pointer, whatever its provider's delay: for a state said by an icon alone, whose words are the
   *  tooltip (3 Dec 2026: "icons with instant tooltips"). */
  instant?: boolean
}) {
  // Custom: opens and closes on a spring (lib/motion), turning round from where it is.
  const { present, setOpen, pop } = usePopRoot(open, defaultOpen, onOpenChange, MOTION.tooltip)
  return <PopContext.Provider value={pop}><TooltipPrimitive.Root data-slot="tooltip" data-instant={instant ? "" : undefined} open={present} onOpenChange={setOpen} delayDuration={instant ? 0 : delayDuration} {...props} /></PopContext.Provider>
}

// Custom: a tooltip opens on focus only when a key moved the focus there (Tab, Shift+Tab, an arrow in a row of buttons), never when a
// script did: a dialog or popover putting the focus on its first control as it opens, or giving it back to its opener as it closes,
// opened that control's tooltip by itself (3 Dec 2026: "sometimes when a popup is opened, it shows a tooltip of some
// element"). Pointing at it opens it as before. The keys are read before anything else sees them, so the focus a key moves, at once or
// in what that key's handler does, counts as the key's.
const MOVING_KEYS = new Set(["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"])
let movingKeyAt = -Infinity
if (typeof document !== "undefined") {
  document.addEventListener("keydown", (e) => { if (MOVING_KEYS.has(e.key)) movingKeyAt = e.timeStamp || performance.now() }, true)
}
/** The focus came from a key that moves it, just now (within a frame or two of the key). */
function focusedByKeys(e: React.FocusEvent) {
  const now = e.timeStamp || performance.now()
  return now - movingKeyAt < 100
}

function TooltipTrigger({
  onFocus,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Trigger>) {
  // Radix skips its own opening when this handler has called preventDefault (a focus event cannot be cancelled: nothing else changes)
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" onFocus={(e) => { onFocus?.(e); if (!focusedByKeys(e)) e.preventDefault() }} {...props} />
}

function TooltipContent({
  className,
  sideOffset = 0,
  children,
  style,
  tone,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Content> & {
  /** Custom: `bad` for what is about to destroy something (a delete waiting for its second
   *  press), red, its arrow too. */
  tone?: "bad"
}) {
  const pop = React.useContext(PopContext)
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        data-slot="tooltip-content"
        ref={pop?.ref}
        style={{ ...pop?.style, ...style }}
        sideOffset={sideOffset}
        data-tone={tone}
        className={cn(
          "z-50 w-fit origin-(--radix-tooltip-content-transform-origin) rounded-md bg-foreground px-2.5 py-1 text-xs text-balance text-background",
          // White on red; a deeper red in the dark theme, whose red is light.
          tone === "bad" && "bg-bad font-medium text-on-tone",
          className
        )}
        {...props}
      >
        {children}
        <TooltipPrimitive.Arrow className={cn("z-50 size-2.5 translate-y-[calc(-50%_-_2px)] rotate-45 rounded-[2px] bg-foreground fill-foreground transition-[background-color,fill] duration-(--dur-quick)", tone === "bad" && "bg-bad fill-bad")} />
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  )
}

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider }
