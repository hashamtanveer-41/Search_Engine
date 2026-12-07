// The rail carried over from the app: its maths as it was, and the component drawn with DOM elements doing what the app's did.
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MessageRail } from './message-rail';
import { railBand, railCapacity, railDock, railEdgeScroll, railHit, railKind, railMentionKind, railPaneLayout, railPreview, railWindow } from './rail-math';
import type { RailMessage } from './types';

afterEach(cleanup);

describe('rail maths', () => {
  it('fits ticks 6 px apart, at most 50, and keeps the reader in the middle of the window', () => {
    expect(railCapacity(120)).toBe(20);
    expect(railCapacity(1000)).toBe(50);
    expect(railWindow(100, -1, 50)).toEqual({ start: 50, end: 100 });
    expect(railWindow(100, 40, 20)).toEqual({ start: 30, end: 50 });
    expect(railHit(13, 10)).toBe(2);
  });
  it('tells who wrote it and whether it mentions the viewer', () => {
    expect(railKind({ kind: 'agent', author: 'Agent' }, { id: 1 })).toBe('agent');
    expect(railKind({ kind: 'user', author: 'M', authorId: 1 }, { id: 1 })).toBe('mine');
    expect(railKind({ kind: 'user', author: 'S', authorId: 2 }, { id: 1 })).toBe('team');
    expect(railMentionKind([{ handle: 'Murillo' }], 'murillo')).toBe('self');
    expect(railMentionKind([{ handle: 'agent', kind: 'agent' }], 'murillo')).toBeNull();
  });
  it('previews a line of plain text, or what is attached', () => {
    expect(railPreview('## Done\n**24** pass, see [log](x)')).toBe('Done 24 pass, see log');
    expect(railPreview('', [{ kind: 'image' }])).toBe('Image');
    expect(railPreview('', [{ kind: 'a' }, { kind: 'b' }])).toBe('2 attachments');
  });
  it('puts the pointed row under its tick, and the dock grows it most without gaps', () => {
    const l = railPaneLayout({ rows: 20, anchor: 10, anchorY: 200, laneHeight: 400, rowHeight: 28 });
    expect(l.top + (10 * 28 + 14 - l.scrollTop)).toBe(200);
    const a = railDock(0, 28, 14), b = railDock(28, 56, 14);
    expect(a.scale).toBeGreaterThan(b.scale);
    expect(railBand({ from: 2, to: 4 }, 0, 10)).toEqual({ top: 9, height: 18 });
  });
  it('lays out rows of different heights so the pointed row stays on its tick', () => {
    // A day separator (20 px) above the first row, and one above the fourth: the anchored row is the third.
    const boxes = [{ top: 0, height: 20 }, { top: 20, height: 28 }, { top: 48, height: 28 }, { top: 76, height: 20 }, { top: 96, height: 28 }];
    const l = railPaneLayout({ rows: boxes.length, anchor: 2, anchorY: 150, laneHeight: 300, rowHeight: 28, boxes });
    expect(l.contentHeight).toBe(124);
    expect(l.top + (48 + 14 - l.scrollTop)).toBe(150);
  });
  it('scrolls the pane up when the pointer is on one of its top rows and there are rows above', () => {
    const grid = Array.from({ length: 20 }, (_, i) => ({ top: i * 28, height: 28 }));
    // Scrolled 100 px, the fifth row is among the top three on screen: the pane scrolls up, 1.6 px a frame.
    expect(railEdgeScroll({ slot: 5, scrollY: 100, viewHeight: 300, boxes: grid, pad: 4 })).toBeCloseTo(-1.6);
    expect(railEdgeScroll({ slot: 10, scrollY: 100, viewHeight: 300, boxes: grid, pad: 4 })).toBe(0);
  });
});

