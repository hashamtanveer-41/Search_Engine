// The kit's one drag: a mouse drag reorders a list and moves a card between columns, a finger drags only after holding still,
// the keys pick up, move and drop, Escape puts it back, and a place refused says why and takes nothing.
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useDragMove, type DragMoveOptions } from './drag-move';

beforeEach(() => {
  // jsdom has no PointerEvent: without one, fired pointer events carry no clientX, pointerId or type.
  vi.stubGlobal('PointerEvent', class extends MouseEvent {
    pointerId: number; pointerType: string;
    constructor(type: string, init: PointerEventInit = {}) { super(type, init); this.pointerId = init.pointerId ?? 1; this.pointerType = init.pointerType ?? 'mouse'; }
  });
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
  Element.prototype.setPointerCapture ??= () => undefined;
  Element.prototype.releasePointerCapture ??= () => undefined;
  Element.prototype.hasPointerCapture ??= () => false;
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); document.querySelectorAll('[data-slot=drag-ghost], [data-slot=drag-slot], [data-slot=drag-live]').forEach((n) => n.remove()); });

const box = (el: Element, left: number, top: number, width: number, height: number) => {
  el.getBoundingClientRect = () => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON() {} }) as DOMRect;
};

/** Two columns of 40px cards, 200px wide, side by side. */
function Board({ cols, ...o }: Partial<DragMoveOptions> & { cols: Record<string, string[]> }) {
  const drag = useDragMove({ axis: 'y', room: true, onDrop: () => undefined, ...o });
  return (
    <div ref={drag.root} data-testid="root">
      {Object.entries(cols).map(([k, ids]) => (
        <section key={k} aria-label={k} {...drag.zone(k)}>
          {ids.map((id) => <article key={id} tabIndex={0} aria-label={id} {...drag.item(id)}>{id}</article>)}
        </section>
      ))}
      <p data-testid="over">{drag.over ? `${drag.over.place} ${drag.over.id}` : ''}</p>
    </div>
  );
}
const layout = (cols: Record<string, string[]>) => {
  Object.entries(cols).forEach(([k, ids], c) => {
    box(document.querySelector(`[data-drag-zone="${k}"]`)!, c * 220, 0, 200, 400);
    ids.forEach((id, i) => box(document.querySelector(`[data-drag-item="${id}"]`)!, c * 220, 10 + i * 48, 200, 40));
  });
};
const card = (id: string) => document.querySelector<HTMLElement>(`[data-drag-item="${id}"]`)!;
const ghost = () => document.querySelector<HTMLElement>('[data-slot=drag-ghost]');

