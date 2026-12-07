import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { SearchMenu } from './search-menu';

afterEach(cleanup);

const ITEMS = ['Ship the archive', 'Draw the run board', 'Archive old runs'].map((t) => ({ id: t, label: t }));

function Harness({ onPick }: { onPick(id: string): void }) {
  const [q, setQ] = React.useState('');
  return <SearchMenu label="Find a task" items={ITEMS} value={q} onValueChange={setQ} onPick={(i) => onPick(i.id)} />;
}

describe('SearchMenu', () => {
  it('opens its matches under the field as you type, the matched words marked', () => {
    render(<Harness onPick={() => undefined} />);
    const box = screen.getByRole('combobox', { name: 'Find a task' });
    expect(box.getAttribute('aria-expanded')).toBe('false');
    fireEvent.change(box, { target: { value: 'arch' } });
    expect(box.getAttribute('aria-expanded')).toBe('true');
    const options = screen.getAllByRole('option');
    expect(options.map((o) => o.textContent)).toEqual(['Ship the archive', 'Archive old runs']);
    expect(options[1].querySelector('mark')!.textContent).toBe('Arch');
  });
  it('moves with the arrows, picks with Enter, and Escape closes before it clears', () => {
    const onPick = vi.fn();
    render(<Harness onPick={onPick} />);
    const box = screen.getByRole('combobox');
    fireEvent.change(box, { target: { value: 'arch' } });
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    expect(box.getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[1].id);
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(onPick).toHaveBeenCalledWith('Archive old runs');
    fireEvent.change(box, { target: { value: 'run' } });
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(box.getAttribute('aria-expanded')).toBe('false');
    expect((box as HTMLInputElement).value).toBe('run');
    fireEvent.keyDown(box, { key: 'Escape' });
    expect((box as HTMLInputElement).value).toBe('');
  });
  it('says so when nothing matches', () => {
    render(<Harness onPick={() => undefined} />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'zzz' } });
    expect(screen.getByText('Nothing matches.')).toBeTruthy();
  });
});

const PLACES = [
  { id: 'home', label: 'Home', group: 'Places' }, { id: 'docs', label: 'Docs', group: 'Places' },
  { id: 'planner', label: 'Planner', group: 'Workspaces', meta: 'Workspace' }, { id: 'docs-ws', label: 'Built Ahead Docs', group: 'Workspaces' },
];
const RECENT = [{ id: 'planner', label: 'Planner', group: 'Recent' }, { id: 'usage', label: 'Usage', group: 'Recent' }];

function Jump({ onPick, inline = false }: { onPick(id: string): void; inline?: boolean }) {
  const [q, setQ] = React.useState('');
  return <SearchMenu label="Jump to" items={PLACES} suggestions={RECENT} value={q} onValueChange={setQ} onPick={(i) => onPick(i.id)} inline={inline}
    footer={<span>Footer words</span>} joined={false} align="end" />;
}

describe('SearchMenu, as a jump-to', () => {
  it('focused while empty, it shows its suggestions under their heading; typing swaps them for the matches, by group', () => {
    render(<Jump onPick={() => undefined} />);
    const box = screen.getByRole('combobox', { name: 'Jump to' });
    fireEvent.focus(box);
    expect(box.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Planner', 'Usage']);
    expect(Array.from(document.querySelectorAll('[data-slot=search-menu-group]'), (h) => h.textContent)).toEqual(['Recent']);
    fireEvent.change(box, { target: { value: 'doc' } });
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Docs', 'Built Ahead Docs']);
    expect(Array.from(document.querySelectorAll('[data-slot=search-menu-group]'), (h) => h.textContent)).toEqual(['Places', 'Workspaces']);
    fireEvent.change(box, { target: { value: 'plan' } });
    expect(screen.getByRole('option').textContent).toBe('PlannerWorkspace');
  });
  it('the arrows pass over the headings; Enter picks the active one; the footer is under the list', () => {
    const onPick = vi.fn();
    render(<Jump onPick={onPick} />);
    const box = screen.getByRole('combobox');
    fireEvent.change(box, { target: { value: 'o' } });
    expect(screen.getAllByRole('option').length).toBe(3);
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    expect(box.getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[2].id);
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(onPick).toHaveBeenCalledWith('docs-ws');
    fireEvent.focus(box);
    expect(document.querySelector('[data-slot=search-menu-footer]')!.textContent).toBe('Footer words');
  });
  it('inline: the list is in the page under the field, always, and Escape is left to what is around it', () => {
    const onPick = vi.fn();
    const { container } = render(<Jump onPick={onPick} inline />);
    const box = screen.getByRole('combobox');
    expect(box.getAttribute('aria-expanded')).toBe('true');
    expect(container.querySelector('[data-slot=search-menu] [role=listbox]')).not.toBeNull();
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(onPick).toHaveBeenCalledWith('planner');
  });
});

