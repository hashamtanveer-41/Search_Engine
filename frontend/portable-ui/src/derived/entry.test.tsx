// Entry: a large item that opens in place. Its line opens it (its actions never do), a list can keep one open at a time, the body adds
// its own spacing (the panel none), and it shares the card's header and unread look.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { inClosedFold } from '../base/fold';
import { DropdownMenuItem } from '../base/dropdown-menu';
import { Entry, EntryList } from './entry';

afterEach(cleanup);

const trigger = (name: string) => screen.getByRole('button', { name });

describe('Entry', () => {
  it('opens from its line and closes again, its chevron turning', () => {
    render(<EntryList label="Runs"><Entry title="Run 57" subtitle="acme/app · 3 min ago"><p>All 12 steps passed.</p></Entry></EntryList>);
    expect(trigger('Run 57').getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(trigger('Run 57'));
    expect(trigger('Run 57').getAttribute('aria-expanded')).toBe('true');
    expect(inClosedFold(screen.getByText('All 12 steps passed.'))).toBe(false);
    expect(document.querySelector('[data-slot=entry-chevron]')!.getAttribute('class')).toContain('rotate-90');
    fireEvent.click(trigger('Run 57'));
    expect(inClosedFold(screen.getByText('All 12 steps passed.'))).toBe(true);
  });

  it('never opens from its actions or its ⋯', () => {
    let copied = 0;
    render(<EntryList><Entry title="MR 412" actions={<button type="button" onClick={() => copied++}>Copy link</button>}
      menu={<DropdownMenuItem>Close it</DropdownMenuItem>}>Body</Entry></EntryList>);
    fireEvent.click(trigger('Copy link'));
    expect(copied).toBe(1);
    expect(trigger('MR 412').getAttribute('aria-expanded')).toBe('false');
    fireEvent.keyDown(trigger('More for MR 412'), { key: 'Enter' });
    expect(document.querySelector('[data-slot=entry-trigger]')!.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByRole('menuitem', { name: 'Close it' })).toBeTruthy();
  });

  it('keeps one open at a time in a single list', () => {
    render(<EntryList single><Entry value="a" title="First">One</Entry><Entry value="b" title="Second">Two</Entry></EntryList>);
    fireEvent.click(trigger('First'));
    fireEvent.click(trigger('Second'));
    expect(trigger('First').getAttribute('aria-expanded')).toBe('false');
    expect(trigger('Second').getAttribute('aria-expanded')).toBe('true');
  });

  it('lets several stay open in a plain list', () => {
    render(<EntryList><Entry title="First">One</Entry><Entry title="Second">Two</Entry></EntryList>);
    fireEvent.click(trigger('First'));
    fireEvent.click(trigger('Second'));
    expect(trigger('First').getAttribute('aria-expanded')).toBe('true');
  });

  it('pads its own body (the panel adds none), under the title on a wide screen, with a bar at its top that scrolls with it (no sticky headers)', () => {
    render(<EntryList><Entry title="MR 412" defaultOpen bar={<span>Merge · Close</span>}>Evidence</Entry></EntryList>);
    const body = document.querySelector<HTMLElement>('[data-slot=entry-body]')!;
    expect(body.className).toContain('sm:px-10');
    expect(body.parentElement!.className.split(/\s+/)).toEqual(['min-w-0']);
    expect(document.querySelector('[data-slot=entry-bar]')!.className).not.toMatch(/\b(sticky|fixed)\b/);
    expect(document.querySelector('[data-slot=entry-body]')!.firstElementChild!.getAttribute('data-slot')).toBe('entry-bar');
    expect(document.querySelector('[data-slot=entry-bar]')!.className).toContain('sm:-mx-10');
  });

  it('keeps one inset: the lines under the title start after the chevron, the body the same at both sides, a step apart', () => {
    render(<EntryList><Entry title="Thread" subtitle="chip.tsx · 1 comment" status={<span>Open</span>} defaultOpen>Body</Entry></EntryList>);
    const header = document.querySelector<HTMLElement>('[data-slot=entry] [data-slot=item-card-header]')!;
    for (const slot of ['item-card-subtitle', 'item-card-status']) {
      const cls = header.querySelector(`[data-slot=${slot}]`)!.className;
      expect(cls).toContain('col-[2/-1]');
      expect(cls).not.toContain('col-span-full');
    }
    // the title and the lines under it close, as a line in a list (no card header's step between them)
    expect(header.querySelector('[data-slot=item-card-title]')!.className).not.toContain('mb-1');
    // the line's top padding, the gap to the body and the body's bottom are one step; opened, no band of its own on hover
    expect(header.className).toContain('py-3');
    expect(header.className).not.toContain('hover:bg-accent');
    fireEvent.click(trigger('Thread'));
    expect(header.className).toContain('hover:bg-accent');
    const body = document.querySelector<HTMLElement>('[data-slot=entry-body]')!.className.split(/\s+/);
    expect(body).toEqual(expect.arrayContaining(['gap-3', 'pb-3', 'px-3', 'sm:px-10']));
    expect(body.some((c) => /^sm:p[se]-/.test(c))).toBe(false);
    cleanup();
    // its actions stand beside the title and the lines under it, which stop before them: a taller button pushes nothing down
    render(<EntryList><Entry title=" Tasks widgets" status={<span>3 tests · 1 failing</span>} actions={<button type="button">Open the task</button>}>x</Entry></EntryList>);
    const withEnd = document.querySelector<HTMLElement>('[data-slot=entry] [data-slot=item-card-header]')!;
    expect(withEnd.querySelector('[data-slot=item-card-end]')!.className).toContain('row-(--item-end-rows)');
    expect(withEnd.style.getPropertyValue('--item-end-rows')).toBe('1 / span 2');
    expect(withEnd.querySelector('[data-slot=item-card-status]')!.className).toContain('col-[2/-2]');
    cleanup();
    render(<EntryList><Entry size="compact" title="Compact" defaultOpen>Body</Entry></EntryList>);
    expect(document.querySelector('[data-slot=entry-body]')!.className).toContain('sm:px-9');
  });

  it('shares the card’s header: icon at the top left, status under the title, unread in blue', () => {
    render(<EntryList><Entry unread icon={<svg data-testid="mark" />} title="Review thread" status={<span>Open</span>}>x</Entry></EntryList>);
    const header = document.querySelector<HTMLElement>('[data-slot=entry] [data-slot=item-card-header]')!;
    expect(header.className).toContain('items-start');
    expect(header.querySelector('[data-slot=item-card-status]')!.textContent).toBe('Open');
    expect(header.querySelector('[data-slot=item-card-title]')!.className).toContain('text-info');
    expect(header.querySelector('[data-slot=item-card-icon]')!.className).toContain('text-info');
  });

  it('has a compact size and a side edge in a state’s colour', () => {
    render(<EntryList><Entry size="compact" edge="bad" title="Nightly failed">x</Entry></EntryList>);
    const li = document.querySelector<HTMLElement>('[data-slot=entry]')!;
    expect(li.dataset.size).toBe('compact');
    expect(li.className).toContain('before:bg-bad');
    // drawn over the start, so the line does not shift against the others
    expect(li.className).not.toContain('border-s');
  });
});
