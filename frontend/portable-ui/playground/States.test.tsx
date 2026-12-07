// The States view: a widget's variants by its states, each state held still in its cell.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { App } from './App';
import { MatrixTable, STATES } from './States';
import { AREA_STATES } from './states';

const at = (search: string) => history.replaceState(null, '', `/${search}`);
beforeAll(() => {
  vi.stubGlobal('__PG_VERSION__', '0.0.0');
  vi.stubGlobal('__PG_COMMIT__', 'test');
  vi.stubGlobal('__PG_BUILT__', '2026-11-08T00:00:00Z');
  Element.prototype.scrollIntoView = vi.fn();
  window.matchMedia = vi.fn((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList);
});
afterEach(() => { cleanup(); at(''); });

describe('a state matrix', () => {
  it('has a column per state and a row per variant, each cell holding its column’s state, inert', () => {
    render(<MatrixTable columns={['Rest', 'Hover', 'Pressed', 'Focus', 'Disabled']} rows={[{ name: 'Primary', cell: (c) => <button disabled={c === 'Disabled'}>{c}</button> }]} />);
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['', 'Rest', 'Hover', 'Pressed', 'Focus', 'Disabled']);
    expect(within(table).getByRole('rowheader').textContent).toBe('Primary');
    const cells = [...table.querySelectorAll('td')];
    expect(cells.map((td) => td.getAttribute('data-force'))).toEqual([null, 'hover', 'hover pressed', 'focus', null]);
    for (const td of cells) expect(td.firstElementChild!.hasAttribute('inert')).toBe(true);
  });
});

describe('the States view', () => {
  it('lays larger widgets out as cases side by side, each stretched to its row’s height', () => {
    render(<MatrixTable align="start" columns={['Short', 'Tall']} rows={[{ name: 'Card', cell: (c) => <div>{c}</div> }]} />);
    const cases = Array.from(document.querySelectorAll('[data-slot=state-case]'));
    expect(cases).toHaveLength(2);
    // a grid stretches its one child to its height; the figure gives the case the rest of the row under its caption
    for (const el of cases) {
      expect(el.className).toContain('grid');
      expect(el.parentElement!.className).toContain('grid-rows-[auto_minmax(0,1fr)]');
    }
    expect(cases[0].parentElement!.parentElement!.className).not.toContain('items-start');
    // every line the cases wrap onto is as tall as the board's tallest
    expect(document.querySelector('[data-slot=state-cases]')!.className).toContain('auto-rows-fr');
  });

  it('has a page per widget, each with its own id', () => {
    const ids = STATES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('is reached from the header (its file fetched then), lists the widgets, and draws each one’s matrix', async () => {
    at('?theme=light');
    render(<App />);
    fireEvent.click(within(screen.getByRole('navigation', { name: 'View' })).getByRole('link', { name: 'States' }));
    expect(location.search).toBe('?theme=light&view=states');
    const widgets = within(await screen.findByRole('navigation', { name: 'Widgets' }, { timeout: 20_000 }));
    expect(widgets.getByRole('link', { name: 'Button' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getAllByRole('table').length).toBeGreaterThan(1);
    fireEvent.click(widgets.getByRole('link', { name: 'Tabs' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Tabs' })).toBeTruthy();
    expect(location.search).toBe('?theme=light&view=states&page=tabs');
  }, 30_000);

  // The mock app's areas draw their own tables in their own tests (playground/states/*.test.tsx).
  it('draws every widget’s page without an error', async () => {
    for (const p of STATES.filter((x) => !AREA_STATES.includes(x))) {
      at(`?view=states&page=${p.id}`);
      const { unmount } = render(<App />);
      // The page's own title comes first; a widget may draw a page header of the same name in it (Docs draws the workspace's Docs tab).
      const titles = await screen.findAllByRole('heading', { level: 1, name: p.title }, { timeout: 5000 });
      expect(titles.length, p.id).toBeGreaterThan(0);
      unmount();
    }
    // Draws every page in turn: under the full suite's load it ran past 30 s (31–41 s on 30 Nov 2026) as the pages grew.
  }, 90_000);

  it('holds the rail’s pane open on its States page, with separators in it, and none at rest', async () => {
    at('?view=states&page=chat-rail&theme=light');
    render(<App />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Rail' }, { timeout: 5000 })).toBeTruthy();
    const panes = Array.from(document.querySelectorAll<HTMLElement>('[data-rail-pane]'));
    expect(panes.length).toBe(3);
    for (const pane of panes) expect(pane.querySelectorAll('[data-rail-separator]').length).toBeGreaterThan(0);
    // The third is opened on a row after a change of day, with a long gap a few rows from it: both kinds are in it.
    expect(panes[2].querySelectorAll('[data-rail-separator]').length).toBeGreaterThanOrEqual(2);
    // At rest the ticks carry no separators: only the open panes do.
    expect(document.querySelectorAll('[data-chat-rail] [data-rail-stack] [data-rail-separator]').length).toBe(0);
  }, 30_000);
});
