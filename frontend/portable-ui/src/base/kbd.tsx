import { cn } from "../lib/utils"

// Key caps are for keyboards: on a phone, or wherever the pointer is a finger, none is drawn (2 Dec 2026: "don't show any
// shortcut keys on mobile at all"). Everything that draws a shortcut goes through Kbd or KbdGroup, so this one class covers the kit.
const NO_KEYS_ON_TOUCH = "phone:hidden pointer-coarse:hidden"

function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        NO_KEYS_ON_TOUCH,
        "pointer-events-none inline-flex h-5 w-fit min-w-5 items-center justify-center gap-1 rounded-sm bg-muted px-1 font-sans text-xs font-medium text-muted-foreground select-none",
        "[&_svg:not([class*='size-'])]:size-3",
        "[[data-slot=tooltip-content]_&]:bg-primary-press [[data-slot=tooltip-content]_&]:text-background",
        className
      )}
      {...props}
    />
  )
}

function KbdGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <kbd
      data-slot="kbd-group"
      className={cn(NO_KEYS_ON_TOUCH, "inline-flex items-center gap-1", className)}
      {...props}
    />
  )
}

/** A mouse press as a key: a mouse with the pressed button filled, `count` times (2: a double press). */
function KbdMouse({ button = "left", count = 1, className, ...props }: { button?: "left" | "right"; count?: 1 | 2 } & React.ComponentProps<"kbd">) {
  const glyph = (
    <svg aria-hidden viewBox="0 0 12 16" className="h-3.5 w-auto" fill="none" stroke="currentColor" strokeWidth="1.25">
      <rect x="1" y="1" width="10" height="14" rx="5" />
      <path d="M6 1v6M1 7h10" />
      <path d={button === "left" ? "M6 1.6V7H1.6V6A4.4 4.4 0 0 1 6 1.6Z" : "M6 1.6V7h4.4V6A4.4 4.4 0 0 0 6 1.6Z"} fill="currentColor" stroke="none" />
    </svg>
  )
  return (
    <Kbd data-slot="kbd-mouse" aria-label={`${count === 2 ? "double " : ""}${button === "left" ? "click" : "right click"}`} className={cn("gap-px", className)} {...props}>
      {glyph}{count === 2 && glyph}
    </Kbd>
  )
}

export { Kbd, KbdGroup, KbdMouse }
