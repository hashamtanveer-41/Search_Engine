// A chosen value longer than its field (1 Dec 2026: a long email was cut mid-word): the value is one line that ends in an
// ellipsis, a block (a flex box cannot end in one), with an icon in it kept inline before its words.
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Mail } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select';

afterEach(cleanup);
Element.prototype.scrollIntoView ??= () => {};
Element.prototype.hasPointerCapture ??= () => false;

describe('SelectItem detail', () => {
  it("a row's detail (a count) sits at its end, outside its words: the trigger shows the words alone, and the words stay the row's last span", () => {
    render(
      <Select defaultValue="xm" defaultOpen>
        <SelectTrigger width="md" aria-label="Which app"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All apps</SelectItem>
          <SelectItem value="xm" detail={12}><Mail />extended mark</SelectItem>
        </SelectContent>
      </Select>,
    );
    const row = screen.getByRole('option', { name: /extended mark/ });
    const detail = row.querySelector<HTMLElement>('[data-slot=select-item-detail]')!;
    expect(detail.textContent).toBe('12');
    expect(detail.className.split(' ')).toEqual(expect.arrayContaining(['order-last', 'ms-auto', 'tabular-nums']));
    // the words are still the row's last span (they end in …), drawn before the detail by its order
    expect(row.lastElementChild!.getAttribute('data-slot')).toBe('select-item-text');
    expect(row.querySelector('[data-slot=select-item-text]')!.textContent).toBe('extended mark');
    expect(screen.getByRole('option', { name: 'All apps' }).querySelector('[data-slot=select-item-detail]')).toBeNull();
    expect(screen.getByRole('combobox', { name: 'Which app', hidden: true }).querySelector('[data-slot=select-value]')!.textContent).toBe('extended mark');
  });
});

describe('SelectValue', () => {
  it('a long choice ends in an ellipsis: the value is a block that truncates, not a flex box', () => {
    render(
      <Select defaultValue="gh">
        <SelectTrigger width="lg" aria-label="Commit email"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="gh"><Mail />murillo@users.noreply.github.com</SelectItem></SelectContent>
      </Select>,
    );
    const trigger = screen.getByRole('combobox', { name: 'Commit email' });
    const value = trigger.querySelector('[data-slot=select-value]')!;
    expect(value.textContent).toBe('murillo@users.noreply.github.com');
    const cls = trigger.className.split(' ');
    for (const c of ['*:data-[slot=select-value]:block', '*:data-[slot=select-value]:min-w-0', '*:data-[slot=select-value]:truncate', '[&_[data-slot=select-value]_svg]:inline']) expect(cls).toContain(c);
    expect(cls).not.toContain('*:data-[slot=select-value]:flex');
    expect(cls).not.toContain('*:data-[slot=select-value]:line-clamp-1');
  });
  it("a row's words end in … where the row ends, as the trigger's do: a block that truncates, an icon in it inline", () => {
    render(
      <Select defaultValue="gh" defaultOpen>
        <SelectTrigger width="lg" aria-label="Commit email"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="gh"><Mail />murillo@users.noreply.github.com</SelectItem></SelectContent>
      </Select>,
    );
    const row = screen.getByRole('option', { name: 'murillo@users.noreply.github.com' });
    expect(row.querySelector('[data-slot=select-item-text]')?.textContent).toBe('murillo@users.noreply.github.com');
    const cls = row.className.split(' ');
    for (const c of ['*:[span]:last:block', '*:[span]:last:min-w-0', '*:[span]:last:truncate', '[&>span:last-child_svg]:inline']) expect(cls).toContain(c);
    expect(cls).not.toContain('*:[span]:last:flex');
  });

  it('the field never grows past what holds it for a long choice (3 Dec 2026: it ran past the card and the screen on a phone)', () => {
    render(
      <Select defaultValue="gh">
        <SelectTrigger width="full" aria-label="Commit email"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="gh">murillo@users.noreply.github.com</SelectItem></SelectContent>
      </Select>,
    );
    const cls = screen.getByRole('combobox', { name: 'Commit email' }).className.split(' ');
    expect(cls).toContain('min-w-0');
    expect(cls).toContain('max-w-full');
  });
  it('an open list keeps the height it opened at as it is scrolled (3 Dec 2026: its edge climbed up the screen first)', async () => {
    render(
      <Select defaultValue="a" defaultOpen>
        <SelectTrigger width="md" aria-label="Widget"><SelectValue /></SelectTrigger>
        <SelectContent>{Array.from({ length: 30 }, (_, i) => <SelectItem key={i} value={i ? `r${i}` : 'a'}>{`Row ${i}`}</SelectItem>)}</SelectContent>
      </Select>,
    );
    // Radix grows a list laid over its trigger as it is scrolled from the frame after it is placed
    await act(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const viewport = document.querySelector<HTMLElement>('[data-slot=select-viewport]')!;
    const wrapper = document.querySelector<HTMLElement>('[data-slot=select-content]')!.parentElement!;
    wrapper.style.height = '200px';
    wrapper.style.minHeight = '0px';
    viewport.scrollTop = 60;
    fireEvent.scroll(viewport);
    expect(wrapper.style.height).toBe('200px');
  });
});
