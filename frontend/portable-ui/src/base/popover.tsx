"use client"

import * as React from "react"
import { cn } from "../lib/utils"
import { Popover as PopoverPrimitive } from "radix-ui"
import { PopContext, usePopRoot } from "../lib/motion"

function Popover({ open, defaultOpen, onOpenChange, ...props }: React.ComponentProps<typeof PopoverPrimitive.Root>) {
  // Custom: opens and closes on a spring (lib/motion), turning round from where it is.
  const { present, setOpen, pop } = usePopRoot(open, defaultOpen, onOpenChange)
  return <PopContext.Provider value={pop}><PopoverPrimitive.Root data-slot="popover" open={present} onOpenChange={setOpen} {...props} /></PopContext.Provider>
}

function PopoverTrigger({
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Trigger>) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
}

function PopoverContent({
  className,
  align = "center",
  sideOffset = 4,
  // Custom: 8 px clear of the screen's edges, and never wider than the screen (on a
  // phone a popover ran against the edge, part of it off the screen).
  collisionPadding = 8,
  // Custom: closes when the page or a list around it scrolls (lib/motion usePopRoot). `persistent` keeps it open, the rest of the screen
  // greyed and its trigger outlined on top, hidden only while the trigger is off the screen (1 Dec 2026). An extreme edge case,
  // warned of in development: a form, a sheet or a dialog almost always fits better. With no trigger, only a PopoverAnchor (a field's
  // suggestions, opening as the person types), it stays open as the page or the field scrolls with no shade and no warning, and still
  // opens and closes on its spring (3 Dec 2026).
  persistent = false,
  onCloseAutoFocus,
  style,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Content> & { persistent?: boolean }) {
  const pop = React.useContext(PopContext)
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        onCloseAutoFocus={(e: Event) => { onCloseAutoFocus?.(e); if (!e.defaultPrevented) pop?.returnFocus(e) }}
        data-slot="popover-content"
        ref={pop?.ref}
        style={{ ...pop?.style, ...style }}
        align={align}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        data-persistent={persistent ? "" : undefined}
        className={cn(
          "z-50 w-72 max-w-[calc(100vw-16px)] origin-(--radix-popover-content-transform-origin) rounded-md border bg-popover p-4 text-popover-foreground shadow-md outline-hidden",
          className
        )}
        {...props}
      />
    </PopoverPrimitive.Portal>
  )
}

function PopoverAnchor({
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Anchor>) {
  return <PopoverPrimitive.Anchor data-slot="popover-anchor" {...props} />
}

function PopoverHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="popover-header"
      className={cn("flex flex-col gap-1 text-sm", className)}
      {...props}
    />
  )
}

function PopoverTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return (
    <div
      data-slot="popover-title"
      className={cn("font-medium", className)}
      {...props}
    />
  )
}

function PopoverDescription({
  className,
  ...props
}: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="popover-description"
      className={cn("text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverAnchor,
  PopoverHeader,
  PopoverTitle,
  PopoverDescription,
}