describe('useDragMove', () => {
  it('a mouse drag lifts a copy, makes room in the list, and drops before the card it is let go on', () => {
    const onDrop = vi.fn();
    const cols = { todo: ['a', 'b', 'c'] };
    render(<Board cols={cols} onDrop={onDrop} />);
    layout(cols);
    fireEvent.pointerDown(card('a'), { clientX: 20, clientY: 20, button: 0 });
    // under 5px it is still a press
    fireEvent.pointerMove(window, { clientX: 22, clientY: 22 });
    expect(ghost()).toBeNull();
    fireEvent.pointerMove(window, { clientX: 20, clientY: 110 });
    expect(ghost()).not.toBeNull();
    expect(ghost()!.getAttribute('aria-hidden')).toBe('true');
    expect(card('a').dataset.dragging).toBe('');
    // over c's top half: before c; c slides down by a card and the gap
    expect(document.querySelector('[data-testid=over]')!.textContent).toBe('before c');
    expect(card('c').style.transform).toBe('translateY(40px)');
    expect(card('b').style.transform).toBe('');
    fireEvent.pointerUp(window, { clientX: 20, clientY: 110 });
    expect(onDrop).toHaveBeenCalledWith('a', { id: 'c', place: 'before', zone: 'todo' });
    expect(ghost()).toBeNull();
    expect(card('a').dataset.dragging).toBeUndefined();
  });

  it('moves a card to another column: after its last, or into it when it is empty', () => {
    const onDrop = vi.fn();
    const cols = { todo: ['a', 'b'], doing: ['c'], done: [] as string[] };
    render(<Board cols={cols} onDrop={onDrop} />);
    layout(cols);
    fireEvent.pointerDown(card('a'), { clientX: 20, clientY: 20, button: 0 });
    fireEvent.pointerMove(window, { clientX: 300, clientY: 300 });
    expect(document.querySelector('[data-testid=over]')!.textContent).toBe('after c');
    fireEvent.pointerMove(window, { clientX: 500, clientY: 100 });
    expect(document.querySelector('[data-testid=over]')!.textContent).toBe('inside done');
    fireEvent.pointerUp(window, { clientX: 500, clientY: 100 });
    expect(onDrop).toHaveBeenCalledWith('a', { id: 'done', place: 'inside', zone: 'done' });
  });

  it('a finger drags only after holding still; moving first is a scroll', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const onDrop = vi.fn();
    const cols = { todo: ['a', 'b'], done: [] as string[] };
    render(<Board cols={cols} onDrop={onDrop} />);
    layout(cols);
    fireEvent.pointerDown(card('a'), { clientX: 20, clientY: 20, pointerType: 'touch' });
    fireEvent.pointerMove(window, { clientX: 20, clientY: 60, pointerType: 'touch' });
    act(() => { vi.advanceTimersByTime(400); });
    expect(ghost()).toBeNull();
    fireEvent.pointerUp(window, { clientX: 20, clientY: 60, pointerType: 'touch' });
    fireEvent.pointerDown(card('a'), { clientX: 20, clientY: 20, pointerType: 'touch', pointerId: 2 });
    act(() => { vi.advanceTimersByTime(320); });
    expect(ghost()).not.toBeNull();
    fireEvent.pointerMove(window, { clientX: 300, clientY: 100, pointerType: 'touch', pointerId: 2 });
    fireEvent.pointerUp(window, { clientX: 300, clientY: 100, pointerType: 'touch', pointerId: 2 });
    expect(onDrop).toHaveBeenCalledWith('a', { id: 'done', place: 'inside', zone: 'done' });
  });

  it('by keys: picked up, moved along and across, dropped with Enter, each step said', () => {
    const onDrop = vi.fn();
    const cols = { todo: ['a', 'b', 'c'], done: ['d'] };
    render(<Board cols={cols} onDrop={onDrop} keyboard={(e) => e.key === 'm'} />);
    layout(cols);
    card('a').focus();
    fireEvent.keyDown(card('a'), { key: 'm' });
    const live = () => document.querySelector('[data-slot=drag-live]')!.textContent;
    // it starts where it is: before b
    expect(live()).toBe('a, before b');
    fireEvent.keyDown(window, { key: 'ArrowDown' });
    expect(live()).toBe('a, before c');
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(live()).toBe('a, after d');
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onDrop).toHaveBeenCalledWith('a', { id: 'd', place: 'after', zone: 'done' });
    expect(live()).toBe('a dropped after d');
    expect(document.activeElement).toBe(card('a'));
  });

  it('Escape puts it back: nothing dropped, the others close up, the copy glides home and goes', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const onDrop = vi.fn();
    const cols = { todo: ['a', 'b', 'c'] };
    render(<Board cols={cols} onDrop={onDrop} />);
    layout(cols);
    fireEvent.pointerDown(card('a'), { clientX: 20, clientY: 20, button: 0 });
    fireEvent.pointerMove(window, { clientX: 20, clientY: 110 });
    expect(card('c').style.transform).toBe('translateY(40px)');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onDrop).not.toHaveBeenCalled();
    expect(card('c').style.transform).toBe('');
    expect(ghost()!.style.transform).toBe('translate(0px, 0px)');
    act(() => { vi.advanceTimersByTime(400); });
    expect(ghost()).toBeNull();
    expect(card('a').dataset.dragging).toBeUndefined();
    // a cancelled touch (the browser took it) puts it back too
    fireEvent.pointerDown(card('a'), { clientX: 20, clientY: 20, button: 0 });
    fireEvent.pointerMove(window, { clientX: 20, clientY: 110 });
    fireEvent(window, new PointerEvent('pointercancel', { pointerId: 1 }));
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('refused: one that may not be picked up says why and lifts nothing; a place it may not go is red, and let go there drops nothing', () => {
    const onDrop = vi.fn();
    const onRefuse = vi.fn();
    const cols = { todo: ['a', 'b'], done: ['c'] };
    const { rerender } = render(<Board cols={cols} onDrop={onDrop} onRefuse={onRefuse} canStart={() => 'Switch to Manual to reorder'} />);
    layout(cols);
    fireEvent.pointerDown(card('a'), { clientX: 20, clientY: 20, button: 0 });
    fireEvent.pointerMove(window, { clientX: 20, clientY: 110 });
    expect(onRefuse).toHaveBeenCalledWith('Switch to Manual to reorder');
    expect(ghost()).toBeNull();
    fireEvent.pointerUp(window, { clientX: 20, clientY: 110 });
    rerender(<Board cols={cols} onDrop={onDrop} onRefuse={onRefuse} canDrop={(_, to) => (to.zone === 'done' ? 'Done is for finished work' : true)} />);
    layout(cols);
    fireEvent.pointerDown(card('a'), { clientX: 20, clientY: 20, button: 0 });
    fireEvent.pointerMove(window, { clientX: 300, clientY: 20 });
    const slot = document.querySelector<HTMLElement>('[data-slot=drag-slot]')!;
    expect(slot.dataset.refused).toBe('');
    expect(ghost()!.dataset.refused).toBe('');
    // nothing slides for a place it may not go
    expect(card('c').style.transform).toBe('');
    fireEvent.pointerUp(window, { clientX: 300, clientY: 20 });
    expect(onDrop).not.toHaveBeenCalled();
    expect(onRefuse).toHaveBeenLastCalledWith('Done is for finished work');
  });

  it('nothing hidden is a place to land: a folded subtree’s rows (inert, no size) are passed over', () => {
    const onDrop = vi.fn();
    function Tree() {
      const drag = useDragMove({ axis: 'y', onDrop });
      return <div ref={drag.root}><div {...drag.item('a')}>a</div><div inert><div {...drag.item('a1')}>a1</div></div><div {...drag.item('b')}>b</div></div>;
    }
    const { container } = render(<Tree />);
    box(container.firstElementChild!, 0, 0, 300, 80);
    box(card('a'), 0, 0, 300, 40);
    box(card('a1'), 0, 40, 300, 0);
    box(card('b'), 0, 40, 300, 40);
    fireEvent.pointerDown(card('b'), { clientX: 20, clientY: 60, button: 0 });
    fireEvent.pointerMove(window, { clientX: 20, clientY: 30 });
    fireEvent.pointerUp(window, { clientX: 20, clientY: 30 });
    expect(onDrop).toHaveBeenCalledWith('b', { id: 'a', place: 'after', zone: undefined });
  });

  it('a tree takes inside: the middle of a row is into it; the browser’s own drag is kept off', () => {
    const onDrop = vi.fn();
    function Tree() {
      const drag = useDragMove({ axis: 'y', onDrop });
      return <div ref={drag.root}>{['a', 'b', 'c'].map((id) => <div key={id} {...drag.item(id, { accepts: ['before', 'after', 'inside'] })}>{id}</div>)}</div>;
    }
    const { container } = render(<Tree />);
    box(container.firstElementChild!, 0, 0, 300, 120);
    ['a', 'b', 'c'].forEach((id, i) => box(card(id), 0, i * 40, 300, 40));
    const e = fireEvent.dragStart(card('a'));
    expect(e).toBe(false);
    fireEvent.pointerDown(card('a'), { clientX: 20, clientY: 20, button: 0 });
    fireEvent.pointerMove(window, { clientX: 20, clientY: 60 });
    // no room is made without `room`
    expect(card('b').style.transform).toBe('');
    expect(document.querySelector('[data-slot=drag-slot]')).toBeNull();
    fireEvent.pointerUp(window, { clientX: 20, clientY: 60 });
    expect(onDrop).toHaveBeenCalledWith('a', { id: 'b', place: 'inside', zone: undefined });
  });
});

void React;
