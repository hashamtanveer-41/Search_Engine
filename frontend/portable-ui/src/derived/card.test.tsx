// A card's header keeps a second row (and its action across both) only when it has a description, so
// a card with a title alone has no empty row's gap under it.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import * as React from 'react';
import { screen } from '@testing-library/react';
import { CardBase, type CardBaseProps } from '../base/card';
import { Card, CardAction, CardDescription, CardHeader, CardTitle, ItemCard, ItemTable } from './card';
import { DropdownMenuItem } from '../base/dropdown-menu';
import { List, ListItem } from './list';


afterEach(cleanup);

describe('a card’s header', () => {
  it('has one row with a title alone, and a second (the action across both) only with a description', () => {
    render(<Card><CardHeader><CardTitle>Members</CardTitle><CardAction>…</CardAction></CardHeader></Card>);
    const header = document.querySelector<HTMLElement>('[data-slot=card-header]')!;
    const classes = header.className.split(/\s+/);
    expect(classes).not.toContain('grid-rows-[auto_auto]');
    expect(classes).toContain('has-data-[slot=card-description]:grid-rows-[auto_auto]');
    expect(document.querySelector('[data-slot=card-action]')!.className.split(/\s+/)).not.toContain('row-span-2');
    expect(classes.some((c) => c.includes('[data-slot=card-description]') && c.endsWith('row-span-2'))).toBe(true);
  });

  it('still draws a description under the title when there is one', () => {
    render(<Card><CardHeader><CardTitle>Contribution</CardTitle><CardDescription>Since the project began.</CardDescription></CardHeader></Card>);
    expect(document.querySelector('[data-slot=card-description]')!.textContent).toBe('Since the project began.');
  });
});

describe('ItemCard', () => {
  it('draws its title, what it is, its state and actions, the body, and a footer at the bottom, on the base surface', () => {
    render(<ItemCard icon={<svg data-testid="mark" />} title="Planner" subtitle="atlas · 3 repos" state={<span>Up</span>}
      actions={<button type="button">More</button>} footer={<button type="button">Open</button>} edge="bad">Two previews running.</ItemCard>);
    const card = document.querySelector<HTMLElement>('[data-slot=item-card]')!;
    // the base sets the height: the card is the base, filling its cell
    expect(card.dataset.edge).toBe('bad');
    expect(card.className.split(/\s+/)).toContain('only:h-full');
    expect(screen.getByRole('heading', { level: 3, name: 'Planner' }).className).toContain('break-words');
    expect(card.querySelector('[data-slot=item-card-subtitle]')!.textContent).toBe('atlas · 3 repos');
    expect(card.querySelector('[data-slot=item-card-end]')!.textContent).toBe('UpMore');
    expect(card.querySelector('[data-slot=item-card-body]')!.className).toContain('flex-1');
    expect(card.querySelector('[data-slot=item-card-footer]')!.className).toContain('mt-auto');
    expect(screen.getByTestId('mark')).toBeTruthy();
  });

  it('leaves out what it is not given', () => {
    render(<ItemCard title="Empty" />);
    for (const slot of ['item-card-icon', 'item-card-subtitle', 'item-card-status', 'item-card-reason', 'item-card-end', 'item-card-body', 'item-card-footer', 'item-card-meta'])
      expect(document.querySelector(`[data-slot=${slot}]`)).toBeNull();
  });

  it('takes another base in CardBase’s place, handing it the same props; Card does too', () => {
    const seen: CardBaseProps[] = [];
    function Glass(props: CardBaseProps) { seen.push(props); return <section data-glass="" className={props.className}>{props.children}</section>; }
    render(<><ItemCard base={Glass} title="Release 0.6" tone="quiet" edge="ok" /><Card base={Glass}>Hand-built</Card></>);
    expect(document.querySelectorAll('[data-glass]')).toHaveLength(2);
    expect(seen[0]).toMatchObject({ tone: 'quiet', edge: 'ok', pad: 'md' });
    expect(seen[1]).toMatchObject({ tone: 'raised', pad: 'none' });
    expect(screen.getByText('Release 0.6')).toBeTruthy();
    // the default base is CardBase
    cleanup();
    render(<Card>Plain</Card>);
    expect(document.querySelector('[data-slot=card]')!.className.split(/\s+/)).toContain('only:h-full');
    void CardBase; void React;
  });
});

