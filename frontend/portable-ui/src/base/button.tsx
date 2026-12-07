import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "../lib/utils"
import { Slot } from "radix-ui"

/** A 44 px hit area round a small control on a touch screen, past its edges, unseen. */
const HIT = "relative pointer-coarse:after:absolute pointer-coarse:after:-inset-2.5"
/** On a touch screen the icons grow with the 44 px buttons, so they fill them: 20 px
 *  alone, 18 px beside a label. An icon given its own size keeps it. */
const ICON_ALONE = "pointer-coarse:[&_svg:not([class*='size-'])]:size-5"
const ICON_LABELLED = "pointer-coarse:[&_svg:not([class*='size-'])]:size-[18px]"
/** An icon button's icon size, which a corner Count reads to sit on the icon, not the button's corner. */
const ICON_SIZE = "[--button-icon:1rem] pointer-coarse:[--button-icon:1.25rem]"

/** A quiet button's text, hover and focus ring in its tone. */
const QUIET_TONE = {
  ok: "text-ok hover:text-ok hover:bg-ok-soft focus-visible:ring-ok/35",
  info: "text-info hover:text-info hover:bg-info-soft focus-visible:ring-info/35",
  warn: "text-warn hover:text-warn hover:bg-warn-soft focus-visible:ring-warn/35",
  bad: "text-bad hover:text-bad hover:bg-bad-soft focus-visible:ring-bad/35",
} as const

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/35 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive/35 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary",
        destructive:
          "bg-destructive text-on-tone hover:bg-destructive focus-visible:ring-destructive/35 focus-visible:border-destructive",
        // Solid tones carry --on-tone labels (white in light, near-black in dark): each at least 4.5:1, as WCAG AA asks.
        // Custom: a confirming action (Approve, Publish). Its focus and press rings are green too.
        success:
          "bg-ok text-on-tone hover:bg-ok focus-visible:ring-ok/35 focus-visible:border-ok",
        // Custom: an action to take with care that is not a loss (Override, Force push).
        warning:
          "bg-warn text-on-tone hover:bg-warn focus-visible:ring-warn/35 focus-visible:border-warn",
        outline:
          "border bg-background shadow-xs hover:bg-accent hover:text-accent-foreground dark:border-input dark:bg-field dark:hover:bg-field",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-accent",
        ghost:
          "hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent",
        link: "text-primary underline-offset-4 hover:underline",
      },
      // On a touch screen every size is a finger's 44 px (a tap-target audit on a
      // phone); the two smallest keep their look, with a 44 px hit area round them. At least 44 px, not
      // exactly: a button given `h-auto` for content of several lines (a notification) grows to fit it
      // (on a phone a fixed 44 px left the lines spilling out of their rows).
      // shadcn's sizes (sm 32 px with 12 px sides, default 36 with 16, lg 40 with 24:), and a step less at the side with a
      // icon. Only a DIRECT icon counts (an svg, the `icon` slot or a busy spinner, straight in the content box): an svg deeper
      // in, in a badge or a count, is not the button's icon.
      size: {
        default: `h-9 px-4 py-2 has-[>[data-slot=button-content]>:is(svg,[data-slot=button-icon],[data-slot=spinner])]:px-3 pointer-coarse:min-h-11 ${ICON_LABELLED}`,
        xs: `h-6 gap-1 rounded-md px-2 text-xs has-[>[data-slot=button-content]>:is(svg,[data-slot=button-icon],[data-slot=spinner])]:px-1.5 [&_svg:not([class*='size-'])]:size-3 ${HIT}`,
        sm: `h-8 gap-1.5 rounded-md px-3 has-[>[data-slot=button-content]>:is(svg,[data-slot=button-icon],[data-slot=spinner])]:px-2.5 pointer-coarse:min-h-11 ${ICON_LABELLED}`,
        lg: `h-10 rounded-md px-6 has-[>[data-slot=button-content]>:is(svg,[data-slot=button-icon],[data-slot=spinner])]:px-4 pointer-coarse:min-h-11 ${ICON_LABELLED}`,
        icon: `size-9 pointer-coarse:size-11 ${ICON_ALONE} ${ICON_SIZE}`,
        "icon-xs": `size-6 rounded-md [&_svg:not([class*='size-'])]:size-3 [--button-icon:0.75rem] ${HIT}`,
        "icon-sm": `size-8 pointer-coarse:size-11 ${ICON_ALONE} ${ICON_SIZE}`,
        "icon-lg": `size-10 pointer-coarse:size-11 ${ICON_ALONE} ${ICON_SIZE}`,
      },
      // Custom: a quiet button (outline, secondary, ghost, link) in a semantic colour: Delete as
      // a ghost in bad, Retry in info. The solid ones have their own variants (destructive, success, warning).
      tone: {
        default: "",
        ok: "",
        info: "",
        warn: "",
        bad: "",
      },
    },
    compoundVariants: (["ok", "info", "warn", "bad"] as const).flatMap((tone) => [
      { variant: ["outline", "secondary", "ghost", "link"] as ("outline" | "secondary" | "ghost" | "link")[], tone, className: QUIET_TONE[tone] },
    ]),
    defaultVariants: {
      variant: "default",
      size: "default",
      tone: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  tone = "default",
  asChild = false,
  icon,
  iconLabel,
  onIconClick,
  onClick,
  children,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    /** Custom: anything in the icon's place, first in the content, so it grows and fades with the
     *  rest when the button is pressed ("the arrow should enlarge with the button,
     *  that is a part of the button"). */
    icon?: React.ReactNode
    /** What a pointer over the icon is told (its title). */
    iconLabel?: string
    /** A click on the icon does this instead of the button's own click (a way inside, say). */
    onIconClick?: (e: React.MouseEvent<HTMLButtonElement>) => void
  }) {
  const Comp = asChild ? Slot.Root : "button"
  const content = (inner: React.ReactNode) => (
    // Stretched to the button's height: pressed, its scale makes it what an absolute badge inside is
    // placed against, so it is the button's whole box (less padding), and a badge stays in its corner
    // (a project's count jumped onto its icon when pressed).
    <span data-slot="button-content" className="inline-flex min-w-0 flex-auto items-center self-stretch [justify-content:inherit] [gap:inherit]">
      {icon != null && <span data-slot="button-icon" title={iconLabel} className="inline-flex shrink-0 items-center justify-center">{icon}</span>}
      {inner}
    </span>
  )
  const click = onIconClick
    ? (e: React.MouseEvent<HTMLButtonElement>) => {
        if (e.target instanceof Element && e.target.closest('[data-slot="button-icon"]')) { onIconClick(e); return }
        onClick?.(e)
      }
    : onClick
  // A link drawn as a button (asChild) has its content in the same box, so it presses as one does:
  // The app-wide sidebar's links did not.
  const child = asChild && React.isValidElement<{ children?: React.ReactNode }>(children)
    ? React.cloneElement(children, undefined, content(children.props.children))
    : children

  return (
    // Custom: its own data-slot, variant and size win over a wrapping trigger's (a TooltipTrigger
    // or DropdownMenuTrigger with asChild passes its data-slot down as a prop), so a button inside one
    // still looks and presses like a button (press.ts finds [data-slot="button"]).
    <Comp
      {...props}
      onClick={click}
      data-slot="button"
      data-variant={variant}
      data-size={size}
      data-tone={tone === "default" ? undefined : tone}
      className={cn(buttonVariants({ variant, size, tone, className }))}
    >
      {/* Custom: the button's content in one box, so pressing can grow and fade it as a whole
          (styles.css, Press) without the button or anything around it moving. It fills the button
          and lines its content up as the button does, so a wide button's `ml-auto` or `flex-1`
          (a link's mark at the right edge, a search box's key) still has room. */}
      {asChild ? child : content(children)}
    </Comp>
  )
}

export { Button, buttonVariants }
