// The input widgets rebuilt from the app's kit: what each is for, held by a test.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import * as React from 'react';
import { PasswordField, SecretField } from './password-field';
import { fitNumber, NumberField } from './number-field';
import { ConfirmButton } from './confirm-button';
import { KeyValueEditor, type KeyValueRow } from './key-value-editor';
import { checkFiles, FileInput } from './file-input';
import { Listbox } from './listbox';
import { MultiSelect, TagInput } from './multi-select';
import { QuickAddField } from './quick-add-field';
import { addMonths, dayNumber, isoDay, MonthGrid } from './month-grid';
import { formatClock, readTime } from './time-picker';

afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('PasswordField', () => {
  it('hides what is typed, and the eye shows it and hides it again', () => {
    render(<PasswordField aria-label="Password" defaultValue="hunter2" />);
    const input = screen.getByLabelText('Password') as HTMLInputElement;
    expect(input.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input.type).toBe('text');
    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(input.type).toBe('password');
  });
});

describe('SecretField', () => {
  function Host() {
    const [v, setV] = React.useState('');
    const [removed, setRemoved] = React.useState(false);
    return <SecretField aria-label="API key" stored savedAt="3 days ago" value={v} onValueChange={setV} removed={removed} onRemovedChange={setRemoved} />;
  }
  it('says it is saved in words, with no dots and no field to read', () => {
    const { container } = render(<Host />);
    expect(container.textContent).toContain('Saved · 3 days ago');
    expect(container.textContent).not.toContain('•');
    expect(screen.queryByLabelText('API key')).toBeNull();
  });
  it('is replaced by typing into an empty field, and Cancel goes back', () => {
    render(<Host />);
    fireEvent.click(screen.getByRole('button', { name: 'Replace' }));
    const input = screen.getByLabelText('API key') as HTMLInputElement;
    expect(input.type).toBe('password');
    expect(input.value).toBe('');
    expect(document.activeElement).toBe(input);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByText(/Saved/)).toBeTruthy();
  });
  it('is removed on save, with Undo until then', () => {
    render(<Host />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(screen.getByText('Removed when you save')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByText(/Saved/)).toBeTruthy();
  });
});

describe('NumberField', () => {
  it('keeps a number within its bounds, on its step', () => {
    expect(fitNumber(7, { min: 0, max: 5 })).toBe(5);
    expect(fitNumber(0.33, { min: 0, max: 1, step: 0.05 })).toBe(0.35);
    expect(fitNumber(0.1 + 0.2, { step: 0.1 })).toBe(0.3);
  });
  it('steps with the buttons and the keys, and reads what is typed when it is left', () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<NumberField aria-label="Days" value={30} onValueChange={onValueChange} min={1} max={365} />);
    const input = screen.getByRole('spinbutton', { name: 'Days' });
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    expect(onValueChange).toHaveBeenLastCalledWith(31);
    fireEvent.keyDown(input, { key: 'ArrowDown', shiftKey: true });
    expect(onValueChange).toHaveBeenLastCalledWith(20);
    fireEvent.keyDown(input, { key: 'End' });
    expect(onValueChange).toHaveBeenLastCalledWith(365);
    fireEvent.change(input, { target: { value: '9000' } });
    fireEvent.blur(input);
    expect(onValueChange).toHaveBeenLastCalledWith(365);
    onValueChange.mockClear();
    rerender(<NumberField aria-label="Days" value={30} onValueChange={onValueChange} min={1} max={365} />);
    fireEvent.change(input, { target: { value: 'lots' } });
    fireEvent.blur(input);
    expect(onValueChange).not.toHaveBeenCalled();
    expect((input as HTMLInputElement).value).toBe('30');
  });
  it('is as wide as its longest number, its unit and its buttons, not the row', () => {
    render(<NumberField aria-label="Days" value={30} onValueChange={() => undefined} min={1} max={365} suffix="days" />);
    const root = document.querySelector('[data-slot=number-field]') as HTMLElement;
    expect(root.className).toContain('w-(--number-width)');
    expect(root.style.getPropertyValue('--number-width')).toMatch(/^calc\(3ch \+ /);
  });
  it('lets empty be a value only when allowed', () => {
    const onValueChange = vi.fn();
    render(<NumberField aria-label="Rate" value={0.5} onValueChange={onValueChange} allowEmpty />);
    const input = screen.getByRole('spinbutton', { name: 'Rate' });
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.blur(input);
    expect(onValueChange).toHaveBeenLastCalledWith(null);
  });
});

