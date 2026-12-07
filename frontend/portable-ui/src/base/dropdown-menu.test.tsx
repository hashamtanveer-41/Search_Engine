// The kit's DropdownMenu, what it adds to Radix's: a menu opens on its `openAt` item (in view, with the keyboard), and a submenu opens in
// place, under its row, on a phone, and beside the menu elsewhere, kept on the screen (3 Dec 2026).
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from './dropdown-menu';

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.hasPointerCapture ??= () => false;
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

/** The window a phone (the kit's phone query matches) or not. */
const phone = (on: boolean) => vi.stubGlobal('matchMedia', (q: string) => ({ matches: on && q.includes('max-width: 599px'), media: q, addEventListener() {}, removeEventListener() {} }));
const scrolled = () => vi.mocked(Element.prototype.scrollIntoView);
const frame = () => act(() => new Promise<void>((r) => requestAnimationFrame(() => r())));

const ROWS = Array.from({ length: 30 }, (_, i) => `Row ${i + 1}`);
function Menu({ at, inline, onPick }: { at?: string; inline?: boolean; onPick?(row: string): void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger>Open</DropdownMenuTrigger>
      <DropdownMenuContent>
        {ROWS.slice(0, 3).map((r) => <DropdownMenuItem key={r} openAt={r === at} onSelect={() => onPick?.(r)}>{r}</DropdownMenuItem>)}
        <DropdownMenuSub inline={inline}>
          <DropdownMenuSubTrigger>More rows</DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-60" data-rows="">
            {ROWS.slice(3).map((r) => <DropdownMenuItem key={r} openAt={r === at} onSelect={() => onPick?.(r)}>{r}</DropdownMenuItem>)}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
const open = () => fireEvent.keyDown(screen.getByRole('button', { name: 'Open' }), { key: 'Enter' });
const menu = () => document.querySelector<HTMLElement>('[data-slot=dropdown-menu-content]')!;

describe('openAt', () => {
  it('the menu opens on its openAt item: it has the keyboard and is scrolled to the middle of the list', () => {
    scrolled().mockClear();
    render(<Menu at="Row 2" />);
    open();
    const item = screen.getByRole('menuitem', { name: 'Row 2' });
    expect(document.activeElement).toBe(item);
    expect(scrolled().mock.contexts).toContain(item);
    expect(scrolled().mock.calls[scrolled().mock.contexts.indexOf(item)]![0]).toMatchObject({ block: 'center' });
  });
  it('without one, it opens as Radix opens it: from the keyboard on its first item, nothing scrolled to', () => {
    scrolled().mockClear();
    render(<Menu />);
    open();
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Row 1' }));
    expect(scrolled()).not.toHaveBeenCalled();
  });
});

describe('a submenu on a phone: in place, under its row', () => {
  it('a press opens its rows in the menu itself, the menu staying open; a press again closes them; a row picked closes the menu', async () => {
    phone(true);
    const onPick = vi.fn();
    render(<Menu onPick={onPick} />);
    open();
    const row = screen.getByRole('menuitem', { name: 'More rows' });
    expect(row.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('menuitem', { name: 'Row 4' })).toBeNull();
    fireEvent.click(row);
    expect(row.getAttribute('aria-expanded')).toBe('true');
    const group = within(menu()).getByRole('group');
    // in the menu's own list, not a box of its own beside it: the flyout's className is not drawn, its marks are
    expect(group.getAttribute('data-inline')).toBe('');
    expect(group.hasAttribute('data-rows')).toBe(true);
    expect(group.className).not.toContain('w-60');
    expect(document.querySelectorAll('[role=menu]')).toHaveLength(1);
    expect(within(group).getAllByRole('menuitem')).toHaveLength(27);
    fireEvent.click(row);
    expect(within(menu()).queryByRole('group')).toBeNull();
    fireEvent.click(row);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Row 20' }));
    expect(onPick).toHaveBeenCalledWith('Row 20');
    expect(screen.queryByRole('menu')).toBeNull();
  });
  it('→ opens it and ← closes it, from the keyboard', () => {
    phone(true);
    render(<Menu />);
    open();
    const row = screen.getByRole('menuitem', { name: 'More rows' });
    fireEvent.keyDown(row, { key: 'ArrowRight' });
    expect(row.getAttribute('aria-expanded')).toBe('true');
    fireEvent.keyDown(row, { key: 'ArrowLeft' });
    expect(row.getAttribute('aria-expanded')).toBe('false');
  });
  it('opened, it brings its openAt row into the middle of the menu and gives it the keyboard', async () => {
    phone(true);
    render(<Menu at="Row 25" />);
    open();
    scrolled().mockClear();
    fireEvent.click(screen.getByRole('menuitem', { name: 'More rows' }));
    await frame();
    const item = screen.getByRole('menuitem', { name: 'Row 25' });
    expect(document.activeElement).toBe(item);
    expect(scrolled().mock.contexts).toContain(item);
  });
  it('`inline` asks for it anywhere; `inline={false}` keeps the flyout on a phone', () => {
    render(<Menu inline />);
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: 'More rows' }));
    expect(within(menu()).getByRole('group')).toBeTruthy();
    cleanup();
    phone(true);
    render(<Menu inline={false} />);
    open();
    expect(screen.getByRole('menuitem', { name: 'More rows' }).getAttribute('aria-haspopup')).toBe('menu');
  });
});

describe('a submenu elsewhere: beside the menu, on the screen', () => {
  it('opens in a box of its own, 8px clear of the edges and never wider than the screen; its own scroll does not close the menu', async () => {
    phone(false);
    render(<Menu at="Row 25" />);
    open();
    const row = screen.getByRole('menuitem', { name: 'More rows' });
    expect(row.getAttribute('aria-haspopup')).toBe('menu');
    await act(async () => { row.focus(); fireEvent.keyDown(row, { key: 'ArrowRight' }); });
    const sub = document.querySelector<HTMLElement>('[data-slot=dropdown-menu-sub-content]')!;
    expect(sub.getAttribute('role')).toBe('menu');
    expect(menu().contains(sub)).toBe(false);
    expect(sub.className).toContain('max-w-[calc(100vw-16px)]');
    await frame();
    expect(document.activeElement).toBe(within(sub).getByRole('menuitem', { name: 'Row 25' }));
    // past the first moments after opening, the submenu's own list scrolling is its own, not the page's
    await act(() => new Promise((r) => setTimeout(r, 200)));
    fireEvent.scroll(sub);
    await act(() => new Promise((r) => setTimeout(r, 50)));
    expect(screen.getByRole('menuitem', { name: 'Row 1' })).toBeTruthy();
    expect(document.querySelector('[data-slot=dropdown-menu-sub-content]')).toBe(sub);
  });
});
