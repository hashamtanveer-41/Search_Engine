// The placeholder's row (29 Nov 2026; 3 Dec 2026): the open list's first row while nothing is chosen, drawn by the
// list from its trigger's <SelectValue placeholder> (the list laid over the trigger hid it), so it opens on the trigger and stays until
// a value is chosen; choosing it chooses nothing.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { Select, SelectContent, SelectItem, SelectPlaceholder, SelectTrigger, SelectValue } from './select';

afterEach(cleanup);
Element.prototype.scrollIntoView ??= () => {};
Element.prototype.hasPointerCapture ??= () => false;

function Apps({ onChange, controlled = true, placeholder = 'Choose an app', extra }: { onChange?: (v: string) => void; controlled?: boolean; placeholder?: React.ReactNode | null; extra?: React.ReactNode }) {
  const [v, setV] = React.useState('');
  return (
    <Select defaultOpen {...(controlled ? { value: v, onValueChange: (n: string) => { setV(n); onChange?.(n); } } : { onValueChange: onChange })}>
      <SelectTrigger width="md" aria-label="App"><SelectValue {...(placeholder === null ? {} : { placeholder })} /></SelectTrigger>
      <SelectContent>
        {extra}
        <SelectItem value="atlas">atlas</SelectItem>
        <SelectItem value="build-farm">Build farm</SelectItem>
      </SelectContent>
    </Select>
  );
}

const row = () => document.querySelector<HTMLElement>('[data-slot=select-placeholder]');
const trigger = () => document.querySelector('[data-slot=select-trigger]')!;

describe('the placeholder in the open list', () => {
  it("is the first row, in the trigger's words, muted, without the caller repeating them", () => {
    render(<Apps />);
    const rows = screen.getAllByRole('option');
    expect(rows[0]).toBe(row());
    expect(rows[0].textContent).toBe('Choose an app');
    for (const c of ['text-muted-foreground', '*:[span]:last:truncate']) expect(rows[0].className.split(' ')).toContain(c);
    expect(rows.slice(1).map((r) => r.textContent)).toEqual(['atlas', 'Build farm']);
  });

  it('a screen reader hears it cannot be chosen, yet Radix lines it up with the trigger (not disabled for it), so the words do not jump', () => {
    render(<Apps />);
    expect(row()!.getAttribute('aria-disabled')).toBe('true');
    expect(row()!.hasAttribute('data-disabled')).toBe(false);
  });

  it('any JSX the trigger shows', () => {
    render(<Apps placeholder={<>Choose an <b>app</b></>} />);
    expect(row()!.querySelector('b')?.textContent).toBe('app');
  });

  it('clicking it chooses nothing: the trigger keeps its placeholder', () => {
    const onChange = vi.fn();
    render(<Apps onChange={onChange} controlled={false} />);
    fireEvent.click(row()!);
    expect(onChange).not.toHaveBeenCalled();
    expect(trigger().hasAttribute('data-placeholder')).toBe(true);
  });

  it('Enter or Space on it chooses nothing', () => {
    const onChange = vi.fn();
    render(<Apps onChange={onChange} />);
    fireEvent.keyDown(row()!, { key: 'Enter' });
    expect(onChange).not.toHaveBeenCalled();
    expect(trigger().hasAttribute('data-placeholder')).toBe(true);
    fireEvent.click(trigger());
    fireEvent.keyDown(row()!, { key: ' ' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('a list whose trigger has no placeholder has no such row', () => {
    render(<Apps placeholder={null} />);
    expect(row()).toBeNull();
    expect(screen.getAllByRole('option').map((r) => r.textContent)).toEqual(['atlas', 'Build farm']);
  });

  it('is gone once a value is chosen, and when the list opens again', () => {
    const onChange = vi.fn();
    render(<Apps onChange={onChange} />);
    fireEvent.click(screen.getByRole('option', { name: 'Build farm' }));
    expect(onChange).toHaveBeenCalledWith('build-farm');
    fireEvent.click(trigger());
    expect(screen.getAllByRole('option').map((r) => r.textContent)).toEqual(['atlas', 'Build farm']);
    expect(row()).toBeNull();
  });

  it('is not drawn in a list opened on a value', () => {
    render(
      <Select defaultValue="build-farm" defaultOpen>
        <SelectTrigger width="md" aria-label="App"><SelectValue placeholder="Choose an app" /></SelectTrigger>
        <SelectContent><SelectItem value="atlas">atlas</SelectItem><SelectItem value="build-farm">Build farm</SelectItem></SelectContent>
      </Select>,
    );
    expect(row()).toBeNull();
  });

  it('a SelectPlaceholder the caller still draws is not a second row', () => {
    render(<Apps extra={<SelectPlaceholder>Choose an app</SelectPlaceholder>} />);
    expect(document.querySelectorAll('[data-slot=select-placeholder]')).toHaveLength(1);
  });

  it('a SelectPlaceholder draws one for a list whose trigger has none', () => {
    render(<Apps placeholder={null} extra={<SelectPlaceholder>Choose an app</SelectPlaceholder>} />);
    expect(screen.getAllByRole('option')[0].textContent).toBe('Choose an app');
  });
});
