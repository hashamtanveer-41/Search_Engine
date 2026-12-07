// Card: the derived card, drawn on the base surface (base/card's CardBase), which sets its height once: it fills its cell, so cards side
// by side are one height, and its footer sits at the bottom (2 Dec 2026: "a general derived widget for card, with a swappable
// base component, both will be used in tandem… the card would set the height once"). Two ways to use it:
//  - ItemCard: the one card, from props: the icon at the top left, the title beside it (it wraps, never widens the card), its icon
//    actions and ⋯ at that line's end; its state and what it is under the title; a reason line, the body, and the facts and at most
//    two buttons at the foot. Variants: card (framed), row (a List's row: ListItem), header (a band over the body), alert (a tone's
//    fill). Unread is the title and icon in blue. Tone, edge, tint go to its base.
//  - Card with CardHeader, CardTitle, CardDescription, CardAction, CardContent and CardFooter: the same card built by hand.
// Both take `base`: another surface in CardBase's place (one of yours, taking CardBase's props), when a page needs one.
//
//   <ItemCard icon={<AppMark />} title="Planner" status={<StateBadge kind="deploy" state="up" />} subtitle="atlas · 3 repos"
//     menu={<DropdownMenuItem>Settings</DropdownMenuItem>} meta="3 workspaces · 2 h ago" footer={<Button size="sm">Open</Button>}>…</ItemCard>
//   <Card><CardHeader><CardTitle>Members</CardTitle></CardHeader><CardContent>…</CardContent></Card>
import * as React from "react"
import { CircleAlert, MoreHorizontal } from "lucide-react"
import { CardBase, type CardBaseProps } from "../base/card"
import { Button } from "../base/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "../base/dropdown-menu"
import { cn } from "../lib/utils"

/** A surface in CardBase's place: it takes CardBase's props (tone, edge, tint, interactive, pad, asChild) and draws the children. */
export type CardBaseComponent = React.ComponentType<CardBaseProps>

function Card({ base: Base = CardBase, tone = "raised", className, ...props }: CardBaseProps & { base?: CardBaseComponent }) {
  return <Base data-slot="card" tone={tone} pad="none" className={cn("gap-6 py-6", className)} {...props} />
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        // Custom: a second row (and the action across both) only with a description, so a card with a
        // title alone has no empty row's gap under it ("for cards that dont have a
        // description too much empty space is being show").
        "@container/card-header grid auto-rows-min items-start gap-2 px-6 has-data-[slot=card-action]:grid-cols-[1fr_auto] has-data-[slot=card-description]:grid-rows-[auto_auto] [&:has([data-slot=card-description])>[data-slot=card-action]]:row-span-2 [.border-b]:pb-6",
        className
      )}
      {...props}
    />
  )
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn("leading-none font-semibold", className)}
      {...props}
    />
  )
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn(
        "col-start-2 row-start-1 self-start justify-self-end",
        className
      )}
      {...props}
    />
  )
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("px-6", className)}
      {...props}
    />
  )
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn("flex items-center px-6 [.border-t]:pt-6", className)}
      {...props}
    />
  )
}

/** How the card is drawn: framed (the default), a row in a list, a header band over its body, or an alert in its tone. */
export type ItemCardVariant = "card" | "row" | "header" | "alert" | "table"

