"use client"

import * as React from "react"
import { cn } from "../lib/utils"
import { ScrollArrows } from "./scroll-arrows"
import { CheckIcon, ChevronDownIcon, ChevronUpIcon } from "lucide-react"
import { Select as SelectPrimitive } from "radix-ui"
import { followContentHeight, PopContext, usePopRoot } from "../lib/motion"
import { useFieldControl } from "./field-context"

/** The value of the placeholder's row (SelectPlaceholder): choosing it chooses nothing. */
const PLACEHOLDER = "\u0000placeholder"

function Select({ open, defaultOpen, onOpenChange, value, defaultValue, onValueChange, ...props }: React.ComponentProps<typeof SelectPrimitive.Root>) {
  // Custom: opens and closes on a spring (lib/motion), turning round from where it is.
  const root = usePopRoot(open, defaultOpen, onOpenChange)
  // Custom: always controlled here, so choosing the placeholder's row changes nothing (Radix would
  // take its value for a choice).
  const [own, setOwn] = React.useState(defaultValue ?? "")
  const choose = (next: string) => {
    if (next === PLACEHOLDER) return
    if (value === undefined) setOwn(next)
    onValueChange?.(next)
  }
  // Custom: the trigger's placeholder (SelectValue tells it), drawn as the open list's first row while nothing is chosen. Only
  // while it is open (and closing): a closed list's rows are still drawn, out of sight, as a form's hidden <option>s and for typing
  // to choose, and the placeholder is neither.
  const [words, setWords] = React.useState<React.ReactNode>(undefined)
  const chosen = value ?? own
  const hint = React.useMemo(() => ({ words, shown: root.present && chosen === "" && words != null && words !== false && words !== "" }), [words, chosen, root.present])
  return (
    <PopContext.Provider value={root.pop}>
      <TellPlaceholder.Provider value={setWords}>
        <PlaceholderContext.Provider value={hint}>
          <SelectPrimitive.Root data-slot="select" open={root.present} onOpenChange={root.setOpen} value={chosen} onValueChange={choose} {...props} />
        </PlaceholderContext.Provider>
      </TellPlaceholder.Provider>
    </PopContext.Provider>
  )
}

/** SelectValue tells its Select its placeholder (a context of its own, so the trigger does not draw again when it changes). */
const TellPlaceholder = React.createContext<((words: React.ReactNode) => void) | null>(null)
/** The trigger's placeholder, and whether the list draws it (nothing chosen). */
const PlaceholderContext = React.createContext<{ words: React.ReactNode; shown: boolean } | null>(null)
/** Set inside a list that already draws its trigger's placeholder, so a SelectPlaceholder in it draws nothing. */
const PlaceholderDrawn = React.createContext(false)

/** Custom (29 Nov 2026; 3 Dec 2026): the placeholder as the list's first row while nothing is chosen, so
 *  the list opens with it on the trigger (Radix lays the first row over the trigger when nothing is
 *  chosen) and it stays there until a value is chosen. Choosing it chooses nothing. SelectContent draws
 *  it by itself from the trigger's `<SelectValue placeholder>`: this one is only for a list whose trigger
 *  has none, and draws nothing where the list already draws the trigger's. */
function SelectPlaceholder(props: Omit<React.ComponentProps<typeof SelectPrimitive.Item>, "value">) {
  if (React.useContext(PlaceholderDrawn)) return null
  return <PlaceholderRow {...props} />
}

/** The placeholder's row: muted, said to be unavailable (aria-disabled) yet not disabled for Radix, which would then
 *  line the next row up with the trigger and the words would jump as the list opens. */
