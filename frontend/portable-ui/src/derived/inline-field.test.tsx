import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { InlineField } from './inline-field';

const field = (name: string) => screen.getByRole('textbox', { name }) as HTMLInputElement;

describe('InlineField', () => {
  afterEach(cleanup);
  it('reads as text until clicked twice; the first click says to click again', () => {
    const onChange = vi.fn();
    render(<InlineField value="Space 2" onChange={onChange} label="Space name" />);
    const name = field('Space 2, click twice to rename');
    expect(name.readOnly).toBe(true);
    fireEvent.click(name);
    expect(name.readOnly).toBe(true);
    expect(screen.getAllByText('Click again to rename').length).toBeGreaterThan(0);
    fireEvent.click(name);
    expect(field('Space name')).toBe(name);
    expect([name.readOnly, name === document.activeElement]).toEqual([false, true]);
    fireEvent.change(name, { target: { value: '  Exam prep ' } });
    fireEvent.keyDown(name, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('Exam prep');
    expect(name.readOnly).toBe(true);
  });

  it('keeps the old name on Escape, and for an empty or unchanged one', () => {
    const onChange = vi.fn();
    render(<InlineField value="Space 2" onChange={onChange} label="Space name" editing onEditingChange={() => undefined} />);
    const name = field('Space name');
    fireEvent.change(name, { target: { value: 'Other' } });
    fireEvent.keyDown(name, { key: 'Escape' });
    expect(name.value).toBe('Space 2');
    fireEvent.change(name, { target: { value: '   ' } });
    fireEvent.blur(name);
    fireEvent.change(name, { target: { value: 'Space 2' } });
    fireEvent.keyDown(name, { key: 'Enter' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('hugs its text, sized by an invisible copy that follows what is typed; or runs its container (fill)', () => {
    const { container, rerender } = render(<InlineField value="Space 2" onChange={() => undefined} editing />);
    const sizer = () => container.querySelector('[data-slot=inline-field] > span[aria-hidden]:not([data-inline-anchor])');
    fireEvent.change(field('Name'), { target: { value: 'A much longer name' } });
    expect(sizer()?.textContent).toBe('A much longer name ');
    rerender(<InlineField value="Space 2" onChange={() => undefined} fill />);
    expect(sizer()).toBeNull();
  });

  it('left empty, keeps the old name and says so (onEmpty); Escape does not', () => {
    const onEmpty = vi.fn();
    render(<InlineField value="Space 2" onChange={() => undefined} onEmpty={onEmpty} label="Space name" editing onEditingChange={() => undefined} />);
    const name = field('Space name');
    fireEvent.change(name, { target: { value: '' } });
    fireEvent.keyDown(name, { key: 'Escape' });
    expect(onEmpty).not.toHaveBeenCalled();
    fireEvent.change(name, { target: { value: ' ' } });
    fireEvent.keyDown(name, { key: 'Enter' });
    expect(onEmpty).toHaveBeenCalledTimes(1);
    expect(name.value).toBe('Space 2');
  });

  it('is plain text without onChange: clicks do nothing, no Tab stop', () => {
    render(<InlineField value="Reading" />);
    const name = field('Reading');
    fireEvent.click(name);
    fireEvent.click(name);
    fireEvent.keyDown(name, { key: 'Enter' });
    expect(name.readOnly).toBe(true);
    expect(name.tabIndex).toBe(-1);
    expect(name.className).toContain('pointer-events-none');
    expect(screen.queryByText('Click again to rename')).toBeNull();
  });
  it('renamable or not, the same box: a place that turns renaming off and on keeps its size', () => {
    for (const variant of ['framed', 'bare'] as const) {
      const look = () => {
        const root = document.querySelector<HTMLElement>('[data-slot=inline-field]')!;
        const input = root.querySelector('input')!;
        const sizer = root.querySelector<HTMLElement>('span[aria-hidden]:not([data-inline-anchor])')!;
        const box = (c: string) => c.split(' ').filter((k) => /^(-?m[xy]?-|h-\d|w-|min-w|max-w|px-|py-|p-|border$|text-|font-|inline-grid|flex)/.test(k)).sort().join(' ');
        return { root: box(root.className), input: box(input.className), sizer: box(sizer.className), copy: sizer.textContent };
      };
      const { rerender, unmount } = render(<InlineField variant={variant} value="Docs runtime" onChange={() => undefined} className="font-semibold" />);
      const on = look();
      expect(on.copy).toBe('Docs runtime ');
      rerender(<InlineField variant={variant} value="Docs runtime" className="font-semibold" />);
      expect(look()).toEqual(on);
      unmount();
    }
  });
  it('is the kit\'s Input all the while: its frame clear at rest, faint on hover, held after a click, whole with its ring while renamed; the box never changes', () => {
    render(<InlineField value="Space 2" onChange={() => undefined} label="Space name" />);
    const name = field('Space 2, click twice to rename');
    const box = () => name.className.split(' ').filter((c) => /^(h-\d+|px-[\d.]+|border|rounded-md)$/.test(c)).sort();
    const rest = box();
    expect(rest).toEqual(['border', 'h-7', 'px-1.5', 'rounded-md']);
    expect(name.className).toContain('border-transparent');
    expect(name.className).toContain('hover:border-input');
    expect(name.className).not.toMatch(/underline/);
    fireEvent.click(name);
    expect(name.hasAttribute('data-armed')).toBe(true);
    expect(name.className).toContain('data-armed:border-input');
    fireEvent.click(name);
    expect(name.className).toContain('border-input');
    expect(name.className).not.toContain('border-transparent');
    expect(name.className).toContain('focus:ring-[3px]');
    expect(box()).toEqual(rest);
  });
  it('bare, for small places, never shows a frame, border, outline or wash, at rest, on hover or while renamed', () => {
    render(<InlineField variant="bare" value="Docs runtime" onChange={() => undefined} label="Group name" />);
    const name = field('Docs runtime, click twice to rename');
    const framed = (c: string) => /(^|\s)(hover:|focus:|focus-visible:|data-armed:)?(border-input|ring-\[3px\]|bg-input|border-ring)/.test(c);
    expect(framed(name.className)).toBe(false);
    fireEvent.click(name);
    fireEvent.click(name);
    expect(name.readOnly).toBe(false);
    expect(framed(name.className)).toBe(false);
    expect(name.className).toContain('border-transparent');
  });
});
