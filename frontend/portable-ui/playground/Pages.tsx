// A view of the playground as pages: the list of them beside the page (by group), a select over the
// page on a phone, and the page the URL names (an unknown one is the first). The components (App.tsx's
// PAGES) and the States view (States.tsx) are both drawn with it.
import * as React from 'react';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '../src/base/select';
import { Component, FileText } from 'lucide-react';
import { SearchMenu } from '../src/derived/search-menu';
import { navigate, parseRoute, routeSearch } from './route';
import { widgetIndex } from './widget-index';
import { LoadingBlock } from '../src/derived/loading';

export interface PageEntry {
  id: string;
  title: string;
  group: string;
  Page: React.ComponentType;
  /** Under its title, in place of its group's line. */
  about?: string;
  /** Drawn wider (a table of states). */
  wide?: boolean;
}

/** The page the URL names (an unknown one is the first), beside the list of pages; on a phone the list
 *  is a select over the page. */
/** Finds a page or a widget on one (its sections, read from the playground's source on first use) and goes there. */
function WidgetSearch({ pages, withSections, className }: { pages: PageEntry[]; withSections: boolean; className?: string }) {
  const [q, setQ] = React.useState('');
  const [sections, setSections] = React.useState<Map<string, string[]>>(new Map());
  const load = () => { if (withSections) void widgetIndex().then(setSections, () => undefined); };
  const items = React.useMemo(() => pages.flatMap((p) => [
    { id: p.id, label: p.title, description: p.group, page: p.id, section: undefined as string | undefined, icon: <FileText /> },
    ...(sections.get(p.id) ?? []).filter((t) => t.toLowerCase() !== p.title.toLowerCase())
      .map((t) => ({ id: `${p.id}#${t}`, label: t, description: `${p.group} › ${p.title}`, page: p.id, section: t, icon: <Component /> })),
  ]), [pages, sections]);
  return (
    <div className={className} onFocusCapture={load} onPointerEnter={load}>
      <SearchMenu label="Search widgets" placeholder="Search widgets" items={items} value={q} onValueChange={setQ} max={10} menuClassName="min-w-72"
        onPick={(it) => { setQ(''); navigate({ page: it.page }); if (it.section) showSection(it.section); }} />
    </div>
  );
}

/** Scrolls to the section with this title once its page has drawn it (a page can be loading). */
function showSection(title: string, tries = 60) {
  const h = [...document.querySelectorAll('main section > h2')].find((el) => el.firstChild?.textContent?.trim().toLowerCase() === title.toLowerCase());
  if (h) { h.parentElement!.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
  if (tries > 0) requestAnimationFrame(() => showSection(title, tries - 1));
}

export function Pages({ pages, groups, about, page, label, withSections = false }: { pages: PageEntry[]; groups: string[]; about: Record<string, string>; page: string | null; label: string; /** The search also finds the widgets on each page (App's pages). */ withSections?: boolean }) {
  const current = pages.find((p) => p.id === page) ?? pages[0];
  const go = (id: string) => navigate({ page: id });
  const main = React.useRef<HTMLElement>(null);
  // A new page opens at its top.
  React.useLayoutEffect(() => { main.current?.scrollTo?.(0, 0); }, [current.id]);
  return (
    <div className="flex h-full">
      <nav aria-label={label} className="hidden w-56 shrink-0 overflow-y-auto border-r p-3 md:block">
        <WidgetSearch pages={pages} withSections={withSections} className="mb-4" />
        {groups.map((g) => (
          <div key={g} className="mb-5 last:mb-0">
            {/* A group's name stands out from its pages (30 Nov 2026): bold, in full colour, with how many it holds. */}
            <h2 className="flex items-center gap-2 px-2 pb-1.5 text-[11px] font-semibold tracking-wider text-foreground uppercase">
              <span aria-hidden className="h-3 w-0.5 rounded-full bg-info" />{g}
              <span className="ms-auto font-normal tracking-normal text-muted-foreground tabular-nums">{pages.filter((p) => p.group === g).length}</span>
            </h2>
            <ul className="grid gap-px">
              {pages.filter((p) => p.group === g).map((p) => (
                <li key={p.id}>
                  <a href={routeSearch({ ...parseRoute(location.search), page: p.id })} aria-current={p.id === current.id ? 'page' : undefined}
                    onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(p.id); }}
                    className="block rounded-md px-2 py-1.5 text-sm text-muted-foreground outline-none hover:bg-accent hover:text-foreground aria-[current=page]:bg-accent aria-[current=page]:font-medium aria-[current=page]:text-foreground ui-focus">
                    {p.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <main ref={main} className="relative min-w-0 flex-1 overflow-y-auto">
        <div className={`mx-auto grid grid-cols-1 gap-5 p-4 sm:p-6 ${current.wide ? 'max-w-7xl' : 'max-w-4xl'}`}>
          <header className="grid gap-3">
            <div className="grid gap-2 md:hidden">
              <WidgetSearch pages={pages} withSections={withSections} />
              <Select value={current.id} onValueChange={go}>
                <SelectTrigger width="full" aria-label={label}><SelectValue /></SelectTrigger>
                <SelectContent>
                  {groups.map((g) => (
                    <SelectGroup key={g}><SelectLabel>{g}</SelectLabel>
                      {pages.filter((p) => p.group === g).map((p) => <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>)}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1">
              <h1 className="text-xl font-semibold tracking-tight">{current.title}</h1>
              <p className="text-sm text-muted-foreground">{current.about ?? about[current.group]}</p>
            </div>
          </header>
          {/* A page in its own file is fetched when it is first opened (App.tsx's PAGES): the first visit loads one page, not all. */}
          <React.Suspense fallback={<PageLoading />}><current.Page /></React.Suspense>
        </div>
      </main>
    </div>
  );
}

/** What a page shows while its file is on its way: a spinner and a line in its room. */
export function PageLoading() {
  return (
    <LoadingBlock label="Loading the page…" className="min-h-[24rem]" />
  );
}