export interface ItemCardProps extends Omit<CardBaseProps, "title"> {
  title: React.ReactNode
  /** card (framed, the default); row (no frame: a row of a List, ListItem draws it); header (a band, then the body); alert (the
   *  tone's soft fill, for what just happened); table (a row of an ItemTable: its `cells` in the table's columns on a wide table, under
   *  the title as a line of facts on a narrow one). */
  variant?: ItemCardVariant
  /** With variant table: what goes in each of the ItemTable's columns, by the column's id. */
  cells?: Readonly<Record<string, React.ReactNode>>
  /** Under the title, muted: what it is, where it lives. */
  subtitle?: React.ReactNode
  /** At the top left, beside the title: any element (an icon, an avatar, a mark, a checkbox). None given, no column is kept. */
  icon?: React.ReactNode
  /** Its state, on its own line under the title (a StateBadge). An error that IS the state goes here. */
  status?: React.ReactNode
  /** The state right under the title, beside the icon (which stands by both lines), not at the left edge under it: for a card whose
   *  icon is its face (an App's tile). */
  statusBeside?: boolean
  /** Why it is in that state, on a line of its own in the bad tone ("Its box ran out of disk"). */
  reason?: React.ReactNode
  /** At the header's end: a count, a word. Kept for cards that show a figure there; a state goes in `status`. */
  state?: React.ReactNode
  /** Small icon actions at the header's end, before the ⋯. */
  actions?: React.ReactNode
  /** DropdownMenu entries: the card draws the ⋯ that opens them, last in the header. */
  menu?: React.ReactNode
  /** The facts, muted: who, when, how many. At a card's foot; in a row, under what it is, in the title's column. */
  meta?: React.ReactNode
  /** At most two buttons at the foot, the main one first; the rest go in the ⋯. */
  footer?: React.ReactNode
  /** Not seen yet: the title and the icon in the info colour, no dot. */
  unread?: boolean
  /** Picked (a row in a master list). */
  selected?: boolean
  disabled?: boolean
  /** The whole card is one button (the actions and the menu stay their own). */
  onPress?(e: React.MouseEvent<HTMLButtonElement>): void
  /** The whole card is one link. */
  href?: string
  /** The ⋯'s name for a screen reader; the title when it is words. */
  menuLabel?: string
  /** The title's heading level (3 by default). */
  level?: 2 | 3 | 4
  /** What is at the line's end is wide (a meter): on a phone it goes under the text, across the line, rather than squeeze it. */
  wideEnd?: boolean
  base?: CardBaseComponent
}

export interface ItemHeaderProps {
  title: React.ReactNode
  icon?: React.ReactNode
  status?: React.ReactNode
  /** Why it is in that state: its own line under the state, in the bad tone. */
  reason?: React.ReactNode
  subtitle?: React.ReactNode
  /** The state beside the icon, under the title, rather than at the left edge under the icon. */
  statusBeside?: boolean
  /** The facts in the title's column, after what it is (a row's; a card keeps them at its foot). */
  meta?: React.ReactNode
  /** At the line's end, outside any press: a figure, icon actions, the ⋯. */
  end?: React.ReactNode
  /** Before the icon: a chevron (Entry's). */
  lead?: React.ReactNode
  unread?: boolean
  level?: 2 | 3 | 4
  /** The end is wide: on a phone it wraps under the text. */
  wideEnd?: boolean
  className?: string
}