describe('the one card', () => {
  it('keeps the header on one line: icon at the top left, the title, then icon actions and the ⋯; status under the title', () => {
    render(<ItemCard icon={<svg data-testid="mark" />} title="Preview #119" status={<span>Up</span>} subtitle="Built Ahead Docs"
      actions={<button type="button">Copy link</button>} menu={<DropdownMenuItem>Stop</DropdownMenuItem>} />);
    const header = document.querySelector<HTMLElement>('[data-slot=item-card-header]')!;
    expect(header.className).toContain('items-start');
    expect(header.firstElementChild!.getAttribute('data-slot')).toBe('item-card-icon');
    // the title beside the icon; its state and what it is start at the left edge, under the icon (3 Dec 2026: no column
    // kept under the icon, at any size)
    expect([...header.children].map((c) => c.getAttribute('data-slot'))).toEqual(['item-card-icon', 'item-card-title', 'item-card-status', 'item-card-subtitle', 'item-card-end']);
    expect(header.style.getPropertyValue('--item-cols')).toBe('auto minmax(0,1fr) auto');
    expect(header.querySelector('[data-slot=item-card-title]')!.className).toContain('col-start-(--item-title)');
    for (const slot of ['item-card-status', 'item-card-subtitle']) expect(header.querySelector(`[data-slot=${slot}]`)!.className).toContain('col-span-full');
    expect(header.querySelector('[data-slot=item-card-end]')!.className).toContain('row-start-1');
    const end = header.querySelector('[data-slot=item-card-end]')!;
    expect(end.lastElementChild!.getAttribute('aria-label')).toBe('More for Preview #119');
    expect(end.textContent).toContain('Copy link');
  });

  it('statusBeside keeps the state under the title, beside the icon, which stands by both lines (an App’s tile)', () => {
    render(<ItemCard icon={<svg />} title="atlas" status={<span>Failing</span>} statusBeside menu={<DropdownMenuItem>Settings</DropdownMenuItem>} />);
    const header = document.querySelector<HTMLElement>('[data-slot=item-card-header]')!;
    const status = header.querySelector<HTMLElement>('[data-slot=item-card-status]')!;
    expect(status.hasAttribute('data-beside')).toBe(true);
    expect(status.className).toContain('col-start-(--item-title)');
    expect(status.className).toContain('row-start-2');
    expect(status.className).not.toContain('col-span-full');
    expect(header.querySelector('[data-slot=item-card-icon]')!.className).toContain('row-span-2');
    cleanup();
    // without it (every other card), nothing changes: the state at the left edge, the icon on the title's line only
    render(<ItemCard icon={<svg />} title="atlas" status={<span>Failing</span>} />);
    expect(document.querySelector('[data-slot=item-card-status]')!.hasAttribute('data-beside')).toBe(false);
    expect(document.querySelector('[data-slot=item-card-status]')!.className).toContain('col-span-full');
    expect(document.querySelector('[data-slot=item-card-icon]')!.className).not.toContain('row-span-2');
    expect(document.querySelector('[data-slot=item-card-title]')!.className).toContain('[&:not(:last-child)]:mb-1');
  });

  it('keeps no icon column when it has no icon', () => {
    render(<ItemCard title="main → release" />);
    expect(document.querySelector('[data-slot=item-card-header]')!.children).toHaveLength(1);
  });

  it('opens its ⋯ with the entries given', async () => {
    render(<ItemCard title="Planner" menu={<DropdownMenuItem>Archive</DropdownMenuItem>} />);
    fireEvent.keyDown(screen.getByRole('button', { name: 'More for Planner' }), { key: 'Enter' });
    expect(await screen.findByRole('menuitem', { name: 'Archive' })).toBeTruthy();
  });

  it('gives the reason its own line in the bad tone, and the facts and buttons the foot', () => {
    render(<ItemCard title="Nightly" status={<span>Failed</span>} reason="The box ran out of disk." meta="07:00 · 3 days in a row"
      footer={<button type="button">Run now</button>} />);
    const reason = document.querySelector<HTMLElement>('[data-slot=item-card-reason]')!;
    expect(reason.className).toContain('text-bad');
    expect(reason.textContent).toBe('The box ran out of disk.');
    // in the title's column, right under the state, so it lines up with the title whatever the icon's size
    expect(reason.previousElementSibling!.getAttribute('data-slot')).toBe('item-card-status');
    const foot = document.querySelector<HTMLElement>('[data-slot=item-card-footer]')!;
    expect(foot.className).toContain('mt-auto');
    expect(foot.querySelector('[data-slot=item-card-meta]')!.textContent).toBe('07:00 · 3 days in a row');
  });

  it('draws unread as a blue title and icon, with no dot', () => {
    render(<ItemCard unread icon={<svg data-testid="mark" />} title="New comment" />);
    expect(document.querySelector('[data-slot=item-card-title]')!.className).toContain('text-info');
    expect(document.querySelector('[data-slot=item-card-icon]')!.className).toContain('text-info');
    expect(document.querySelector('[data-slot=item-card]')!.className).not.toMatch(/before:/);
  });

  it('is pressed as a whole from its title, its actions staying buttons of their own', async () => {
    const pressed: string[] = [];
    render(<ItemCard title="Docs on xtmd" onPress={() => pressed.push('card')} actions={<button type="button" onClick={() => pressed.push('copy')}>Copy</button>} />);
    fireEvent.click(screen.getByRole('button', { name: 'Docs on xtmd' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    expect(pressed).toEqual(['card', 'copy']);
    expect(screen.getByRole('button', { name: 'Docs on xtmd' }).className).toContain('after:inset-0');
  });

  it('has a header variant (a band over its body) and an alert variant (a tone’s fill)', () => {
    const { rerender } = render(<ItemCard variant="header" title="What changed">Three commits.</ItemCard>);
    expect(document.querySelector('[data-slot=item-card-header]')!.className).toContain('border-b');
    expect(document.querySelector('[data-slot=item-card-body]')!.className).toContain('p-4');
    rerender(<ItemCard variant="alert" tint="ok" title="Key made">Copy it now.</ItemCard>);
    expect(document.querySelector<HTMLElement>('[data-slot=item-card]')!.dataset.tint).toBe('ok');
  });

  it('is the row a List draws: ListItem is its row variant', () => {
    render(<List label="Workers"><ListItem leading={<svg data-testid="dot" />} title="worker-1" description="Online" trailing="2 min" unread /></List>);
    const row = document.querySelector('[data-slot=list-item] [data-slot=item-card]')!;
    expect(row.getAttribute('data-variant')).toBe('row');
    expect(row.querySelector('[data-slot=item-card-title]')!.className).toContain('text-info');
    expect(row.querySelector('[data-slot=list-item-trailing]')!.textContent).toBe('2 min');
  });
});

describe('a row’s facts', () => {
  it('sit in the title’s column, under what it is, so they line up with the title', () => {
    render(<ItemCard variant="row" icon={<svg />} title="Storage plan" subtitle="What a workspace needs." meta="Murillo · 2 days ago" />);
    const meta = document.querySelector('[data-slot=item-card-meta]')!;
    expect(meta.previousElementSibling!.getAttribute('data-slot')).toBe('item-card-subtitle');
    expect(document.querySelector('[data-slot=item-card-footer]')).toBeNull();
  });

  it('a wide end (a meter) stands beside the lines under the title, and on a phone runs across under them; a plain end stays on the title\'s line', () => {
    const { rerender } = render(<ItemCard variant="row" title="Scout" status={<span>Up</span>} subtitle="Planner" wideEnd actions={<span>meter</span>} />);
    const header = () => document.querySelector<HTMLElement>('[data-slot=item-card-header]')!;
    const end = () => document.querySelector('[data-slot=item-card-end]')!;
    expect(header().style.getPropertyValue('--item-end-rows')).toBe('1 / span 3');
    expect(header().style.getPropertyValue('--item-cols-phone')).toBe('minmax(0,1fr)');
    expect(end().className).toContain('row-(--item-end-rows)');
    expect(end().className).toContain('max-sm:col-span-full');
    expect(document.querySelector('[data-slot=item-card-status]')!.className).toContain('col-[1/-2]');
    rerender(<ItemCard variant="row" title="Scout" status={<span>Up</span>} actions={<span>meter</span>} />);
    expect(end().className).toContain('row-start-1');
    expect(end().className).not.toContain('max-sm:col-span-full');
    expect(document.querySelector('[data-slot=item-card-status]')!.className).toContain('col-span-full');
  });

  it('its title column is one track no wider than the line, so a long truncating title truncates rather than widen the card', () => {
    render(<ItemCard variant="row" title={<span className="block truncate">a very long title</span>} />);
    expect(document.querySelector('[data-slot=item-card-title]')!.className).toContain('min-w-0');
    expect(document.querySelector<HTMLElement>('[data-slot=item-card-header]')!.style.getPropertyValue('--item-cols')).toBe('minmax(0,1fr)');
  });
});

describe('ItemTable and the table row', () => {
  const COLS = [{ id: 'role', label: 'Role', width: '9rem', bare: true }, { id: 'boxes', label: 'Boxes at once' }];
  const draw = () => render(
    <ItemTable label="Members" lead="Member" columns={COLS}>
      <li><ItemCard variant="table" title="Ana" subtitle="ana@x" icon={<span>AL</span>} cells={{ role: <b>Owner</b> }}
        menu={<DropdownMenuItem>Suspend</DropdownMenuItem>} menuLabel="Ana" /></li>
    </ItemTable>,
  );

  it('declares its columns once: the head names them, the rows lay their cells in the same tracks', () => {
    draw();
    const table = document.querySelector<HTMLElement>('[data-slot=item-table]')!;
    expect(table.className).toContain('@container/table');
    expect(table.style.getPropertyValue('--item-table-cols')).toBe('minmax(0,1fr) 9rem minmax(0,1fr) 4.5rem');
    const head = table.querySelector<HTMLElement>('[data-slot=item-table-head]')!;
    expect(head.getAttribute('aria-hidden')).toBe('true');
    expect(head.className.split(' ')).toEqual(expect.arrayContaining(['hidden', '@3xl/table:grid', 'grid-cols-(--item-table-cols)', 'px-4', 'gap-x-4']));
    expect([...head.children].map((c) => c.textContent)).toEqual(['Member', 'Role', 'Boxes at once', '']);
    const row = table.querySelector<HTMLElement>('[data-slot=item-card]')!;
    expect(row.className.split(' ')).toEqual(expect.arrayContaining(['@3xl/table:grid-cols-(--item-table-cols)', 'px-4', 'gap-x-4']));
    const cells = [...row.querySelectorAll<HTMLElement>('[data-slot=item-cell]')];
    expect(cells.map((c) => [c.dataset.column, c.style.getPropertyValue('--cell-col')])).toEqual([['role', '2'], ['boxes', '3']]);
    for (const c of cells) expect(c.className).toContain('@3xl/table:row-start-1');
    // the lead is one compact cell: the icon beside the title and what it is under the title, not under the icon
    const lead = row.querySelector<HTMLElement>('[data-slot=item-card-header]')!;
    expect(lead.className.split(' ')).toEqual(expect.arrayContaining(['flex', 'items-center', 'col-start-1']));
    expect(lead.querySelector('[data-slot=item-card-subtitle]')!.parentElement).toBe(lead.querySelector('[data-slot=item-card-title]')!.parentElement);
    // the ⋯ in the last column
    expect(row.querySelector('[data-slot=item-card-end]')!.className).toContain('@3xl/table:col-[-2/-1]');
    expect(screen.getByRole('button', { name: 'More for Ana' })).toBeTruthy();
  });

  it('narrow, the cells are a line of facts under the lead, named by their column unless they name themselves; an empty one is a dash', () => {
    draw();
    const line = document.querySelector<HTMLElement>('[data-slot=item-cells]')!;
    expect(line.className.split(' ')).toEqual(expect.arrayContaining(['col-span-full', 'row-start-2', 'flex-wrap', '@3xl/table:contents']));
    const [role, boxes] = [...line.children] as HTMLElement[];
    expect(role.firstElementChild!.className).toContain('sr-only');
    expect(boxes.firstElementChild!.className).not.toMatch(/(^| )sr-only/);
    expect(boxes.firstElementChild!.className).toContain('@3xl/table:sr-only');
    expect(boxes.textContent).toBe('Boxes at once–');
  });
});