const msgs = (n: number): RailMessage[] => Array.from({ length: n }, (_, i) => ({
  id: `m${i}`, author: i % 2 ? 'Agent' : 'Murillo', authorId: i % 2 ? 'a' : 'me', kind: i % 2 ? 'agent' : 'user', text: `Message ${i}`,
  mentions: i === 4 ? [{ handle: 'murillo' }] : undefined,
}));
const clock = (iso: string) => new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
// Nine messages by the clock here: two yesterday, one of them an hour before the next (a gap), then six today (a new day).
const onDay = (daysAgo: number, h: number, m = 0) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); d.setHours(h, m, 0, 0); return d.toISOString(); };
const dayMsgs = (): RailMessage[] => [onDay(1, 9, 0), onDay(1, 9, 10), onDay(1, 15, 0), onDay(0, 8, 0), onDay(0, 8, 5), onDay(0, 8, 9), onDay(0, 8, 12), onDay(0, 8, 15), onDay(0, 8, 20)]
  .map((createdAt, i): RailMessage => ({ id: `t${i}`, author: i % 2 ? 'Agent' : 'Murillo', authorId: i % 2 ? 'a' : 'me', kind: i % 2 ? 'agent' : 'user', text: `Timed ${i}`, createdAt }));

describe('MessageRail', () => {
  const height = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight');
  beforeAll(() => { Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return this.dataset?.slot === 'message-rail' ? 400 : 0; } }); });
  afterAll(() => { if (height) Object.defineProperty(HTMLElement.prototype, 'clientHeight', height); });

  it('is not drawn for a short thread', () => {
    render(<MessageRail messages={msgs(7)} activeId={null} onJump={() => undefined} />);
    expect(document.querySelector('[data-chat-rail]')).toBeNull();
  });
  it('a message to or from another agent has a longer tick with a chevron just past its left end, as thick as a tick, To pointing away and From into it (1–2 Dec 2026)', () => {
    const ms = msgs(12).map((m, i): RailMessage => (i === 3 ? { ...m, peer: { direction: 'sent', peer: 'Planner', body: 'x' } } : i === 5 ? { ...m, peer: { direction: 'received', peer: 'Planner', body: 'y' } } : m));
    render(<MessageRail messages={ms} activeId={null} currentUserId="me" currentUsername="murillo" onJump={() => undefined} />);
    const ticks = document.querySelectorAll<HTMLElement>('[data-rail-tick]');
    expect(ticks[3].dataset.railKind).toBe('peer');
    expect(parseFloat(ticks[3].style.width)).toBeGreaterThan(parseFloat(ticks[0].style.width));
    const heads = document.querySelectorAll<HTMLElement>('[data-rail-tick-head]');
    expect([...heads].map((h) => h.dataset.railTickHead)).toEqual(['to', 'from']);
    // both just past the tick's left end, centred on its line, each its own chevron
    for (const [head, tick] of [[heads[0], ticks[3]], [heads[1], ticks[5]]] as const) {
      expect(parseFloat(head.style.right)).toBe(parseFloat(tick.style.right) + parseFloat(tick.style.width) + 1.5);
      expect(parseFloat(head.style.top) + parseFloat(head.style.height) / 2).toBe(parseFloat(tick.style.top) + 1);
    }
    expect(heads[0].style.maskImage).not.toBe(heads[1].style.maskImage);
  });
  it('draws a tick a message, coloured and sized by who wrote it, a mention of the viewer longest', () => {
    render(<MessageRail messages={msgs(12)} activeId={null} currentUserId="me" currentUsername="murillo" onJump={() => undefined} />);
    const ticks = document.querySelectorAll<HTMLElement>('[data-rail-tick]');
    expect(ticks.length).toBe(12);
    expect(ticks[0].dataset.railKind).toBe('mine');
    expect(ticks[1].dataset.railKind).toBe('agent');
    expect(ticks[4].dataset.railMention).toBe('self');
    expect(parseFloat(ticks[4].style.width)).toBeGreaterThan(parseFloat(ticks[0].style.width));
    expect(parseFloat(ticks[0].style.width)).toBeGreaterThan(parseFloat(ticks[1].style.width));
    expect(screen.getByRole('button', { name: /Conversation map: 12 messages, 1 mention you/ })).toBeTruthy();
  });
  it('opens from the keyboard into rows, jumps from one, and Escape closes it', () => {
    const onJump = vi.fn();
    render(<MessageRail messages={msgs(12)} activeId="m5" onJump={onJump} />);
    fireEvent.keyDown(screen.getByRole('button', { name: /Conversation map/ }), { key: 'Enter' });
    const pane = screen.getByRole('group', { name: 'Messages in this chat' });
    // No shadow on the card: the opening's clip cut one off in a hard edge.
    expect(pane.querySelector('[data-rail-card]')!.className).not.toMatch(/shadow/);
    const row = pane.querySelector<HTMLElement>('[data-rail-row="m5"]')!;
    expect(row.getAttribute('aria-current')).toBe('true');
    expect(row.textContent).toContain('Message 5');
    fireEvent.keyDown(row, { key: 'Enter' });
    fireEvent.click(row);
    expect(onJump).toHaveBeenCalledWith('m5');
    render(<MessageRail messages={msgs(12)} activeId="m5" onJump={() => undefined} />);
    const stacks = screen.getAllByRole('button', { name: /Conversation map/ });
    fireEvent.keyDown(stacks[1], { key: 'Enter' });
    expect(document.querySelectorAll('[data-rail-pane]').length).toBeGreaterThan(0);
    act(() => { fireEvent.keyDown(document.querySelectorAll('[data-chat-rail]')[1], { key: 'Escape' }); });
    expect(document.querySelectorAll('[data-chat-rail]')[1].getAttribute('data-rail-state')).not.toBe('open');
  });
  it('marks a new day and an hour\'s gap in the open pane only: none at rest, and the ticks are the same', () => {
    const ms = dayMsgs();
    render(<MessageRail messages={ms} activeId="t1" onJump={() => undefined} />);
    expect(document.querySelectorAll('[data-rail-tick]').length).toBe(ms.length);
    expect(document.querySelectorAll('[data-rail-separator]').length).toBe(0);
    fireEvent.keyDown(screen.getByRole('button', { name: /Conversation map/ }), { key: 'Enter' });
    const labels = Array.from(document.querySelectorAll('[data-rail-separator]'), (el) => el.textContent);
    expect(labels).toEqual(['Yesterday', clock(ms[2].createdAt!), 'Today']);
    // a day and a gap are drawn differently: the day a chip, the gap a quiet time
    expect(Array.from(document.querySelectorAll<HTMLElement>('[data-rail-separator]'), (el) => el.dataset.railSeparator)).toEqual(['day', 'gap', 'day']);
  });
  it('stacks the rows with each separator its own, shorter height between them', () => {
    render(<MessageRail messages={dayMsgs()} activeId="t1" onJump={() => undefined} />);
    fireEvent.keyDown(screen.getByRole('button', { name: /Conversation map/ }), { key: 'Enter' });
    const places = Array.from(document.querySelectorAll<HTMLElement>('[data-rail-rows] [data-rail-row-slot]')).sort((a, b) => Number(a.dataset.railRowSlot) - Number(b.dataset.railRowSlot));
    let checked = 0;
    places.forEach((a, k) => {
      const b = places[k + 1];
      if (!b || Number(b.dataset.railRowSlot) !== Number(a.dataset.railRowSlot) + 1) return;
      expect(parseFloat(b.style.top) - parseFloat(a.style.top)).toBe(a.hasAttribute('data-rail-separator') ? 20 : 28);
      checked++;
    });
    expect(checked).toBeGreaterThan(6);
  });
  it('the arrow keys, Home and End step over the separators to the messages', () => {
    render(<MessageRail messages={dayMsgs()} activeId="t1" onJump={() => undefined} />);
    fireEvent.keyDown(screen.getByRole('button', { name: /Conversation map/ }), { key: 'Enter' });
    const row = (id: string) => document.querySelector<HTMLElement>(`[data-rail-row="${id}"]`)!;
    expect(document.activeElement).toBe(row('t1'));
    fireEvent.keyDown(row('t1'), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(row('t2'));
    fireEvent.keyDown(row('t2'), { key: 'ArrowUp' });
    expect(document.activeElement).toBe(row('t1'));
    fireEvent.keyDown(row('t1'), { key: 'End' });
    expect(document.activeElement).toBe(row('t8'));
    fireEvent.keyDown(row('t8'), { key: 'Home' });
    expect(document.activeElement).toBe(row('t0'));
  });
  it('scrolls in one faded box, the shared arrows laid over it from the start (no sticky day): nothing is put in as it begins to scroll', () => {
    const sh = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollHeight');
    const ch = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')!;
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, get() { return this.dataset?.railPaneScroll !== undefined ? 900 : 0; } });
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return this.dataset?.railPaneScroll !== undefined ? 300 : ch.get!.call(this); } });
    try {
      // the arrows read the box on the frame after it opens (3 Dec 2026): its frames are run here as the page's would
      const frames: FrameRequestCallback[] = [];
      vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { frames.push(cb); return frames.length; });
      render(<MessageRail messages={dayMsgs()} activeId="t1" onJump={() => undefined} />);
      fireEvent.keyDown(screen.getByRole('button', { name: /Conversation map/ }), { key: 'Enter' });
      for (let i = 0; frames.length && i < 20; i++) act(() => frames.shift()!(0));
      const pane = document.querySelector<HTMLElement>('[data-rail-pane]')!;
      expect(pane.querySelector('[data-rail-sticky-day]')).toBeNull();
      // one scroll container, and it fades (styles.css fades every .overflow-y-auto that does not opt out)
      const scrolling = pane.querySelectorAll<HTMLElement>('.overflow-y-auto, .overflow-auto, .overflow-scroll');
      expect(scrolling.length).toBe(1);
      expect(scrolling[0].hasAttribute('data-rail-pane-scroll')).toBe(true);
      expect(scrolling[0].hasAttribute('data-no-scroll-fade')).toBe(false);
      // both arrows are there at the top already, laid over the box: the top one at nothing and not in the way
      const arrows = Array.from(pane.querySelectorAll<HTMLElement>('[data-rail-scroll-arrows] [data-slot="scroll-arrow"]'));
      expect(arrows.map((a) => a.dataset.edge)).toEqual(['top', 'bottom']);
      expect(arrows.every((a) => a.className.includes('absolute'))).toBe(true);
      expect([Number(arrows[0].style.opacity), arrows[0].style.pointerEvents]).toEqual([0, 'none']);
      expect(Number(arrows[1].style.opacity)).toBe(1);
      expect(pane.querySelector('[data-rail-scroll-arrow]')).toBeNull();
    } finally {
      vi.restoreAllMocks();
      if (sh) Object.defineProperty(HTMLElement.prototype, 'scrollHeight', sh);
      Object.defineProperty(HTMLElement.prototype, 'clientHeight', ch);
    }
  });
  it('a press on a row past a separator still jumps to its message', () => {
    const onJump = vi.fn();
    render(<MessageRail messages={dayMsgs()} activeId="t1" onJump={onJump} />);
    fireEvent.keyDown(screen.getByRole('button', { name: /Conversation map/ }), { key: 'Enter' });
    const row = document.querySelector<HTMLElement>('[data-rail-row="t3"]')!;
    fireEvent.click(row);
    expect(onJump).toHaveBeenCalledWith('t3');
    expect(row.getAttribute('aria-label')).toContain('Today');
  });
});
