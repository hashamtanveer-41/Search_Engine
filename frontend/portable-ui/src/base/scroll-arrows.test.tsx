// A scrolling list's arrows (scroll-arrows.tsx): on a list longer than its box, an arrow at each edge, always there (nothing moves
// as it scrolls), as strong as how much of the list is past that edge; a pointer resting on one scrolls that way. Selects, menus
// and comboboxes carry them.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import * as React from 'react';
import { arrowStrength, ScrollArrows } from './scroll-arrows';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function List({ height }: { height: number }) {
  const list = React.useRef<HTMLDivElement>(null);
  return (
    <div style={{ position: 'relative' }}>
      <div ref={(el) => {
        list.current = el;
        if (el) {
          Object.defineProperty(el, 'clientHeight', { configurable: true, value: 100 });
          Object.defineProperty(el, 'scrollHeight', { configurable: true, value: height });
        }
      }} data-testid="list" />
      <ScrollArrows list={list} />
    </div>
  );
}

/** Holds the page's frames, to run them when the test says: the arrows read the list on the frame after they are asked to. */
function holdFrames() {
  const frames: FrameRequestCallback[] = [];
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { frames.push(cb); return frames.length; });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => { if (id) frames.length = 0; });
  // every frame asked for until none is, as the page's would come
  const settle = () => { for (let i = 0; frames.length && i < 20; i++) act(() => frames.shift()!(0)); };
  return { frames, settle };
}

const arrows = () => [...document.querySelectorAll<HTMLElement>("[data-slot='scroll-arrow']")].map((a) => a.dataset.edge);

describe("a scrolling list's arrows", () => {
  it('keeps both arrows there all the time, each as strong as how much is past its edge (1 Dec 2026)', () => {
    const { settle } = holdFrames();
    const { getByTestId } = render(<List height={300} />);
    settle();
    expect(arrows()).toEqual(['top', 'bottom']);
    const look = () => [...document.querySelectorAll<HTMLElement>("[data-slot='scroll-arrow']")].map((a) => [+a.style.opacity, a.style.pointerEvents]);
    expect(look()).toEqual([[0, 'none'], [1, '']]); // at the top: nothing above
    const list = getByTestId('list');
    list.scrollTop = 100; // half way
    fireEvent.scroll(list);
    expect(look()).toEqual([[+arrowStrength(0.5).toFixed(3), ''], [+arrowStrength(0.5).toFixed(3), '']]);
    list.scrollTop = 200; // the end
    fireEvent.scroll(list);
    expect(look()).toEqual([[1, ''], [0, 'none']]);
    expect(arrows()).toEqual(['top', 'bottom']); // still both: nothing came or went
  });
  it('is a quarter strong as soon as there is any of the list past it, and grows with how much', () => {
    expect(arrowStrength(0)).toBe(0);
    expect(arrowStrength(0.02)).toBeCloseTo(0.25);
    expect(arrowStrength(0.01)).toBeCloseTo(0.125);
    expect(arrowStrength(0.5)).toBeGreaterThan(arrowStrength(0.25));
    expect(arrowStrength(1)).toBe(1);
  });
  it('shows none on a list that fits', () => {
    const { settle } = holdFrames();
    render(<List height={100} />);
    settle();
    expect(arrows()).toEqual([]);
  });
  it('reads the list once, on the frame after it opens, however often it is asked; its arrows show nothing till then (3 Dec 2026)', () => {
    // read as it opened, between the changes opening a select makes to the page, each read had the browser work out the whole
    // page's styles again: half a second on a long page on a phone
    const { frames, settle } = holdFrames();
    const reads = vi.fn();
    function Counted() {
      const list = React.useRef<HTMLDivElement>(null);
      return (
        <div style={{ position: 'relative' }}>
          <div ref={(el) => {
            list.current = el;
            if (el) {
              Object.defineProperty(el, 'clientHeight', { configurable: true, value: 100 });
              Object.defineProperty(el, 'scrollHeight', { configurable: true, get: () => { reads(); return 300; } });
            }
          }} data-testid="list"><span /></div>
          <ScrollArrows list={list} />
        </div>
      );
    }
    const { getByTestId } = render(<Counted />);
    expect(reads).not.toHaveBeenCalled(); // not as it opens
    expect(frames).toHaveLength(1);
    act(() => { getByTestId('list').appendChild(document.createElement('span')); }); // a row comes: asked again, the same frame
    expect(frames).toHaveLength(1);
    act(() => { frames.shift()!(0); });
    expect(reads).toHaveBeenCalledTimes(1);
    expect(arrows()).toEqual(['top', 'bottom']);
    const opacity = () => [...document.querySelectorAll<HTMLElement>("[data-slot='scroll-arrow']")].map((a) => +a.style.opacity);
    expect(opacity()).toEqual([0, 0]); // come with nothing showing, not whole for a frame
    settle();
    expect(opacity()).toEqual([0, 1]);
  });
  it('scrolls that way while a pointer rests on one, and stops when it leaves', () => {
    const { frames, settle } = holdFrames();
    const { getByTestId } = render(<List height={300} />);
    settle();
    const down = document.querySelector<HTMLElement>("[data-edge='bottom']")!;
    fireEvent.pointerEnter(down);
    act(() => { for (let i = 0; i < 3; i++) frames.shift()?.(0); });
    expect(getByTestId('list').scrollTop).toBe(12);
    fireEvent.pointerLeave(down);
    expect(frames).toEqual([]);
  });
  it('is hidden from a screen reader, and lies over the list in the menu\'s colour', () => {
    const { settle } = holdFrames();
    const { getByTestId } = render(<List height={300} />);
    settle();
    getByTestId('list').scrollTop = 50;
    fireEvent.scroll(getByTestId('list'));
    for (const a of document.querySelectorAll<HTMLElement>("[data-slot='scroll-arrow']")) {
      expect(a.getAttribute('aria-hidden')).toBe('true');
      expect(a.className).toContain('absolute');
      expect(a.className).toContain('bg-popover');
    }
  });
});