/** The ⋯ at the end of a card's, row's or Entry's line, opening the entries given ("More for {label}" to a screen reader, as every menu in the kit). */
function ItemMenu({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-xs" aria-label={`More for ${label}`}><MoreHorizontal /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">{children}</DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The header every card, row and Entry shares: the icon at the top left (no column kept without one), the title beside it, and the
 *  end of that line for actions. Never an icon centred on the item's height. Under the title, its state and why, what it is and the
 *  facts start at the item's left edge, under the icon, at every size: no empty column is kept under the icon (3 Dec 2026:
 *  "fill in the gap, move the contents to the left… any card at any size leaving space before is not the design"). A wide end (a
 *  meter) stands beside those lines, and on a phone runs across under them. One whose icon is its face keeps its state beside it, under
 *  the title (statusBeside: an App's tile, 3 Dec 2026). */
function ItemHeader({ title, icon, status, statusBeside = false, reason, subtitle, meta, end, lead, unread = false, level = 3, wideEnd = false, className }: ItemHeaderProps) {
  const H = `h${level}` as "h3"
  // a grid: lead, icon, the title, the end; the lines under the title span it all (a wide end's column aside, beside them)
  const lines = [status, reason, subtitle, meta].filter(Boolean).length
  const cols = [lead && "auto", icon && "auto", "minmax(0,1fr)", end && "auto"].filter(Boolean).join(" ")
  const phone = [lead && "auto", icon && "auto", "minmax(0,1fr)", end && !wideEnd && "auto"].filter(Boolean).join(" ")
  // under an Entry's chevron (the lead) they start at the title, as its body does, and keep close to it: a line in a list, not a card's
  // header (3 Dec 2026); its actions stand beside them all, so a button taller than the title pushes nothing down
  const under = lead ? (end ? "col-[2/-2]" : "col-[2/-1]") : wideEnd && end ? "col-[1/-2] max-sm:col-span-full" : "col-span-full"
  // the state beside the icon: the icon stands by the title and the state, the state in the title's column (an App's tile)
  const beside = statusBeside && !!icon && !!status
  return (
    <div data-slot="item-card-header"
      style={{ "--item-cols": cols, "--item-cols-phone": phone, "--item-title": 1 + (lead ? 1 : 0) + (icon ? 1 : 0), "--item-end-rows": `1 / span ${1 + lines}` } as React.CSSProperties}
      className={cn("grid min-w-0 grid-cols-(--item-cols) items-start gap-x-3 gap-y-1 max-sm:grid-cols-(--item-cols-phone)", className)}>
      {lead}
      {icon && <span data-slot="item-card-icon" className={cn("flex min-h-5 shrink-0 items-center [&_svg:not([class*='size-'])]:size-4.5", beside && "row-span-2", unread && "text-info")}>{icon}</span>}
      {/* (the header line stands a step apart from what is under it: the card's hierarchy, 3 Dec 2026) */}
      <H data-slot="item-card-title" className={cn("col-start-(--item-title) row-start-1 min-w-0 text-sm leading-5 font-semibold break-words", !beside && !lead && "[&:not(:last-child)]:mb-1", unread && "text-info")}>{title}</H>
      {status && <div data-slot="item-card-status" data-beside={beside || undefined} className={cn("flex min-w-0 flex-wrap items-center gap-2 text-[13px]",
        beside ? cn("col-start-(--item-title) row-start-2", wideEnd && end ? "col-end-[-2]" : "col-end-[-1]") : under)}>{status}</div>}
      {reason && (
        <p data-slot="item-card-reason" className={cn("flex min-w-0 items-start gap-1.5 text-[13px] text-bad", under)}>
          <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" /><span className="min-w-0 break-words">{reason}</span>
        </p>
      )}
      {subtitle && <div data-slot="item-card-subtitle" className={cn("min-w-0 text-[13px] break-words text-muted-foreground", under)}>{subtitle}</div>}
      {meta && <div data-slot="item-card-meta" className={cn("min-w-0 pt-0.5 text-xs text-muted-foreground", under)}>{meta}</div>}
      {end && (
        <div data-slot="item-card-end" className={cn("relative z-10 col-[-2/-1] -my-1 flex min-h-7 items-center gap-1.5",
          wideEnd ? "row-(--item-end-rows) self-center max-sm:col-span-full max-sm:row-auto max-sm:my-0 max-sm:pt-1 max-sm:[&>:first-child]:flex-1" : lead ? "row-(--item-end-rows) self-start" : "row-start-1")}>{end}</div>
      )}
    </div>
  )
}

/** The one card: icon at the top left, the title beside it, its actions and ⋯ at the end of that line; under the title its state
 *  and why, and what it is; then the body, and the facts and buttons at the foot (2 Dec 2026: "icon top left, title,
 *  actions, content on the second row… make a proper derived card widget and reuse it everywhere else"). A card never opens in
 *  place: what does not fit opens in a modal, and what opens in place is an Entry. */
function ItemCard({ title, variant = "card", subtitle, icon, status, statusBeside, reason, state, actions, menu, meta, footer, unread = false,
  selected = false, disabled = false, onPress, href, menuLabel, level = 3, wideEnd = false, base: Base = CardBase, pad, tone, tint, cells, children,
  className, ...props }: ItemCardProps) {
  const columns = React.useContext(TableColumns)
  const pressable = (onPress || href) && !disabled
  // The press covers the whole card from the title (a stretched link), so the actions and the menu stay buttons of their own.
  // A row shows its keyboard focus as the kit's row focus (a tint and a bar at its start: ui-row-focus, styles.css), never a ring round
  // the row; a card keeps the ring (3 Dec 2026: "change background instead of the focus outline").
  const rowish = variant === "row" || variant === "table"
  const press = cn("outline-none after:absolute after:inset-0 after:rounded-[inherit]", !rowish && "focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50")
  const name = href && !disabled ? <a href={href} data-row-press={rowish || undefined} className={press}>{title}</a>
    : onPress && !disabled ? <button type="button" data-row-press={rowish || undefined} onClick={onPress} className={cn(press, "text-start")}>{title}</button>
    : title
  const more = menu && <ItemMenu label={menuLabel ?? (typeof title === "string" ? title : "this")}>{menu}</ItemMenu>
  const header = (
    <ItemHeader icon={icon} title={name} status={status} statusBeside={statusBeside} reason={reason} subtitle={subtitle} meta={variant === "row" ? meta : undefined} unread={unread} level={level} wideEnd={wideEnd}
      end={(state || actions || more) && <>{state}{actions}{more}</>} className={variant === "header" ? "border-b px-4 py-3" : undefined} />
  )
  const rest = (
    <>
      {children != null && children !== false && (
        <div data-slot="item-card-body" className={cn("relative grid min-w-0 flex-1 content-start gap-2 text-sm", variant === "header" && "p-4")}>{children}</div>
      )}
      {((meta && variant !== "row") || footer) && (
        <div data-slot="item-card-footer" className={cn("relative mt-auto flex min-w-0 flex-wrap items-center gap-2 pt-1", variant === "header" && "px-4 pb-4")}>
          {meta && variant !== "row" && <div data-slot="item-card-meta" className="min-w-0 flex-1 text-xs text-muted-foreground">{meta}</div>}
          {footer && <div className={cn("flex shrink-0 flex-wrap items-center gap-2", (!meta || variant === "row") && "flex-1")}>{footer}</div>}
        </div>
      )}
    </>
  )
  const common = { "data-variant": variant, "data-unread": unread || undefined, "aria-current": selected || undefined, "aria-disabled": disabled || undefined }
  if (variant === "table") {
    // one grid: on a narrow table the lead (the icon beside the title and what it is) and the end on the first line, the cells a line of
    // facts under them from the left edge, each named by its column where it needs it; on a wide one (the table's container, not the window) the lead, a
    // cell per column and the end on one line, in the columns of the table's head (3 Dec 2026: "add the proper variant")
    const end = (state || actions || more) && <>{state}{actions}{more}</>
    const H = `h${level}` as "h3"
    return (
      <div data-slot="item-card" {...common} className={cn("ui-row-focus relative grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-4 py-2.5",
        "@3xl/table:grid-cols-(--item-table-cols)", selected && "bg-accent", pressable && "hover:bg-accent", disabled && "opacity-50", className)} {...props}>
        {/* the lead: the icon stands by the title and what it is (a person's face by their name and email), so a row is one compact line */}
        <div data-slot="item-card-header" className="col-start-1 row-start-1 flex min-w-0 items-center gap-3">
          {icon && <span data-slot="item-card-icon" className={cn("flex shrink-0 items-center [&_svg:not([class*='size-'])]:size-4.5", unread && "text-info")}>{icon}</span>}
          <div className="grid min-w-0 gap-0.5">
            <H data-slot="item-card-title" className={cn("min-w-0 truncate text-sm leading-5 font-semibold", unread && "text-info")}>{name}</H>
            {subtitle && <div data-slot="item-card-subtitle" className="min-w-0 truncate text-[13px] text-muted-foreground">{subtitle}</div>}
            {status && <div data-slot="item-card-status" className="flex min-w-0 flex-wrap items-center gap-2 text-[13px]">{status}</div>}
            {reason && <p data-slot="item-card-reason" className="min-w-0 text-[13px] break-words text-bad">{reason}</p>}
          </div>
        </div>
        {columns && columns.length > 0 && (
          <div data-slot="item-cells" className="col-span-full row-start-2 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-[13px] @3xl/table:contents">
            {columns.map((c, i) => (
              <div key={c.id} data-slot="item-cell" data-column={c.id} style={{ "--cell-col": i + 2 } as React.CSSProperties}
                className="flex min-w-0 items-center gap-1.5 @3xl/table:col-(--cell-col) @3xl/table:row-start-1">
                <span className={cn("text-muted-foreground @3xl/table:sr-only", c.bare && "sr-only")}>{c.label}</span>
                {cells?.[c.id] ?? <span className="text-muted-foreground">–</span>}
              </div>
            ))}
          </div>
        )}
        {end && <div data-slot="item-card-end" className="relative z-10 col-start-2 row-start-1 flex min-h-7 items-center justify-end gap-1.5 @3xl/table:col-[-2/-1]">{end}</div>}
        {children}
      </div>
    )
  }
  if (variant === "row") {
    return (
      <div data-slot="item-card" {...common} className={cn("ui-row-focus relative flex min-w-0 flex-col gap-1.5 px-3 py-2.5", selected && "bg-accent",
        pressable && "hover:bg-accent", disabled && "opacity-50", className)} {...props}>
        {header}{rest}
      </div>
    )
  }
  return (
    <Base data-slot="item-card" {...common} pad={variant === "header" ? "none" : pad ?? "md"} tone={tone}
      tint={variant === "alert" ? tint ?? "info" : tint}
      className={cn("relative", variant === "header" && "gap-0 overflow-hidden", selected && "border-ring", pressable && "hover:bg-accent",
        disabled && "opacity-50", className)} {...props}>
      {header}{rest}
    </Base>
  )
}

/** A column of an ItemTable: its name in the head (and beside its cell on a narrow table), and how wide it is. */
export interface ItemColumn {
  id: string
  label: string
  /** A CSS track ("8rem"); the column shares what is left otherwise. */
  width?: string
  /** On a narrow table the cell goes without its column's name: it names itself (a role's chip). */
  bare?: boolean
}

const TableColumns = React.createContext<readonly ItemColumn[] | null>(null)

export interface ItemTableProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** The list's name for a screen reader. */
  label: string
  /** The first column's name: the one each row's icon, title and what it is stand in. */
  lead: string
  columns: readonly ItemColumn[]
  /** How wide the last column, the rows' actions and ⋯, is. */
  endWidth?: string
  /** No frame: it sits in a card or a panel that already draws one. */
  bare?: boolean
  /** The rows: an <li> each, holding an ItemCard with variant table. */
  children: React.ReactNode
}

/** A list that is a table: columns declared once, a head that names them, and rows (ItemCard variant table) whose cells sit in them.
 *  The head and the columns are there when the table is wide (its own width, so a narrow pane gets the stacked rows too); narrower, each
 *  row is the card's row, its cells a line of facts. */
function ItemTable({ label, lead, columns, endWidth = "4.5rem", bare = false, className, style, children, ...props }: ItemTableProps) {
  const cols = ["minmax(0,1fr)", ...columns.map((c) => c.width ?? "minmax(0,1fr)"), endWidth].join(" ")
  return (
    <div data-slot="item-table" style={{ "--item-table-cols": cols, ...style } as React.CSSProperties}
      className={cn("@container/table min-w-0", !bare && "overflow-hidden rounded-lg border bg-card", className)} {...props}>
      <div aria-hidden data-slot="item-table-head" className="hidden grid-cols-(--item-table-cols) gap-x-4 border-b px-4 py-2 text-xs font-medium text-muted-foreground @3xl/table:grid">
        <span>{lead}</span>{columns.map((c) => <span key={c.id} className="truncate">{c.label}</span>)}<span />
      </div>
      <TableColumns.Provider value={columns}>
        <ul aria-label={label} className="divide-y">{children}</ul>
      </TableColumns.Provider>
    </div>
  )
}

export {
  ItemTable,
  ItemCard,
  ItemHeader,
  ItemMenu,
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
}
