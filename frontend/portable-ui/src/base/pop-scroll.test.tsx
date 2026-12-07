// A pop-up closes when the page or a list around it scrolls (1 Dec 2026: "just hide them when scrolled, if a persistent type
// then do this"); a persistent one stays open (hidden by Radix while its trigger is out of view); its own scrolling and the first
// moments after it opens do not count.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Popover, PopoverContent, PopoverTrigger } from './popover';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

let now = 0;
const later = (ms: number) => { now += ms; };
const scroll = (target: EventTarget = document) => act(() => { target.dispatchEvent(new Event('scroll', { bubbles: false })); });

describe('a pop-up on a scroll', () => {
  it('closes when the page scrolls, not in the first moments after it opens, nor for its own list', () => {
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const change = vi.fn();
    render(<Popover defaultOpen onOpenChange={change}><PopoverTrigger>Open</PopoverTrigger><PopoverContent><div data-testid="own" style={{ overflow: 'auto' }}>Card</div></PopoverContent></Popover>);
    expect(screen.getByText('Card')).toBeTruthy();
    scroll(); // its opening's own scroll
    later(500);
    scroll(screen.getByTestId('own')); // its own list
    expect(change).not.toHaveBeenCalled();
    scroll(); // the page
    expect(change).toHaveBeenCalledWith(false);
  });
  it('a persistent one stays open, and is hidden by Radix while its trigger is out of view instead', () => {
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const change = vi.fn();
    render(<Popover defaultOpen onOpenChange={change}><PopoverTrigger>Open</PopoverTrigger><PopoverContent persistent>Card</PopoverContent></Popover>);
    const card = document.querySelector<HTMLElement>('[data-slot=popover-content]')!;
    expect(card.dataset.persistent).toBe('');
    later(500);
    scroll();
    expect(change).not.toHaveBeenCalled();
  });
  it('a menu closes the same way', () => {
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const change = vi.fn();
    render(<DropdownMenu onOpenChange={change}><DropdownMenuTrigger>Menu</DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem>One</DropdownMenuItem></DropdownMenuContent></DropdownMenu>);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Menu' }), { key: 'Enter' });
    expect(screen.getByRole('menuitem', { name: 'One' })).toBeTruthy();
    later(500);
    scroll();
    expect(change).toHaveBeenLastCalledWith(false);
  });
  it('closing gives focus back to its trigger without scrolling to it (2 Dec 2026: it scrolled back once the menu had closed)', async () => {
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    render(<DropdownMenu><DropdownMenuTrigger>Menu</DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem>One</DropdownMenuItem></DropdownMenuContent></DropdownMenu>);
    const trigger = screen.getByRole('button', { name: 'Menu' });
    fireEvent.keyDown(trigger, { key: 'Enter' });
    focus.mockClear();
    fireEvent.keyDown(screen.getByRole('menuitem', { name: 'One' }), { key: 'Escape' });
    // the close finishes on its spring; then focus goes back
    await vi.waitFor(() => expect(focus.mock.contexts).toContain(trigger), { timeout: 3000 });
    const back = focus.mock.calls[focus.mock.contexts.indexOf(trigger)];
    expect(back[0]).toEqual({ preventScroll: true });
  });
  it('a persistent one greys the rest, lays its trigger outlined on top with a hint, warns in development, and takes it all away on closing (2 Dec 2026)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(<Popover><PopoverTrigger>Open</PopoverTrigger><PopoverContent persistent>Card</PopoverContent></Popover>);
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    await vi.waitFor(() => expect(document.querySelector('[data-slot=pop-shade]')).toBeTruthy());
    expect(document.querySelector('[data-slot=pop-hint]')?.textContent).toMatch(/Esc or click outside/);
    expect(document.querySelector('[data-pop-trigger]')?.textContent).toBe('Open');
    expect(warn.mock.calls.some(([m]) => String(m).includes('extreme edge case'))).toBe(true);
    fireEvent.keyDown(document.querySelector('[data-slot=popover-content]')!, { key: 'Escape' });
    await vi.waitFor(() => expect(document.querySelector('[data-slot=pop-shade]')).toBeNull());
    expect(document.querySelector('[data-slot=pop-hint]')).toBeNull();
  });
  it('a pop-up that is not persistent draws no shade and gives no warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(<Popover defaultOpen><PopoverTrigger>Open</PopoverTrigger><PopoverContent>Card</PopoverContent></Popover>);
    await new Promise((r) => setTimeout(r, 100));
    expect(document.querySelector('[data-slot=pop-shade]')).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });
  it('a menu and a select can be persistent too; a persistent select hangs from its trigger so it can follow it (2 Dec 2026)', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(<DropdownMenu defaultOpen><DropdownMenuTrigger>Menu</DropdownMenuTrigger><DropdownMenuContent persistent><DropdownMenuItem>One</DropdownMenuItem></DropdownMenuContent></DropdownMenu>);
    expect(document.querySelector<HTMLElement>('[data-slot=dropdown-menu-content]')!.dataset.persistent).toBe('');
    await vi.waitFor(() => expect(document.querySelector('[data-slot=pop-shade]')).toBeTruthy());
    cleanup();
    render(<Select defaultOpen defaultValue="a"><SelectTrigger width="md" aria-label="Pick"><SelectValue /></SelectTrigger><SelectContent persistent><SelectItem value="a">A</SelectItem></SelectContent></Select>);
    const list = document.querySelector<HTMLElement>('[data-slot=select-content]')!;
    expect(list.dataset.persistent).toBe('');
    expect(list.dataset.position).toBe('popper');
  });
});
