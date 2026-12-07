// Entry: a large item that opens in place to its full detail: neither a card (a card never opens in place) nor a form (// 2 Dec 2026: "not a card, can be opened, and is large and makes sense, a new derived widget"). Its line is the card's header
// (ItemHeader: icon at the top left, the title, its state and what it is under it, actions and ⋯ at the end), with a chevron at the
// start; the whole line but its actions opens it. Its body is the base Fold's panel, which adds no spacing: the body lines up under
// the title on a wide screen and takes the full width on a phone, and an optional bar opens its body (a merge request's decision bar
// over its evidence), scrolling with it: nothing on a page sticks.
//
// EntryList holds several, divided and framed; `single` keeps one open at a time.
//
//   <EntryList label="Merge requests" single>
//     <Entry value="mr-412" icon={<GitPullRequest />} title="Docs built ahead" status={<StateBadge kind="check" state="passed" />}
//       subtitle="feature/docs → main" menu={<DropdownMenuItem>Close</DropdownMenuItem>} bar={<DecisionBar />}>…</Entry>
//   </EntryList>
import * as React from 'react';
import { ChevronRight } from 'lucide-react';
import { Fold, FoldContent, FoldTrigger } from '../base/fold';
import { cn } from '../lib/utils';
import type { Tone } from '../lib/tone';
import { ItemHeader, ItemMenu } from './card';

interface ListState { open: string | null; set(value: string | null): void }
const OneOpen = React.createContext<ListState | null>(null);

export interface EntryListProps extends Omit<React.ComponentProps<'ul'>, 'ref'> {
  label?: string;
  /** One open at a time: opening one closes the one that was. */
  single?: boolean;
  /** Which is open first (with `single`). */
  defaultValue?: string;
  /** No frame: the list sits in a card or a panel that already draws one. */
  bare?: boolean;
}

function EntryList({ label, single = false, defaultValue, bare = false, className, children, ...props }: EntryListProps) {
  const [open, set] = React.useState<string | null>(defaultValue ?? null);
  const state = React.useMemo(() => (single ? { open, set } : null), [single, open]);
  return (
    <OneOpen.Provider value={state}>
      <ul data-slot="entry-list" aria-label={label} className={cn('grid min-w-0 divide-y', !bare && 'overflow-clip rounded-xl border bg-card', className)} {...props}>
        {children}
      </ul>
    </OneOpen.Provider>
  );
}

/** A state's side edge, to draw the eye to one that needs it: drawn over the start, so its line stays in step with the others. */
const EDGE: Record<Tone, string> = {
  neutral: 'before:bg-muted-foreground', info: 'before:bg-info', ok: 'before:bg-ok', warn: 'before:bg-warn', bad: 'before:bg-bad',
};

export interface EntryProps extends Omit<React.ComponentProps<'li'>, 'title'> {
  title: React.ReactNode;
  /** Its name in an EntryList with `single`. */
  value?: string;
  /** At the top left, after the chevron: any element. */
  icon?: React.ReactNode;
  /** Its state, under the title. */
  status?: React.ReactNode;
  /** What it is, where it goes, who and when: under the title, muted. */
  subtitle?: React.ReactNode;
  /** Small icon actions at the line's end; they never open it. */
  actions?: React.ReactNode;
  /** DropdownMenu entries for the ⋯ at the line's end. */
  menu?: React.ReactNode;
  menuLabel?: string;
  /** At the top of the opened body (its decision bar, say), scrolling with it. */
  bar?: React.ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?(open: boolean): void;
  /** compact: a tighter line, for notifications and to-dos. */
  size?: 'default' | 'compact';
  /** A side edge in a state's colour. */
  edge?: Tone;
  /** Not seen yet: the title and icon in blue. */
  unread?: boolean;
  disabled?: boolean;
  level?: 2 | 3 | 4;
}

function Entry({ title, value, icon, status, subtitle, actions, menu, menuLabel, bar, open, defaultOpen = false, onOpenChange, size = 'default',
  edge, unread = false, disabled = false, level = 3, className, children, ...props }: EntryProps) {
  const list = React.useContext(OneOpen);
  const [own, setOwn] = React.useState(defaultOpen);
  const isOpen = list && value !== undefined ? list.open === value : open ?? own;
  const change = (next: boolean) => {
    if (list && value !== undefined) list.set(next ? value : null);
    else if (open === undefined) setOwn(next);
    onOpenChange?.(next);
  };
  const more = menu && <ItemMenu label={menuLabel ?? (typeof title === 'string' ? title : 'this')}>{menu}</ItemMenu>;
  const compact = size === 'compact';
  return (
    <Fold asChild open={isOpen} onOpenChange={change} disabled={disabled}>
      <li data-slot="entry" data-size={size} data-unread={unread || undefined}
        className={cn('relative min-w-0 list-none', edge && cn('before:absolute before:inset-y-0 before:start-0 before:z-10 before:w-[3px]', EDGE[edge]), disabled && 'opacity-50', className)} {...props}>
        <ItemHeader level={level} unread={unread} icon={icon} status={status} subtitle={subtitle}
          className={cn('relative px-3 has-[[data-slot=entry-trigger]:focus-visible]:bg-accent', !isOpen && 'hover:bg-accent', compact ? 'gap-2 py-1.5' : 'py-3')}
          lead={<ChevronRight aria-hidden data-slot="entry-chevron"
            className={cn('mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none', isOpen && 'rotate-90')} />}
          title={
            <FoldTrigger>
              {/* the press covers the whole line from the title; the actions at its end stay their own buttons */}
              <button type="button" data-slot="entry-trigger" className="text-start outline-none after:absolute after:inset-0">{title}</button>
            </FoldTrigger>
          }
          end={(actions || more) && <>{actions}{more}</>} />
        <FoldContent className="min-w-0">
          {/* one background and one inset (3 Dec 2026): opened, the line takes no band on hover; the body the same at both
              sides, the title's edge on a wide screen and the line's own padding on a phone; the line, its parts and the bottom a step apart */}
          <div data-slot="entry-body" className={cn('grid min-w-0 gap-3 px-3 pb-3', compact ? 'sm:px-9' : 'sm:px-10')}>
            {/* its bar scrolls with the page, held nowhere (3 Dec 2026: no sticky headers, they took a phone's room) */}
            {bar && <div data-slot="entry-bar" className={cn('-mx-3 bg-card px-3 py-2', compact ? 'sm:-mx-9 sm:px-9' : 'sm:-mx-10 sm:px-10')}>{bar}</div>}
            {children}
          </div>
        </FoldContent>
      </li>
    </Fold>
  );
}

export { Entry, EntryList };
