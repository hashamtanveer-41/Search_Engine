// Ways round a set of pages. BackButton: back to where the person came from, said in words ("Back to
// project"), and to a fallback address when there is no history (a link opened in a new tab).
// Breadcrumbs: where this page is, a link per level up, the last one the page itself. Pagination: page
// N of M with previous, next and the pages near it; LoadMore: "Load older" under a list that grows.
//
//   <Breadcrumbs crumbs={[{ id: 'p', label: 'Projects', href: '/projects' }, { id: 'w', label: 'web' }]} />
import * as React from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from '../base/button';
import { Spinner } from './spinner';

export interface BackButtonProps extends Omit<React.ComponentProps<typeof Button>, 'onClick' | 'children'> {
  label: string;
  /** Where to go with no history to go back through. */
  fallbackTo: string;
  /** Goes to an address (The app's router); default, the browser's. */
  navigate?(to: string): void;
}

function BackButton({ label, fallbackTo, navigate, variant = 'ghost', size = 'sm', ...props }: BackButtonProps) {
  const back = () => {
    if (typeof history !== 'undefined' && history.length > 1 && document.referrer && new URL(document.referrer).origin === location.origin) history.back();
    else if (navigate) navigate(fallbackTo);
    else location.assign(fallbackTo);
  };
  return <Button type="button" variant={variant} size={size} onClick={back} {...props}><ArrowLeft />{label}</Button>;
}

export interface BreadcrumbItem { id: string; label: React.ReactNode; href?: string; icon?: React.ReactNode; /** Pressed instead of followed (a task's parent in a dialog). */ onSelect?(): void }

function Breadcrumbs({ crumbs, className, ...props }: { crumbs: readonly BreadcrumbItem[] } & React.ComponentProps<'nav'>) {
  return (
    <nav data-slot="breadcrumbs" aria-label="Breadcrumbs" className={cn('min-w-0', className)} {...props}>
      <ol className="flex min-w-0 items-center gap-1 text-sm text-muted-foreground">
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          const inner = <>{c.icon && <span aria-hidden className="flex [&_svg]:size-3.5">{c.icon}</span>}<span className="truncate">{c.label}</span></>;
          return (
            <li key={c.id} className={cn('flex min-w-0 items-center gap-1', last ? 'shrink' : 'shrink-[2]')}>
              {last || (!c.href && !c.onSelect)
                ? <span aria-current={last ? 'page' : undefined} className={cn('flex min-w-0 items-center gap-1.5 px-1', last && 'font-medium text-foreground')}>{inner}</span>
                : c.onSelect
                  ? <button type="button" onClick={c.onSelect} className="flex min-w-0 items-center gap-1.5 rounded-sm px-1 outline-none ui-focus hover:text-foreground">{inner}</button>
                  : <a href={c.href} className="flex min-w-0 items-center gap-1.5 rounded-sm px-1 outline-none ui-focus hover:text-foreground">{inner}</a>}
              {!last && <ChevronRight aria-hidden className="size-3.5 shrink-0 opacity-60" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** The pages to show around `page`: the first, the last, two either side, and gaps (null) between. */
export function pageWindow(page: number, count: number): (number | null)[] {
  const keep = new Set([1, count, page - 1, page, page + 1].filter((p) => p >= 1 && p <= count));
  const out: (number | null)[] = [];
  let prev = 0;
  for (const p of [...keep].sort((a, b) => a - b)) { if (p - prev > 1) out.push(p - prev === 2 ? p - 1 : null); out.push(p); prev = p; }
  return out;
}

export interface PaginationProps extends Omit<React.ComponentProps<'nav'>, 'onChange'> {
  page: number;
  pageCount: number;
  onPageChange(page: number): void;
  label: string;
}

function Pagination({ page, pageCount, onPageChange, label, className, ...props }: PaginationProps) {
  if (pageCount <= 1) return null;
  return (
    <nav data-slot="pagination" aria-label={label} className={cn('flex items-center gap-1', className)} {...props}>
      <Button type="button" variant="ghost" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Previous page"><ChevronLeft /><span className="hidden sm:inline">Previous</span></Button>
      <span className="text-xs text-muted-foreground sm:hidden tabular-nums">{page} of {pageCount}</span>
      <ul className="hidden items-center gap-1 sm:flex">
        {pageWindow(page, pageCount).map((p, i) => (
          <li key={p ?? `gap${i}`}>
            {p === null ? <span aria-hidden className="px-1.5 text-muted-foreground">…</span>
              : <Button type="button" variant={p === page ? 'outline' : 'ghost'} size="icon-sm" aria-current={p === page ? 'page' : undefined} aria-label={`Page ${p}`} onClick={() => onPageChange(p)} className="tabular-nums">{p}</Button>}
          </li>
        ))}
      </ul>
      <Button type="button" variant="ghost" size="sm" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)} aria-label="Next page"><span className="hidden sm:inline">Next</span><ChevronRight /></Button>
    </nav>
  );
}

export interface LoadMoreProps extends React.ComponentProps<'div'> {
  hasMore: boolean;
  loading: boolean;
  onLoadMore(): void;
  label?: string;
  loadingLabel?: string;
  /** Why the last load failed, under the button. */
  error?: React.ReactNode;
}

function LoadMore({ hasMore, loading, onLoadMore, label = 'Load older', loadingLabel = 'Loading…', error, className, ...props }: LoadMoreProps) {
  if (!hasMore) return null;
  return (
    <div data-slot="load-more" className={cn('grid justify-items-center gap-1.5 py-2', className)} {...props}>
      <Button type="button" variant="outline" size="sm" disabled={loading} aria-busy={loading || undefined} onClick={onLoadMore}>{loading && <Spinner />}{loading ? loadingLabel : label}</Button>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

export { BackButton, Breadcrumbs, Pagination, LoadMore };
