// PageHeader: the top of a page: its title (the page's h1), a short count or status beside it ("22
// waiting"), what the page is for under it, and the page's own buttons at the right. On a phone the
// buttons go under the title rather than squeezing it.
//
//   <PageHeader title="Runs" count="22 waiting" info="Every scheduled run, newest first." actions={<Button size="sm">New run</Button>} />
import * as React from 'react';
import { cn } from '../lib/utils';

export interface PageHeaderProps extends Omit<React.ComponentProps<'header'>, 'title'> {
  title: React.ReactNode;
  /** False when the page draws its own h1: a page has one. */
  heading?: boolean;
  /** A short count or status: shown unless null, undefined or ''; 0 is shown. */
  count?: React.ReactNode;
  /** What the page is for. */
  info?: React.ReactNode;
  actions?: React.ReactNode;
}

function PageHeader({ title, heading = true, count, info, actions, className, ...props }: PageHeaderProps) {
  const Title = heading ? 'h1' : 'div';
  return (
    <header data-slot="page-header" className={cn('flex flex-wrap items-start gap-x-4 gap-y-3', className)} {...props}>
      <div className="grid min-w-0 flex-1 basis-60 gap-1">
        <div className="flex min-w-0 items-baseline gap-2.5">
          <Title className="truncate text-xl font-semibold tracking-tight">{title}</Title>
          {count !== undefined && count !== null && count !== '' && <span data-slot="page-header-count" className="shrink-0 text-sm text-muted-foreground tabular-nums">{count}</span>}
        </div>
        {info && <p data-slot="page-header-info" className="max-w-prose text-sm text-pretty text-muted-foreground">{info}</p>}
      </div>
      {actions && <div data-slot="page-header-actions" className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export { PageHeader };
