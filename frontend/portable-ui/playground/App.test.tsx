// The playground's shell (App.tsx): which theme it opens on, from the URL and from what an earlier
// visit saved.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { App, PAGES } from './App';
import { STATES } from './States';
import { AREA_STATES } from './states';

const at = (search: string) => history.replaceState(null, '', `/${search}`);
const header = () => within(document.querySelector('header')!);

beforeAll(() => {
  // what the playground's Vite config defines at build time
  vi.stubGlobal('__PG_VERSION__', '0.0.0');
  vi.stubGlobal('__PG_COMMIT__', 'test');
  vi.stubGlobal('__PG_BUILT__', '2026-11-08T00:00:00Z');
  Element.prototype.scrollIntoView = vi.fn();
  window.matchMedia = vi.fn((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList);
});
beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); at(''); });

describe('the playground shell', () => {
  it('draws in the URL’s theme over the saved one, and a toggle keeps the link true', () => {
    localStorage.setItem('pg/theme', 'light');
    at('?theme=dark');
    render(<App />);
    expect(document.documentElement.dataset.theme).toBe('dark');
    fireEvent.click(header().getByRole('button', { name: 'Light theme' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(location.search).toBe('?theme=light');
    expect(localStorage.getItem('pg/theme')).toBe('light');
  });

  it('opens on the first page, with no tabs, whatever an old link names', () => {
    at('?view=lessons&lesson=limits&page=nothing-here');
    render(<App />);
    expect(header().queryAllByRole('tab')).toEqual([]);
    expect(screen.getByRole('heading', { level: 1, name: 'Colours' })).toBeTruthy();
  });

  it('opens the page the link names (its file fetched then), and the list goes to another, in the URL', async () => {
    at('?page=buttons&theme=dark');
    render(<App />);
    expect(await screen.findByRole('button', { name: 'Extra small' }, { timeout: 20_000 })).toBeTruthy();
    const pages = within(screen.getByRole('navigation', { name: 'Pages' }));
    expect(pages.getByRole('link', { name: 'Buttons' }).getAttribute('aria-current')).toBe('page');
    fireEvent.click(pages.getByRole('link', { name: 'Alerts' }));
    expect(location.search).toBe('?theme=dark&page=alerts');
    expect(screen.getByRole('heading', { level: 1, name: 'Alerts' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Extra small' })).toBeNull();
  }, 30_000);

  it('lays every page out in one column: no section spans a second one', () => {
    for (const p of PAGES) {
      at(`?page=${p.id}`);
      const { unmount } = render(<App />);
      expect(document.querySelector('main section[class*="col-span"]'), p.id).toBeNull();
      unmount();
    }
    // Draws every page in turn: under the full suite's load it ran 31–51 s (30 Nov 2026) against the 30 s default.
  }, 90_000);

  it('gives the chat kit a page per widget set, each loading its own file, and the States view a table per set', async () => {
    const sets: [string, string][] = [['conversation', 'Conversation'], ['rail', 'On its own'], ['annotations', 'Pieces'], ['composer', 'Markdown composer'],
      ['attachments', 'Tiles'], ['question', 'Question card'], ['actions', 'Message actions']];
    expect(PAGES.filter((p) => p.group === 'Chat').map((p) => p.id)).toEqual(sets.map(([id]) => id));
    // every Chat page but the Conversation (the others together) has its table; Day lanes has a table and no page
    const own = STATES.filter((p) => p.group === 'Chat');
    expect(own.map((p) => p.id)).toEqual(['chat-messages', 'chat-rail', 'chat-annotations', 'chat-composer', 'chat-attachments', 'chat-question', 'chat-actions', 'chat-day-lanes']);
    // the foundations' tables are the kit's own (Derived), drawn the same way
    expect(AREA_STATES.length).toBeGreaterThan(0);
    expect(AREA_STATES.every((p) => STATES.includes(p) && p.group === 'Derived')).toBe(true);
    // only the kit's own groups, and no mockup or area page of an app
    expect([...PAGES, ...STATES].every((p) => ['Foundations', 'Base', 'Derived', 'Chat'].includes(p.group as string))).toBe(true);
    expect([...PAGES, ...STATES].some((p) => /^(db|mock|area)-/.test(p.id))).toBe(false);
    for (const [id, section] of sets) {
      at(`?page=${id}`);
      const { unmount } = render(<App />);
      expect((await screen.findAllByText(section, {}, { timeout: 5000 })).length, id).toBeGreaterThan(0);
      unmount();
    }
  }, 90_000);

  it('has every page once, each with its own id', () => {
    const ids = PAGES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
