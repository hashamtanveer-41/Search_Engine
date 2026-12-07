// List: rows of things (members, runs, files): each row something before it (a dot, an avatar), a
// title and a line under it, and something at its end (a time, a chip, a button). A row can be one
// link or one button across its leading part and text, with its end outside, so a button there never
// sits inside another. A row can be the current one, or unread (its title and leading icon in blue). Each row is the derived card's row variant.
//
//   <List label="Workers"><ListItem leading={<StatusDot tone="ok" decorative />} title="worker-1" description="Online" trailing={<Timestamp value={seen} />} /></List>
import * as React from 'react';
import { cn } from '../lib/utils';
import { ItemCard } from './card';

export interface ListProps extends Omit<React.ComponentProps<'ul'>, 'ref'> {
  label?: string;
  dividers?: boolean;
  density?: 'comfortable' | 'compact';
  ordered?: boolean;
}

const Density = React.createContext<'comfortable' | 'compact'>('comfortable');

function List({ label, dividers = true, density = 'comfortable', ordered = false, className, ...props }: ListProps) {
  const L = ordered ? 'ol' : 'ul';
  return (
    <Density.Provider value={density}>
      <L data-slot="list" aria-label={label} className={cn('grid', dividers && 'divide-y', className)} {...props} />
    </Density.Provider>
  );
}

export interface ListItemProps extends Omit<React.ComponentProps<'li'>, 'title'> {
  leading?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  trailing?: React.ReactNode;
  /** The row is one button. */
  onPress?(e: React.MouseEvent<HTMLButtonElement>): void;
  /** The row is one link. */
  href?: string;
  selected?: boolean;
  disabled?: boolean;
  unread?: boolean;
}

/** A row of a List: the one card's row variant (derived/card), so a row and a card share the header: the leading element at the
 *  top left, the title beside it, the trailing things at that line's end. Unread is the title and the leading icon in blue. */
function ListItem({ leading, title, description, trailing, onPress, href, selected = false, disabled = false, unread = false, className, ...props }: ListItemProps) {
  const density = React.useContext(Density);
  return (
    <li data-slot="list-item" aria-current={selected || undefined} aria-disabled={disabled || undefined} className={cn('relative min-w-0', className)} {...props}>
      <ItemCard variant="row" level={4} icon={leading} onPress={onPress} href={href} selected={selected} disabled={disabled} unread={unread}
        title={<span className={cn('block min-w-0', typeof title === 'string' && 'truncate', unread ? 'font-semibold' : 'font-medium')}>{title}</span>}
        subtitle={description && <span className={cn('block min-w-0', typeof description === 'string' && 'truncate')}>{description}</span>}
        actions={trailing && <span data-slot="list-item-trailing" className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">{trailing}</span>}
        className={density === 'compact' ? 'py-1.5' : undefined} />
    </li>
  );
}

export { List, ListItem };