function PlaceholderRow({ className, children, ...props }: Omit<React.ComponentProps<typeof SelectPrimitive.Item>, "value">) {
  return (
    <SelectPrimitive.Item
      data-slot="select-placeholder"
      value={PLACEHOLDER}
      aria-disabled
      className={cn(
        "relative flex w-full cursor-default items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-sm text-muted-foreground outline-hidden select-none focus:bg-accent *:[span]:last:block *:[span]:last:min-w-0 *:[span]:last:truncate",
        className
      )}
      {...props}
    >
      {/* its words end in … as the trigger's do (the row's classes: Radix drops an ItemText's own) */}
      <SelectPrimitive.ItemText data-slot="select-placeholder-text">{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  )
}

function SelectGroup({
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Group>) {
  return <SelectPrimitive.Group data-slot="select-group" {...props} />
}

function SelectValue({
  placeholder,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Value>) {
  // Custom: its placeholder is also the open list's first row (3 Dec 2026), told before the list can draw
  const tell = React.useContext(TellPlaceholder)
  React.useLayoutEffect(() => { tell?.(placeholder) }, [tell, placeholder])
  React.useLayoutEffect(() => () => tell?.(undefined), [tell])
  return <SelectPrimitive.Value data-slot="select-value" placeholder={placeholder} {...props} />
}

/** Custom (3 Dec 2026: "dropdown size is fixed when created", "size should be given explicitly"): a select's
 *  width is named by whoever makes it, and nothing changes it: not the value chosen (it jumped between a long and a short one,
 *  the list opening somewhere else each time), not opening it, not what is in it. A long value ends in … inside it. "full" fills
 *  what holds it (a form's field); none grows past what holds it. */
const SELECT_WIDTHS = { xs: "w-32", sm: "w-40", md: "w-48", lg: "w-60", xl: "w-72", full: "w-full" } as const
type SelectWidth = keyof typeof SELECT_WIDTHS

function SelectTrigger({
  className,
  size = "default",
  width,
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Trigger> & {
  size?: "sm" | "default"
  /** Its width, fixed: xs 8rem, sm 10rem, md 12rem, lg 15rem, xl 18rem, full fills what holds it. Required: a select's width
   *  is never left to its value. */
  width: SelectWidth
}) {
  // Custom: inside a Field, its id and description come from the Field (field-context.ts).
  const wired = useFieldControl(props)
  return (
    <SelectPrimitive.Trigger
      {...wired}
      data-slot="select-trigger"
      data-size={size}
      data-width={width}
      // Custom: the value is a block that ends in an ellipsis when it is longer than the field (a flex box cannot; a long email
      // was cut mid-word, 1 Dec 2026), an icon in it inline before its words. Never wider than what holds it (min-w-0,
      // max-w-full): a long choice in a grid's column widened the field past the card and the screen (3 Dec 2026).
      className={cn(
        "flex min-w-0 max-w-full items-center justify-between gap-2 rounded-md border border-input bg-transparent px-3 py-2 text-sm whitespace-nowrap shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/35 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive data-[placeholder]:text-muted-foreground data-[size=default]:h-8 data-[size=sm]:h-7 pointer-coarse:data-[size=default]:h-11 pointer-coarse:data-[size=sm]:h-11 *:data-[slot=select-value]:block *:data-[slot=select-value]:min-w-0 *:data-[slot=select-value]:truncate [&_[data-slot=select-value]_svg]:inline [&_[data-slot=select-value]_svg]:me-2 [&_[data-slot=select-value]_svg]:align-[-0.125em] dark:bg-field dark:hover:bg-field aria-invalid:focus-visible:ring-destructive/35 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground",
        SELECT_WIDTHS[width],
        className
      )}
    >
      {children}
      <SelectPrimitive.Icon asChild>
        <ChevronDownIcon className="size-4 opacity-50" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  )
}

function SelectContent({
  className,
  children,
  position: asked = "item-aligned",
  align = "center",
  // Custom: as a menu's or a popover's, `persistent` keeps it open while the page scrolls, the rest greyed and its trigger outlined on top
  // (lib/motion usePopRoot; 2 Dec 2026: "any menu can be made persistent as well"). An extreme edge case, warned of in development.
  persistent = false,
  onCloseAutoFocus,
  style,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Content> & { persistent?: boolean }) {
  // (a persistent list hangs from its trigger, so it can follow it as the page scrolls: one laid over the trigger is placed once)
  const position = persistent ? "popper" : asked
  const pop = React.useContext(PopContext)
  // Custom: its box follows what is in it (rows coming, a row going) on a spring (lib/motion).
  const follow = React.useRef<() => void>(undefined)
  const list = React.useRef<HTMLDivElement>(null)
  const hint = React.useContext(PlaceholderContext)
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        onCloseAutoFocus={(e: Event) => { onCloseAutoFocus?.(e); if (!e.defaultPrevented) pop?.returnFocus(e) }}
        data-slot="select-content"
        data-position={position}
        data-persistent={persistent ? "" : undefined}
        ref={(el: HTMLDivElement | null) => {
          pop?.ref(el)
          follow.current?.()
          follow.current = el ? followContentHeight(el) : undefined
          // Custom: a list laid over its trigger lines its chosen (or first) option up with the trigger's
          // words. With no option to line up (it holds other things: a row saying it waits, say),
          // Radix leaves it unplaced, so it is put where its first row lies on the trigger, as a list's
          // would be (Radix places it, if it can, as this commit ends; a microtask runs after that).
          if (el && position === "item-aligned") queueMicrotask(() => placeOverTrigger(el))
        }}
        style={{ ...pop?.style, ...style }}
        className={cn(
          "relative z-50 max-h-(--radix-select-content-available-height) min-w-[8rem] origin-(--radix-select-content-transform-origin) overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md",
          // Custom: as wide as its widest row, never narrower than its trigger (Radix's min-width), so no row is cut; only a row
          // wider than the window less 10px a side ends in … (3 Dec 2026: rows were cut to a narrow trigger's width).
          // Laid over its trigger it stays on the trigger's words while it fits right of them, and moves left only when it cannot.
          position === "item-aligned" && "max-w-[calc(100vw-20px)]",
          position === "popper" &&
            "max-w-(--radix-select-content-available-width) data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1",
          className
        )}
        position={position}
        align={align}
        {...props}
      >
        {/* Custom: no scroll buttons in its flow (one coming or going moved the list, 1 Dec 2026):
            arrows laid over its edges, always there, as strong as how far it is scrolled. */}
        <SelectPrimitive.Viewport
          ref={list}
          // Custom: its height is what it opened at (3 Dec 2026): Radix grew a list laid over its trigger as it was
          // scrolled, its edge climbing up the screen before its rows moved; a scroll whose default is prevented it leaves alone
          // (the scroll itself is not stopped: it cannot be)
          onScroll={(e) => e.preventDefault()}
          data-slot="select-viewport"
          className={cn(
            "p-1",
            position === "popper" &&
              "h-[var(--radix-select-trigger-height)] w-full min-w-[var(--radix-select-trigger-width)] scroll-my-1"
          )}
        >
          {/* Custom: the trigger's placeholder as the first row while nothing is chosen (3 Dec 2026): the list
              laid over the trigger hid it. Every select gets it from its SelectValue's placeholder, none repeats the words. */}
          {hint?.shown && <PlaceholderRow>{hint.words}</PlaceholderRow>}
          <PlaceholderDrawn.Provider value={!!hint?.shown}>{children}</PlaceholderDrawn.Provider>
        </SelectPrimitive.Viewport>
        <ScrollArrows list={list} />
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  )
}

/** Puts a list Radix could not line up (nothing in it to line up) over its trigger: its first row on
 *  the trigger's, at least as wide as the trigger. */
function placeOverTrigger(el: HTMLElement) {
  const wrap = el.parentElement
  if (!wrap || !el.isConnected || wrap.style.top || wrap.style.bottom) return
  const id = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(el.id) : el.id.replace(/["\\]/g, "\\$&")
  const trigger = el.id ? el.ownerDocument.querySelector(`[aria-controls="${id}"]`) : null
  if (!trigger) return
  const t = trigger.getBoundingClientRect()
  const pad = el.querySelector<HTMLElement>("[data-slot='select-viewport']")
  const above = pad ? pad.getBoundingClientRect().top - el.getBoundingClientRect().top : 5
  Object.assign(wrap.style, { left: `${t.left}px`, top: `${t.top - above}px`, minWidth: `${t.width}px` })
}

function SelectLabel({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Label>) {
  return (
    <SelectPrimitive.Label
      data-slot="select-label"
      className={cn("px-2 py-1.5 text-xs text-muted-foreground", className)}
      {...props}
    />
  )
}

function SelectItem({
  className,
  children,
  detail,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Item> & {
  /** Custom: a muted note at the row's end (a count, a size), not part of its value: the trigger shows the row's words
   *  without it, typing to choose skips it, and on the copy of the trigger it fades as the list closes (styles.css). */
  detail?: React.ReactNode
}) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        "relative flex w-full cursor-default items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground *:[span]:last:block *:[span]:last:min-w-0 *:[span]:last:truncate [&>span:last-child_svg]:inline [&>span:last-child_svg]:me-2 [&>span:last-child_svg]:align-[-0.125em]",
        className
      )}
      {...props}
    >
      <span
        data-slot="select-item-indicator"
        className="absolute right-2 flex size-3.5 items-center justify-center"
      >
        <SelectPrimitive.ItemIndicator>
          <CheckIcon className="size-4" />
        </SelectPrimitive.ItemIndicator>
      </span>
      {/* (before the words in the page, so they stay the row's last span and end in …; drawn after them) */}
      {detail != null && detail !== false && (
        <span data-slot="select-item-detail" className="order-last ms-auto shrink-0 ps-3 text-xs text-muted-foreground tabular-nums">{detail}</span>
      )}
      {/* Custom: its words end in … where the row ends, as the trigger's do: a select closing draws its chosen row as the trigger,
          its words narrowing to the trigger's (lib/motion fitWords), so they never run under the tick (1 Dec 2026). */}
      <SelectPrimitive.ItemText data-slot="select-item-text">{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  )
}

function SelectSeparator({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Separator>) {
  return (
    <SelectPrimitive.Separator
      data-slot="select-separator"
      className={cn("pointer-events-none -mx-1 my-1 h-px bg-border", className)}
      {...props}
    />
  )
}

function SelectScrollUpButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollUpButton>) {
  return (
    <SelectPrimitive.ScrollUpButton
      data-slot="select-scroll-up-button"
      className={cn(
        "flex cursor-default items-center justify-center py-1",
        className
      )}
      {...props}
    >
      <ChevronUpIcon className="size-4" />
    </SelectPrimitive.ScrollUpButton>
  )
}

function SelectScrollDownButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollDownButton>) {
  return (
    <SelectPrimitive.ScrollDownButton
      data-slot="select-scroll-down-button"
      className={cn(
        "flex cursor-default items-center justify-center py-1",
        className
      )}
      {...props}
    >
      <ChevronDownIcon className="size-4" />
    </SelectPrimitive.ScrollDownButton>
  )
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectPlaceholder,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  type SelectWidth,
}
