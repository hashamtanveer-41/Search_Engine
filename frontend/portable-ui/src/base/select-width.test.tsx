// A select's width is given by whoever makes it and nothing changes it (3 Dec 2026: "dropdown size is fixed when
// created", "size should be given explicitly"): it jumped between a long value and a short one, the list opening somewhere else each
// time, and a narrow one cut its list's rows.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, type SelectWidth } from './select';

afterEach(cleanup);
Element.prototype.scrollIntoView ??= () => {};
Element.prototype.hasPointerCapture ??= () => false;

const WORKSPACES = ['Instant Previews Improvement', 'Leads Export', 'Swarms Replace Subagents'];

function Filter({ width = 'md', value, open }: { width?: SelectWidth; value: string; open?: boolean }) {
  return (
    <Select value={value} open={open}>
      <SelectTrigger width={width} size="sm" aria-label="Workspace"><SelectValue /></SelectTrigger>
      <SelectContent>{WORKSPACES.map((w) => <SelectItem key={w} value={w}>{w}</SelectItem>)}</SelectContent>
    </Select>
  );
}

// (an open list hides the rest of the page from the accessibility tree, its trigger with it)
const trigger = () => screen.getByRole('combobox', { name: 'Workspace', hidden: true });
const widthOf = (el: Element) => el.className.split(' ').filter((c) => /^(w|min-w|max-w)-/.test(c));

describe('a select of a given width', () => {
  it('keeps the same width whatever value is chosen, and when it opens', () => {
    const { rerender } = render(<Filter value="Instant Previews Improvement" />);
    const long = widthOf(trigger());
    expect(long).toContain('w-48');
    rerender(<Filter value="Leads Export" />);
    expect(widthOf(trigger())).toEqual(long);
    rerender(<Filter value="Leads Export" open />);
    expect(widthOf(trigger())).toEqual(long);
    expect(trigger().getAttribute('data-width')).toBe('md');
  });

  it('never takes its value\'s width: no w-fit or w-auto, a long value ends in … inside it', () => {
    render(<Filter value="Instant Previews Improvement" width="xs" />);
    const cls = trigger().className.split(' ');
    expect(cls).not.toContain('w-fit');
    expect(cls).not.toContain('w-auto');
    for (const c of ['min-w-0', 'max-w-full', '*:data-[slot=select-value]:truncate']) expect(cls).toContain(c);
  });

  it.each([['xs', 'w-32'], ['sm', 'w-40'], ['md', 'w-48'], ['lg', 'w-60'], ['xl', 'w-72'], ['full', 'w-full']] as const)('%s is %s', (name, cls) => {
    render(<Filter value="Leads Export" width={name} />);
    expect(widthOf(trigger())).toContain(cls);
  });

  it('must be given: a SelectTrigger without a width does not type-check', () => {
    // @ts-expect-error: width is required (checked by tsc; at run time it is only the missing class)
    const el = <SelectTrigger aria-label="No width"><SelectValue /></SelectTrigger>;
    expect(el.props.width).toBeUndefined();
  });

  it('its open list is at least as wide as the trigger, as wide as its widest row, capped only by the window less 10px a side', async () => {
    const rect = (left: number, width: number) => ({ left, right: left + width, top: 0, bottom: 20, width, height: 20, x: left, y: 0, toJSON: () => ({}) }) as DOMRect;
    // a narrow trigger (128px) far right in a 390px window, its words 13px in; a row's words 13px into the list
    const spy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const slot = this.dataset.slot;
      return slot === 'select-trigger' ? rect(250, 128) : slot === 'select-value' ? rect(263, 90) : slot === 'select-item-text' ? rect(13, 200) : rect(0, 0);
    });
    Object.defineProperty(window, 'innerWidth', { value: 390, configurable: true });
    render(<Filter value="Leads Export" width="xs" open />);
    await act(() => new Promise((r) => requestAnimationFrame(r)));
    const content = document.querySelector<HTMLElement>('[data-slot=select-content]')!;
    // Radix: at least the trigger's width
    expect(parseFloat(content.parentElement!.style.minWidth)).toBeGreaterThanOrEqual(128);
    // no cap from the room beside the trigger, which cut its rows; only the window's
    expect(content.style.maxWidth).toBe('');
    expect(content.className.split(' ')).toContain('max-w-[calc(100vw-20px)]');
    expect(content.className.split(' ').some((c) => /^w-/.test(c))).toBe(false);
    spy.mockRestore();
  });

  it('a list hung from its trigger (persistent) is capped by the room Radix gives it, not cut to the trigger', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(
      <Select defaultValue="Leads Export" defaultOpen>
        <SelectTrigger width="xs" aria-label="Workspace"><SelectValue /></SelectTrigger>
        <SelectContent persistent>{WORKSPACES.map((w) => <SelectItem key={w} value={w}>{w}</SelectItem>)}</SelectContent>
      </Select>,
    );
    const cls = document.querySelector('[data-slot=select-content]')!.className.split(' ');
    expect(cls).toContain('max-w-(--radix-select-content-available-width)');
    expect(cls.some((c) => /^w-/.test(c))).toBe(false);
  });

  it('choosing a long value from a narrow one keeps the trigger\'s width', () => {
    function Pick() {
      const [v, setV] = React.useState('Leads Export');
      return (
        <Select value={v} onValueChange={setV} defaultOpen>
          <SelectTrigger width="sm" aria-label="Workspace"><SelectValue /></SelectTrigger>
          <SelectContent>{WORKSPACES.map((w) => <SelectItem key={w} value={w}>{w}</SelectItem>)}</SelectContent>
        </Select>
      );
    }
    render(<Pick />);
    const before = widthOf(trigger());
    fireEvent.click(screen.getByRole('option', { name: 'Instant Previews Improvement' }));
    expect(trigger().textContent).toContain('Instant Previews Improvement');
    expect(widthOf(trigger())).toEqual(before);
  });
});
