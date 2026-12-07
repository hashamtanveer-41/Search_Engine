"use client"

import * as React from "react"
import { cn } from "../lib/utils"
import { ChevronRightIcon } from "lucide-react"
import { Accordion as AccordionPrimitive } from "radix-ui"

function Accordion({
  ...props
}: React.ComponentProps<typeof AccordionPrimitive.Root>) {
  return <AccordionPrimitive.Root data-slot="accordion" {...props} />
}

function AccordionItem({
  className,
  ...props
}: React.ComponentProps<typeof AccordionPrimitive.Item>) {
  return (
    <AccordionPrimitive.Item
      data-slot="accordion-item"
      className={cn("border-b last:border-b-0", className)}
      {...props}
    />
  )
}

function AccordionTrigger({
  className,
  headerClassName,
  children,
  ...props
}: React.ComponentProps<typeof AccordionPrimitive.Trigger> & {
  /** The heading round the trigger: `min-w-0 flex-1` lets it fill a row that has more after it (a band's progress). */
  headerClassName?: string
}) {
  return (
    <AccordionPrimitive.Header className={cn("flex", headerClassName)}>
      {/* Custom (0.13): the chevron leads the label and turns a quarter as it opens (a transition, so a
          click mid-turn turns it back from where it is); the row takes a fill under the pointer, not an
          underline. */}
      <AccordionPrimitive.Trigger
        data-slot="accordion-trigger"
        data-row-press
        className={cn(
          "my-1 flex flex-1 items-start gap-2 rounded-md px-2 py-2 text-left text-sm font-semibold ui-row-focus outline-none hover:bg-accent disabled:pointer-events-none disabled:opacity-50 [&[data-state=open]>svg]:rotate-90",
          className
        )}
        {...props}
      >
        <ChevronRightIcon aria-hidden className="pointer-events-none size-4 shrink-0 translate-y-0.5 transition-transform duration-(--dur-quick) ease-(--ease-settle)" />
        {children}
      </AccordionPrimitive.Trigger>
    </AccordionPrimitive.Header>
  )
}

function AccordionContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof AccordionPrimitive.Content>) {
  return (
    // Custom: always mounted, and opened by a spring (lib/motion, installOpenSprings), so a click
    // while it moves reverses it from where it is. No padding of its own: what it holds adds its own
    // (a gap from the trigger, a row's inset), so a hover on the trigger never runs into the content.
    <AccordionPrimitive.Content
      forceMount
      data-slot="accordion-content"
      className="text-sm"
      {...props}
    >
      <div className="min-h-0 overflow-hidden">
        <div data-slot="accordion-body" className={className}>{children}</div>
      </div>
    </AccordionPrimitive.Content>
  )
}

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent }
