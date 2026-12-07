// PaneRow (3 Dec 2026): panes at even widths, any folded to a strip in its own place; collapsing and opening move
// ("add proper expanding and closing animations to panes").
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { MOTION } from '../lib/motion';
import { PANE_HOLD, PaneRow, PaneStrip, type RowPane } from './pane-row';

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

const row = () => document.querySelector<HTMLElement>('[data-pane-row]')!;

describe('PaneRow', () => {
  it('draws each in its place: a pane an even share of what the strips leave, a strip its own width; no dividers', () => {
    render(<PaneRow panes={[
      { id: 'a', title: 'A', children: <p>Pane A</p> },
      { id: 'b', title: 'B', children: null, strip: <PaneStrip title="B" /> },
      { id: 'c', title: 'C', children: <p>Pane C</p> },
    ]} />);
    expect(row().style.gridTemplateColumns).toBe('minmax(0,1fr) auto minmax(0,1fr)');
    expect(Array.from(row().children, (el) => (el as HTMLElement).dataset.kind)).toEqual(['pane', 'strip', 'pane']);
    expect(screen.getAllByRole('region').map((r) => r.getAttribute('data-pane'))).toEqual(['a', 'c']);
    expect(row().querySelector('[role=separator]')).toBeNull();
  });

  it('a strip is the kit’s Button the full height: its icon, its name down it, its foot', () => {
    render(<PaneStrip title="Planner" icon={<svg data-testid="icon" />} foot={<span data-testid="foot" />} />);
    const b = screen.getByRole('button', { name: 'Planner' });
    expect(b.dataset.slot).toBe('button');
    expect(b.className.split(' ')).toEqual(expect.arrayContaining(['h-full', 'w-10']));
    expect(b.querySelector('[data-slot=pane-strip-title]')!.className).toContain('[writing-mode:vertical-rl]');
    expect(screen.getByTestId('icon')).toBeTruthy();
    expect(screen.getByTestId('foot')).toBeTruthy();
  });
});

describe('PaneRow moving', () => {
  /** Three panes, `b` a strip or not, in a row 1000px wide; the clock past its first layout before anything changes. Each pane a thread
   * (held: what a chat marks PANE_HOLD) over a foot (not held). */
  const three = (folded: boolean): RowPane[] => ['a', 'b', 'c'].map((id) => ({
    id, title: id.toUpperCase(), ...(id === 'b' && folded ? { strip: <PaneStrip title="B" /> } : {}),
    children: <><div {...{ [PANE_HOLD]: '' }} data-part="thread">Thread {id}</div><footer data-part="foot">Message {id}</footer></>,
  }));
  /** A thread is its pane's width less 32px of margin, when its pane has a width of its own (the one it is measured at). */
  const laid = (el: Element) => {
    const pane = el.closest<HTMLElement>('[data-slot=split-pane]');
    return el.hasAttribute(PANE_HOLD) && pane?.style.width ? parseFloat(pane.style.width) - 32 : null;
  };
  function draw(folded: boolean, reduce = false) {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: reduce && q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
    const own = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const w = this.hasAttribute('data-pane-row') ? 1000 : laid(this);
      return w != null ? ({ left: 0, top: 0, width: w, height: 600, right: w, bottom: 600, x: 0, y: 0, toJSON() {} } as DOMRect) : own.call(this);
    });
    const r = render(<PaneRow panes={three(folded)} />);
    vi.setSystemTime(1000);
    return (f: boolean) => r.rerender(<PaneRow panes={three(f)} />);
  }
  const col = (id: string) => Array.from(row().children).find((el) => (el as HTMLElement).dataset.pane === id) as HTMLElement;
  const px = () => row().style.gridTemplateColumns.split(' ').map((t) => Math.round(parseFloat(t) * 10) / 10);
  const width = (el: Element | null) => Math.round(parseFloat((el as HTMLElement).style.width) * 10) / 10;
  /** In a column: its pane (the one there, or the one going), the pane's header, its thread and its foot. */
  const parts = (id: string, part = 'pane-row-pane') => {
    const pane = col(id).querySelector<HTMLElement>(`[data-part=${part}]`)!;
    return { pane, head: pane.querySelector<HTMLElement>('[data-slot=split-pane-head]')!, thread: pane.querySelector<HTMLElement>('[data-part=thread]')!, foot: pane.querySelector<HTMLElement>('[data-part=foot]')! };
  };
  /** Follows its column's width every frame: no width of its own, nothing laying it out wider. */
  const live = (el: HTMLElement) => { expect(el.style.width).toBe(''); expect(el.className).not.toMatch(/\bw-\[|\bmin-w-\[/); };

  it('collapsing: the columns ease to their new widths together; only the threads are held (and clipped), the headers and feet follow', () => {
    const to = draw(false);
    expect(px()).toEqual([333.3, 333.3, 333.3]);
    expect(row().style.transition).toBe('');
    to(true);
    // the same three tracks in pixels, so the browser eases them, slower out (MOTION.open)
    expect(px()).toEqual([479.5, 41, 479.5]);
    expect(row().style.transition).toBe(`grid-template-columns ${MOTION.open.ms.out}ms var(--ease-settle)`);
    expect(row().hasAttribute('data-moving')).toBe(true);
    expect(col('b').dataset.moving).toBe('folding');
    // the pane going fills its column as it narrows (out of reach), under its strip; its thread keeps the width it had, the column clipping it
    const b = parts('b', 'pane-row-going');
    expect(b.pane.dataset.slot).toBe('split-pane');
    expect(b.pane.className.split(' ')).toEqual(expect.arrayContaining(['absolute', 'inset-0']));
    expect(b.pane.getAttribute('aria-hidden')).toBe('true');
    expect(b.pane.hasAttribute('inert')).toBe(true);
    expect(width(b.thread)).toBe(301.3);
    expect(b.thread.style.flexShrink).toBe('0');
    [b.pane, b.head, b.foot].forEach(live);
    expect(col('b').className.split(' ')).toContain('overflow-hidden');
    expect(col('b').querySelector('[data-part=pane-row-strip]')).toBeTruthy();
    // the others widen: their threads laid out at their settled width at once, clipped, their headers and feet with the column
    const a = parts('a');
    expect(width(a.thread)).toBe(447.5);
    [a.pane, a.head, a.foot].forEach(live);
    expect(col('a').className.split(' ')).toContain('overflow-hidden');
    // once there: no transition, no pane going, nothing held
    act(() => { vi.advanceTimersByTime(MOTION.open.ms.out * 4 + 200); });
    expect(row().style.transition).toBe('');
    expect(row().querySelector('[data-part=pane-row-going]')).toBeNull();
    expect(parts('a').thread.style.width).toBe('');
    expect(parts('a').thread.style.flexShrink).toBe('');
  });

  it('opening: the pane grows with its column, its thread already at its final width; the strip goes over it; the transition’s end ends it', () => {
    const to = draw(true);
    to(false);
    expect(px()).toEqual([333.3, 333.3, 333.3]);
    expect(row().style.transition).toBe(`grid-template-columns ${MOTION.open.ms.in}ms var(--ease-settle)`);
    expect(col('b').dataset.moving).toBe('opening');
    const b = parts('b');
    expect(width(b.thread)).toBe(301.3);
    [b.pane, b.head, b.foot].forEach(live);
    expect(col('b').querySelector('[data-part=pane-row-going]')!.getAttribute('data-slot')).toBe('pane-row-strip');
    // the others narrow: laid out at their settled width as it starts (the edge closing on them), so nothing snaps at the end
    expect(width(parts('a').thread)).toBe(301.3);
    live(parts('a').foot);
    const end = Object.assign(new Event('transitionend', { bubbles: true }), { propertyName: 'grid-template-columns' });
    act(() => { row().dispatchEvent(end); });
    expect(row().hasAttribute('data-moving')).toBe(false);
    expect(row().querySelector('[data-part=pane-row-going]')).toBeNull();
    expect(parts('b').thread.style.width).toBe('');
  });

  it('with reduced motion, at once: no transition, nothing going, nothing held', () => {
    const to = draw(false, true);
    to(true);
    expect(px()).toEqual([479.5, 41, 479.5]);
    expect(row().style.transition).toBe('');
    expect(row().hasAttribute('data-moving')).toBe(false);
    expect(row().querySelector('[data-part=pane-row-going]')).toBeNull();
    expect(parts('a').thread.style.width).toBe('');
  });

  it('its first layout (how many fit, only known once measured) does not move', () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const own = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return this.hasAttribute('data-pane-row') ? ({ left: 0, top: 0, width: 1000, height: 600, right: 1000, bottom: 600, x: 0, y: 0, toJSON() {} } as DOMRect) : own.call(this);
    });
    const r = render(<PaneRow panes={three(true)} />);
    vi.setSystemTime(100);
    r.rerender(<PaneRow panes={three(false)} />);
    expect(row().style.transition).toBe('');
  });
});
