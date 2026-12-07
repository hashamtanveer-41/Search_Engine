// DescriptionList: facts about one thing, each a term and its value (Branch: main · Created: 3 Nov):
// `stacked`, the term at the left of its value, a row each; `grid`, the term over the value in cells
// that wrap with the width; `inline`, pairs in a row that wraps. An empty value is a dash, never blank.
//
//   <DescriptionList><DescriptionItem term="Branch"><code>main</code></DescriptionItem></DescriptionList>
import * as React from 'react';
import { cn } from '../lib/utils';

const Layout = React.createContext<{ layout: 'stacked' | 'grid' | 'inline'; bordered: boolean }>({ layout: 'stacked', bordered: false });

export interface DescriptionListProps extends React.ComponentProps<'dl'> {
  layout?: 'stacked' | 'grid' | 'inline';
  /** The term column's width in px (stacked). */
  termWidth?: number;
  /** The most columns of a grid. */
  columns?: 2 | 3 | 4 | 5;
  /** Edges round and between the rows (stacked). */
  bordered?: boolean;
}

const COLS = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-4', 5: 'sm:grid-cols-5' } as const;

function DescriptionList({ layout = 'stacked', termWidth = 112, columns = 3, bordered = false, className, style, ...props }: DescriptionListProps) {
  return (
    <Layout.Provider value={{ layout, bordered }}>
      <dl data-slot="description-list" data-layout={layout}
        className={cn('text-sm', layout === 'stacked' && cn('grid', bordered ? 'divide-y overflow-hidden rounded-lg border' : 'gap-2'),
          layout === 'grid' && cn('grid grid-cols-2 gap-x-6 gap-y-4', COLS[columns]), layout === 'inline' && 'flex flex-wrap gap-x-6 gap-y-2', className)}
        style={{ '--term': `${termWidth}px`, ...style } as React.CSSProperties} {...props} />
    </Layout.Provider>
  );
}

export interface DescriptionItemProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  term: React.ReactNode;
  children?: React.ReactNode;
}

function DescriptionItem({ term, children, className, ...props }: DescriptionItemProps) {
  const { layout, bordered } = React.useContext(Layout);
  const empty = children === undefined || children === null || children === '' || children === false;
  const value = empty ? <span className="text-muted-foreground">—</span> : children;
  return (
    <div data-slot="description-item" className={cn(
      layout === 'stacked' && cn('flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-4', bordered && 'px-3 py-2 sm:items-stretch sm:p-0'),
      layout === 'grid' && 'grid content-start gap-1', layout === 'inline' && 'flex items-baseline gap-1.5', className)} {...props}>
      <dt className={cn('shrink-0 text-muted-foreground', layout === 'stacked' && 'sm:w-(--term)', layout === 'grid' && 'text-xs', bordered && 'sm:bg-muted sm:px-3 sm:py-2')}>{term}</dt>
      <dd className={cn('min-w-0 break-words', bordered && 'sm:px-3 sm:py-2')}>{value}</dd>
    </div>
  );
}

export { DescriptionList, DescriptionItem };
