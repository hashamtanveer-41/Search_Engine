// Page: a page of the app, framed the same at every size (3 Dec 2026: on a large screen a page's content hugged the left edge
// while its header ran the whole width, its buttons ~2000px away). The header (the page's h1, a line under it, a mark before it, its
// buttons at the right) and the body sit in the same width, centred, so the buttons end where the content ends. The header scrolls
// away with the body (3 Dec 2026: "no sticky headers on any page", a header held at the top took a phone's room).
// Four widths, as well-known apps size theirs (GitHub, Linear, Vercel, Stripe):
//   settings  a settings page (Organization, Your account, Preferences, Super admin): its section list (`nav`) on the left and the
//             chosen section in ONE reading column (56rem) beside it, the pair centred; on a phone the list above the column. Columns
//             only for a set of like things inside a section, never two sections side by side (3 Dec 2026)
//   column    forms, one thing to read, a list of rows: a centred column (64rem)
//   wide      dashboards and a list beside its detail: wider, still centred (80rem)
//   full      boards, tables and card grids: the whole width, their grids adding columns as it grows
// On a phone the gutters are the 24px pages always had; a gap of the same on either side on a desktop, more once the width is reached.
//
//   <Page width="column" title="Broadcasts" summary="3 sent this week" actions={<Button size="sm">New broadcast</Button>}>…</Page>
//   <Page width="full" header={<MyOwnHeader />}>…</Page>
//   <Page width="settings" title="Organization" nav={<OrgSectionNav … />}>…the chosen section…</Page>
//
// It is the one way a page is made (3 Dec 2026: "only one place to create a page in the UI library"): no page draws its own outer
// wrapper, title block or width. Every page is marked data-slot="page" with its data-width, which nothing passed in can change, so a
// check can find a page that was not made here.
import * as React from 'react';
import { cn } from '../lib/utils';

export type PageWidth = 'settings' | 'column' | 'wide' | 'full';

/** Each width's measure, for what lines up with a page outside it (a band across the top, say). A settings page with its section list
 *  is the list (13rem), the gap (2.5rem) and the reading column (56rem): SETTINGS_WITH_NAV. */
export const PAGE_WIDTH: Record<PageWidth, string> = { settings: 'max-w-4xl', column: 'max-w-5xl', wide: 'max-w-7xl', full: 'max-w-none' };
export const SETTINGS_WITH_NAV = 'max-w-[71.5rem]';

/** The cards of a grid on a full page, as many across as fit (each at least 20rem): one on a phone, more as the window widens. */
export const PAGE_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(20rem,100%),1fr))] gap-4';

export interface PageProps extends Omit<React.ComponentProps<'section'>, 'title'> {
  /** How wide the header and the body may grow (centred past it). */
  width?: PageWidth;
  /** The page's h1. */
  title?: React.ReactNode;
  /** One line under the title: what is in the page now. */
  summary?: React.ReactNode;
  /** Before the title: the thing's mark or icon. */
  leading?: React.ReactNode;
  /** The page's own buttons, at the header's right (under the title on a phone). */
  actions?: React.ReactNode;
  /** In place of the title's header, for a page that draws its own; still at the page's width. */
  header?: React.ReactNode;
  /** A settings page's section list: beside the one reading column from md, above it on a phone. */
  nav?: React.ReactNode;
  /** The body's content box (at the width): its grid, its gaps. */
  bodyClassName?: string;
  /** A page that fills the window with its own frame (signing in, a shared doc, not found): no gutters and no measure, a `header` of
   *  its own across the top if it has one (a brand bar, held there as the app's own top bar is), and it lays itself out in
   *  `bodyClassName`. Still a page, at the full width. */
  bare?: boolean;
}

function Page({ width = 'column', title, summary, leading, actions, header, nav, bodyClassName, bare = false, className, children, ...props }: PageProps) {
  if (bare) {
    return (
      <section {...props} data-slot="page" data-width="full" data-bare="" className={cn('grid min-h-0 bg-background', header ? 'grid-rows-[auto_minmax(0,1fr)]' : 'grid-rows-[minmax(0,1fr)]', className)}>
        {header && <header data-slot="page-head">{header}</header>}
        <div data-slot="page-body" className={cn('min-h-0 overflow-auto', bodyClassName)}>{children}</div>
      </section>
    );
  }
  const measure = cn('mx-auto w-full min-w-0', nav ? SETTINGS_WITH_NAV : PAGE_WIDTH[width]);
  const head = header ?? (title !== undefined || actions ? (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <div className="flex min-w-0 flex-1 basis-64 items-center gap-3 sm:gap-4">
        {leading}
        <div className="grid min-w-0 gap-0.5">
          <h1 className="text-lg font-semibold tracking-tight break-words">{title}</h1>
          {summary !== undefined && summary !== null && summary !== '' && <p data-slot="page-summary" className="text-sm text-muted-foreground">{summary}</p>}
        </div>
      </div>
      {actions && <div data-slot="page-actions" className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  ) : null);
  return (
    // Custom: the page is the one scroll box, its header in it, so the header scrolls away with the body (3 Dec 2026).
    // The body's row still fills the rest of a short page; a long one grows it and the page scrolls.
    <section {...props} data-slot="page" data-width={width} className={cn('grid min-h-0 grid-rows-[auto_1fr] overflow-auto bg-background [scrollbar-gutter:stable]', className)}>
      <header data-slot="page-head" className={cn('px-6', head ? 'pt-5 pb-4' : 'pt-0')}>
        {head && <div className={measure}>{head}</div>}
      </header>
      <div data-slot="page-body" className="px-6 pb-6">
        {nav ? (
          // The list and the one column, a pair: the header's buttons end where the column ends.
          <div className={cn(measure, 'grid gap-6 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-10')}>
            <div data-slot="page-nav" className="min-w-0">{nav}</div>
            <div data-slot="page-column" className={cn('grid min-w-0 content-start gap-6', bodyClassName)}>{children}</div>
          </div>
        ) : <div className={cn(measure, bodyClassName)}>{children}</div>}
      </div>
    </section>
  );
}

export { Page };