describe('ConfirmButton', () => {
  it('arms on the first press, acts on the second, and disarms by itself', () => {
    vi.useFakeTimers();
    const onConfirm = vi.fn();
    render(<ConfirmButton confirmLabel="Confirm reject" onConfirm={onConfirm} timeoutMs={1000}>Reject</ConfirmButton>);
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Confirm reject' }).getAttribute('data-variant')).toBe('destructive');
    act(() => { vi.advanceTimersByTime(1100); });
    expect(screen.getByRole('button', { name: 'Reject' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm reject' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

describe('KeyValueEditor', () => {
  it('edits, adds, removes, and marks a name said twice', () => {
    function Host() {
      const [rows, setRows] = React.useState<KeyValueRow[]>([{ key: 'PORT', value: '80' }]);
      return <KeyValueEditor rows={rows} onRowsChange={setRows} />;
    }
    render(<Host />);
    fireEvent.click(screen.getByRole('button', { name: 'Add variable' }));
    const name2 = screen.getByLabelText('Variable name 2');
    expect(document.activeElement).toBe(name2);
    fireEvent.change(name2, { target: { value: 'PORT' } });
    expect(screen.getAllByText('Named twice').length).toBe(2);
    fireEvent.click(screen.getAllByRole('button', { name: 'Remove PORT' })[1]);
    expect(screen.queryByText('Named twice')).toBeNull();
  });
  it('hides secret values', () => {
    render(<KeyValueEditor secret rows={[{ key: 'TOKEN', value: 'x' }]} onRowsChange={() => undefined} />);
    expect((screen.getByLabelText('Secret value 1') as HTMLInputElement).type).toBe('password');
  });
});

describe('FileInput', () => {
  const file = (name: string, type: string, size = 10) => new File([new Uint8Array(size)], name, { type });
  it('takes what passes the limits and says why the rest did not', () => {
    const { ok, rejected } = checkFiles([file('a.png', 'image/png'), file('b.txt', 'text/plain'), file('c.pdf', 'application/pdf', 900), file('d.jpg', 'image/jpeg')], { accept: ['image/*', '.pdf'], maxSize: 500, multiple: true, maxFiles: 1 });
    expect(ok.map((f) => f.name)).toEqual(['a.png']);
    expect(rejected.map((r) => [r.file.name, r.reason])).toEqual([['b.txt', 'type'], ['c.pdf', 'size'], ['d.jpg', 'count']]);
  });
  it('opens the picker and hands on the files', () => {
    const onFiles = vi.fn();
    const { container } = render(<FileInput onFiles={onFiles}>Upload</FileInput>);
    const input = container.querySelector('input[type=file]') as HTMLInputElement;
    const click = vi.spyOn(input, 'click');
    fireEvent.click(screen.getByRole('button', { name: 'Upload' }));
    expect(click).toHaveBeenCalled();
    fireEvent.change(input, { target: { files: [file('a.png', 'image/png')] } });
    expect(onFiles.mock.calls[0][0][0].name).toBe('a.png');
  });
});

describe('Listbox', () => {
  const options = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta', disabled: true }, { value: 'c', label: 'Gamma', group: 'Later' }];
  it('moves past what can’t be chosen, jumps by typing, and picks with Enter', () => {
    const onSelect = vi.fn();
    render(<Listbox label="Pick" options={options} onSelect={onSelect} />);
    const list = screen.getByRole('listbox', { name: 'Pick' });
    fireEvent.keyDown(list, { key: 'ArrowDown' });
    expect(document.activeElement!.textContent).toContain('Gamma');
    fireEvent.keyDown(list, { key: 'a' });
    expect(document.activeElement!.textContent).toContain('Alpha');
    fireEvent.keyDown(list, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith('a');
    expect(within(list).getByText('Later')).toBeTruthy();
  });
  it('ticks every chosen value when several can be', () => {
    render(<Listbox label="Pick" options={options} value={['a', 'c']} multiple onSelect={() => undefined} />);
    expect(screen.getAllByRole('option').filter((o) => o.getAttribute('aria-selected') === 'true').length).toBe(2);
  });
});

describe('MultiSelect and TagInput', () => {
  it('a chosen one is a chip with its ×, and Backspace in the empty field takes the last off', () => {
    const onValuesChange = vi.fn();
    render(<MultiSelect aria-label="People" values={['p', 'o']} onValuesChange={onValuesChange} options={[{ value: 'p', label: 'Priya' }, { value: 'o', label: 'Omar' }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove Priya' }));
    expect(onValuesChange).toHaveBeenLastCalledWith(['o']);
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'People' }), { key: 'Backspace' });
    expect(onValuesChange).toHaveBeenLastCalledWith(['p']);
  });
  it('a tag is added on a comma, once, folded and checked', () => {
    function Host() {
      const [tags, setTags] = React.useState<string[]>(['ui']);
      return <TagInput aria-label="Tags" tags={tags} onTagsChange={setTags} lower validate={(t) => (t.length > 8 ? 'Too long' : null)} />;
    }
    render(<Host />);
    const input = screen.getByRole('combobox', { name: 'Tags' });
    fireEvent.change(input, { target: { value: 'Docs' } });
    fireEvent.keyDown(input, { key: ',' });
    expect(screen.getByRole('button', { name: 'Remove docs' })).toBeTruthy();
    fireEvent.change(input, { target: { value: 'UI' } });
    fireEvent.keyDown(input, { key: ',' });
    expect(screen.getAllByRole('button', { name: /^Remove/ }).length).toBe(2);
    fireEvent.change(input, { target: { value: 'muchtoolong' } });
    fireEvent.keyDown(input, { key: ',' });
    expect(screen.getByRole('alert').textContent).toBe('Too long');
  });
});

describe('QuickAddField', () => {
  it('shows what it read, adds on Enter, opens the form on Ctrl+Enter, empties on Escape', () => {
    const onSubmit = vi.fn(), onMore = vi.fn(), onValueChange = vi.fn();
    render(<QuickAddField aria-label="Add" value="Ship it @priya @sam" onValueChange={onValueChange} onSubmit={onSubmit} onMore={onMore}
      parse={() => ({ tokens: [{ key: '@priya', label: 'Priya' }], unknown: [{ key: '@sam', label: 'No one called @sam' }] })} />);
    expect(screen.getByText('Priya').closest('[data-slot=chip]')!.getAttribute('data-tone')).toBe('info');
    expect(screen.getByText('No one called @sam').closest('[data-slot=chip]')!.getAttribute('data-tone')).toBe('warn');
    const input = screen.getByLabelText('Add');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSubmit).toHaveBeenCalledWith('Ship it @priya @sam');
    fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true });
    expect(onMore).toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(onValueChange).toHaveBeenCalledWith('');
  });
});

describe('MonthGrid', () => {
  it('works in calendar dates', () => {
    expect(isoDay(dayNumber('2026-11-29')!)).toBe('2026-11-29');
    expect(dayNumber('2026-02-30')).toBeNull();
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-03-15', -12)).toBe('2025-03-15');
  });
  it('starts its weeks on Monday, moves with the keys, and picks within its bounds', () => {
    const onSelect = vi.fn();
    render(<MonthGrid value="2026-11-10" onSelect={onSelect} min="2026-11-05" locale="en-GB" />);
    const grid = screen.getByRole('grid', { name: 'November 2026' });
    expect(within(grid).getAllByRole('columnheader')[0].textContent).toBe('Mo');
    const tenth = screen.getByRole('button', { name: 'Tuesday, 10 November 2026' });
    expect(tenth.tabIndex).toBe(0);
    fireEvent.keyDown(grid, { key: 'ArrowDown' });
    fireEvent.keyDown(grid, { key: 'Enter' });
    expect(onSelect).toHaveBeenLastCalledWith('2026-11-17');
    expect((screen.getByRole('button', { name: 'Wednesday, 4 November 2026' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.keyDown(grid, { key: 'PageDown' });
    expect(screen.getByRole('grid', { name: 'December 2026' })).toBeTruthy();
  });
});

describe('TimePicker', () => {
  it('reads a time however it is typed', () => {
    expect(readTime('930')).toBe('09:30');
    expect(readTime('9:30 pm')).toBe('21:30');
    expect(readTime('21.30')).toBe('21:30');
    expect(readTime('12am')).toBe('00:00');
    expect(readTime('25:00')).toBeNull();
    expect(readTime('soon')).toBeNull();
  });
  it('writes it in the locale’s way', () => {
    expect(formatClock('21:30', { hour12: false, locale: 'en-GB' })).toBe('21:30');
    expect(formatClock('21:30', { hour12: true, locale: 'en-US' })).toBe('9:30 PM');
  });
});

describe('DatePicker and TimePicker', () => {
  it('a date picked from the month that opens is the value, and the button says it in words', async () => {
    const { DatePicker } = await import('./date-picker');
    const onValueChange = vi.fn();
    const { rerender } = render(<DatePicker aria-label="Due" value="" onValueChange={onValueChange} locale="en-GB" />);
    expect(screen.getByRole('button', { name: 'Due' }).textContent).toContain('Choose a date');
    fireEvent.click(screen.getByRole('button', { name: 'Due' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Today' }));
    expect(onValueChange.mock.calls[0][0]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    rerender(<DatePicker aria-label="Due" value="2026-12-01" onValueChange={onValueChange} locale="en-GB" />);
    expect(screen.getByRole('button', { name: 'Due' }).textContent).toContain('1 Dec 2026');
  });
  it('a time typed is read when the field is left', async () => {
    const { TimePicker } = await import('./time-picker');
    const onValueChange = vi.fn();
    render(<TimePicker aria-label="At" value="" onValueChange={onValueChange} hour12={false} locale="en-GB" />);
    const input = screen.getByRole('combobox', { name: 'At' });
    fireEvent.change(input, { target: { value: '930pm' } });
    fireEvent.blur(input);
    expect(onValueChange).toHaveBeenLastCalledWith('21:30');
  });
});
