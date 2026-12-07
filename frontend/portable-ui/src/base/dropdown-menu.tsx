"use client"

import * as React from "react"
import { cn } from "../lib/utils"
import { ScrollArrows } from "./scroll-arrows"
import { CheckIcon, ChevronDownIcon, ChevronRightIcon, CircleIcon } from "lucide-react"
import { DropdownMenu as DropdownMenuPrimitive } from "radix-ui"
import { followContentHeight, PopContext, usePopRoot } from "../lib/motion"

function DropdownMenu({ open, defaultOpen, onOpenChange, ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Root>) {
  // Custom: opens and closes on a spring (lib/motion), turning round from where it is.
  const { present, setOpen, pop } = usePopRoot(open, defaultOpen, onOpenChange)
  return <PopContext.Provider value={pop}><DropdownMenuPrimitive.Root data-slot="dropdown-menu" open={present} onOpenChange={setOpen} {...props} /></PopContext.Provider>
}

function DropdownMenuPortal({
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Portal>) {
  return (
    <DropdownMenuPrimitive.Portal data-slot="dropdown-menu-portal" {...props} />
  )
}

function DropdownMenuTrigger({
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Trigger>) {
  return (
    <DropdownMenuPrimitive.Trigger
      data-slot="dropdown-menu-trigger"
      {...props}
    />
  )
}

function DropdownMenuContent({
  className,
  sideOffset = 4,
  // Custom: 8 px clear of the screen's edges, never wider than the screen (as PopoverContent).
  collisionPadding = 8,
  // Custom: closes when the page or a list around it scrolls (lib/motion usePopRoot). `persistent` keeps it open, the rest of the screen
  // greyed and its trigger outlined on top, hidden only while the trigger is off the screen (1 Dec 2026). An extreme edge case,
  // warned of in development: a form, a sheet or a dialog almost always fits better.
  persistent = false,
  children,
  onOpenAutoFocus,
  onCloseAutoFocus,
  style,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Content> & { persistent?: boolean; onOpenAutoFocus?: (e: Event) => void }) {
  const pop = React.useContext(PopContext)
  // Custom: its box follows what is in it (items coming, one going) on a spring (lib/motion).
  const follow = React.useRef<() => void>(undefined)
  const list = React.useRef<HTMLDivElement>(null)
  return (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.Content
        // Radix's menu takes onOpenAutoFocus (its FocusScope's) though DropdownMenu's types leave it out.
        {...{ onOpenAutoFocus: (e: Event) => { onOpenAutoFocus?.(e); if (!e.defaultPrevented) openAt(e, list.current) } } as object}
        onCloseAutoFocus={(e: Event) => { onCloseAutoFocus?.(e); if (!e.defaultPrevented) pop?.returnFocus(e) }}
        data-slot="dropdown-menu-content"
        ref={(el: HTMLDivElement | null) => {
          pop?.ref(el)
          follow.current?.()
          follow.current = el ? followContentHeight(el) : undefined
        }}
        style={{ ...pop?.style, ...style }}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        data-persistent={persistent ? "" : undefined}
        className={cn(
          "relative z-50 flex max-h-(--radix-dropdown-menu-content-available-height) max-w-[calc(100vw-16px)] min-w-[8rem] origin-(--radix-dropdown-menu-content-transform-origin) flex-col overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md",
          className
        )}
        {...props}
      >
        {/* Custom: the list scrolls inside the box (so it can fade at its edges without the mask
            also clipping the menu's border and shadow), with an arrow at an edge it can scroll past. */}
        <div ref={list} data-slot="dropdown-menu-scroll" className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-1">{children}</div>
        <ScrollArrows list={list} />
      </DropdownMenuPrimitive.Content>
    </DropdownMenuPrimitive.Portal>
  )
}

/** Custom: a menu opens on its item marked `openAt` (DropdownMenuItem), the one picked last or the one you are on, when it has one: that
 *  item has the keyboard, and the list is scrolled to bring it to its middle (as far as the list goes), not left at the top of a long list
 *  with it out of sight (3 Dec 2026). Again on the next frame, once the menu is placed and its height known; the list's own
 *  scroll, which its arrows (ScrollArrows) follow. */
function openAt(e: Event | null, list: HTMLElement | null) {
  const item = list?.querySelector<HTMLElement>("[data-open-at]")
  if (!item) return
  e?.preventDefault()
  item.focus({ preventScroll: true })
  const centre = () => { if (item.isConnected) item.scrollIntoView({ block: "center", inline: "nearest" }) }
  centre()
  requestAnimationFrame(centre)
}

function DropdownMenuGroup({
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Group>) {
  return (
    <DropdownMenuPrimitive.Group data-slot="dropdown-menu-group" {...props} />
  )
}

function DropdownMenuItem({
  className,
  inset,
  variant = "default",
  openAt,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Item> & {
  inset?: boolean
  variant?: "default" | "destructive"
  /** Custom: the menu opens on this item, in view and with the keyboard (one per menu: the one picked last or the one you are on). */
  openAt?: boolean
}) {
  return (
    <DropdownMenuPrimitive.Item
      data-slot="dropdown-menu-item"
      data-open-at={openAt ? "" : undefined}
      data-inset={inset}
      data-variant={variant}
      className={cn(
        "relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 pointer-coarse:py-3 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[inset]:pl-8 data-[variant=destructive]:text-destructive data-[variant=destructive]:focus:bg-bad-soft data-[variant=destructive]:focus:text-destructive dark:data-[variant=destructive]:focus:bg-bad-soft [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground data-[variant=destructive]:*:[svg]:text-destructive!",
        className
      )}
      {...props}
    />
  )
}

function DropdownMenuCheckboxItem({
  className,
  children,
  checked,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.CheckboxItem>) {
  return (
    <DropdownMenuPrimitive.CheckboxItem
      data-slot="dropdown-menu-checkbox-item"
      className={cn(
        "relative flex cursor-default items-center gap-2 rounded-sm py-1.5 pointer-coarse:py-3 pr-2 pl-8 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      checked={checked}
      {...props}
    >
      <span className="pointer-events-none absolute left-2 flex size-3.5 items-center justify-center">
        <DropdownMenuPrimitive.ItemIndicator>
          <CheckIcon className="size-4" />
        </DropdownMenuPrimitive.ItemIndicator>
      </span>
      {children}
    </DropdownMenuPrimitive.CheckboxItem>
  )
}

function DropdownMenuRadioGroup({
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.RadioGroup>) {
  return (
    <DropdownMenuPrimitive.RadioGroup
      data-slot="dropdown-menu-radio-group"
      {...props}
    />
  )
}

function DropdownMenuRadioItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.RadioItem>) {
  return (
    <DropdownMenuPrimitive.RadioItem
      data-slot="dropdown-menu-radio-item"
      className={cn(
        "relative flex cursor-default items-center gap-2 rounded-sm py-1.5 pointer-coarse:py-3 pr-2 pl-8 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    >
      <span className="pointer-events-none absolute left-2 flex size-3.5 items-center justify-center">
        <DropdownMenuPrimitive.ItemIndicator>
          <CircleIcon className="size-2 fill-current" />
        </DropdownMenuPrimitive.ItemIndicator>
      </span>
      {children}
    </DropdownMenuPrimitive.RadioItem>
  )
}

function DropdownMenuLabel({
  className,
  inset,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Label> & {
  inset?: boolean
}) {
  return (
    <DropdownMenuPrimitive.Label
      data-slot="dropdown-menu-label"
      data-inset={inset}
      className={cn(
        "px-2 py-1.5 text-sm font-medium data-[inset]:pl-8",
        className
      )}
      {...props}
    />
  )
}

function DropdownMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Separator>) {
  return (
    <DropdownMenuPrimitive.Separator
      data-slot="dropdown-menu-separator"
      className={cn("-mx-1 my-1 h-px bg-border", className)}
      {...props}
    />
  )
}

function DropdownMenuShortcut({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="dropdown-menu-shortcut"
      className={cn(
        "ml-auto text-xs tracking-widest text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

/** A phone, as the kit's `phone` variant has it (styles.css; PHONE_QUERY in panes): no room beside a menu for a submenu. */
const PHONE = "(max-width: 599px), (max-height: 460px) and (pointer: coarse)"
function usePhone() {
  return React.useSyncExternalStore(
    (f) => { const m = typeof window === "undefined" ? undefined : window.matchMedia?.(PHONE); m?.addEventListener?.("change", f); return () => m?.removeEventListener?.("change", f) },
    () => typeof window !== "undefined" && !!window.matchMedia?.(PHONE)?.matches,
    () => false
  )
}

/** Custom: a submenu drawn in place, under its row, as a nested list of the menu (`inline`). */
const SubInPlace = React.createContext<{ open: boolean; setOpen(open: boolean): void } | null>(null)

function DropdownMenuSub({ open, defaultOpen, onOpenChange, inline, children, ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Sub> & {
  /** Custom: its items open in place, under its row, as a nested list of the menu, not beside it. On a phone by default: beside a menu
   *  there is no room, and a flyout from a menu at the screen's edge opened half off it (3 Dec 2026). */
  inline?: boolean
}) {
  const phone = usePhone()
  const inPlace = inline ?? phone
  // Custom: opens and closes on a spring (lib/motion), turning round from where it is.
  const { present, setOpen, pop } = usePopRoot(inPlace ? false : open, inPlace ? false : defaultOpen, inPlace ? undefined : onOpenChange)
  const [own, setOwn] = React.useState(defaultOpen ?? false)
  const shown = open ?? own
  const place = React.useMemo(() => ({ open: shown, setOpen: (o: boolean) => { if (open === undefined) setOwn(o); onOpenChange?.(o) } }), [shown, open, onOpenChange])
  if (inPlace) return <SubInPlace.Provider value={place}>{children}</SubInPlace.Provider>
  return <SubInPlace.Provider value={null}><PopContext.Provider value={pop}><DropdownMenuPrimitive.Sub data-slot="dropdown-menu-sub" open={present} onOpenChange={setOpen} {...props}>{children}</DropdownMenuPrimitive.Sub></PopContext.Provider></SubInPlace.Provider>
}

const SUB_TRIGGER = "flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 pointer-coarse:py-3 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground data-[inset]:pl-8 data-[state=open]:bg-accent data-[state=open]:text-accent-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground"

function DropdownMenuSubTrigger({
  className,
  inset,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.SubTrigger> & {
  inset?: boolean
}) {
  const place = React.useContext(SubInPlace)
  if (place) {
    // in place: a row of the menu that opens and closes its list under it (a press, Enter, or → and ←), the menu staying open
    const { onKeyDown, ...rest } = props as React.ComponentProps<typeof DropdownMenuPrimitive.Item>
    return (
      <DropdownMenuPrimitive.Item
        data-slot="dropdown-menu-sub-trigger"
        data-inset={inset}
        data-state={place.open ? "open" : "closed"}
        aria-expanded={place.open}
        className={cn(SUB_TRIGGER, "data-[state=open]:bg-transparent data-[state=open]:focus:bg-accent", className)}
        {...rest}
        onSelect={(e) => { e.preventDefault(); place.setOpen(!place.open) }}
        onKeyDown={(e) => {
          onKeyDown?.(e)
          if (e.key === "ArrowRight" && !place.open) { e.preventDefault(); place.setOpen(true) }
          if (e.key === "ArrowLeft" && place.open) { e.preventDefault(); place.setOpen(false) }
        }}
      >
        {children}
        <ChevronDownIcon className={cn("ml-auto size-4 transition-transform", place.open && "rotate-180")} />
      </DropdownMenuPrimitive.Item>
    )
  }
  return (
    <DropdownMenuPrimitive.SubTrigger
      data-slot="dropdown-menu-sub-trigger"
      data-inset={inset}
      className={cn(SUB_TRIGGER, className)}
      {...props}
    >
      {children}
      <ChevronRightIcon className="ml-auto size-4" />
    </DropdownMenuPrimitive.SubTrigger>
  )
}

function DropdownMenuSubContent({
  className,
  style,
  // Custom: 8 px clear of the screen's edges, never wider than the screen (as DropdownMenuContent).
  collisionPadding = 8,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.SubContent>) {
  const pop = React.useContext(PopContext)
  const place = React.useContext(SubInPlace)
  // Custom: opens on its `openAt` item too, as the menu does (it scrolls itself). On the frame after it comes: Radix's submenu keeps
  // its open focus to itself (an onOpenAutoFocus given to it is not called). In place, the menu's own list is scrolled to it.
  const ref = React.useCallback((el: HTMLDivElement | null) => { if (!place) pop?.ref(el); if (el) requestAnimationFrame(() => openAt(null, el)) }, [pop, place])
  if (place) {
    // in place: its items under its row, a step in, in the menu's own list (the flyout's box, its className, is not drawn)
    if (!place.open) return null
    const marks = Object.fromEntries(Object.entries(props).filter(([k]) => k === "id" || k.startsWith("data-") || k.startsWith("aria-")))
    return <div ref={ref} role="group" {...marks} data-slot="dropdown-menu-sub-content" data-inline="" className="ms-3.5 border-s ps-1">{children}</div>
  }
  // Custom: in a portal, as the menu itself is. Drawn inside its menu, the menu's pop (a scale and
  // a translate, which make it the box a fixed child is placed in) put it in the wrong place, and the
  // menu's overflow clipped it away: a submenu could not be seen or clicked (19 Nov).
  return (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.SubContent
        data-slot="dropdown-menu-sub-content"
        ref={ref}
        style={{ ...pop?.style, ...style }}
        collisionPadding={collisionPadding}
        className={cn(
          "z-50 max-w-[calc(100vw-16px)] min-w-[8rem] origin-(--radix-dropdown-menu-content-transform-origin) overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-lg",
          className
        )}
        {...props}
      >
        {children}
      </DropdownMenuPrimitive.SubContent>
    </DropdownMenuPrimitive.Portal>
  )
}

export {
  DropdownMenu,
  DropdownMenuPortal,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
}
