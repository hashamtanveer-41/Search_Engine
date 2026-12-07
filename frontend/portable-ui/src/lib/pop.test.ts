// A pop-up grows out of its trigger, in place (0.13): it starts as the trigger's own box (or a line
// along its edge), its edges travel out to its own, what is in it never moves, and nothing fades.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { popLook } from './motion';

afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks(); });

const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;

function pop(id: string, box: DOMRect, trigger?: DOMRect, slot = 'select-content') {
  const el = document.createElement('div');
  el.id = id;
  el.dataset.slot = slot;
  el.dataset.side = 'bottom';
  el.getBoundingClientRect = () => box;
  document.body.append(el);
  if (trigger) {
    const t = document.createElement('button');
    t.setAttribute('aria-controls', id);
    t.getBoundingClientRect = () => trigger;
    document.body.append(t);
  }
  return el;
}

const frame = () => document.querySelector<HTMLElement>("[data-slot='pop-frame']");

describe('a pop-up growing out of its trigger', () => {
  it('is its trigger\'s box grown: the frame starts as the trigger and grows across and down to the list', () => {
    // The list (200 x 120 at 100,100) over its trigger (160 x 32 at 108,140).
    const el = pop('list-1', rect(100, 100, 200, 120), rect(108, 140, 160, 32));
    popLook(el, 0);
    expect(el.style.clipPath).toBe('inset(40.00px 32.00px 48.00px 8.00px round var(--radius-md, 4px))');
    expect([frame()!.style.left, frame()!.style.top, frame()!.style.width, frame()!.style.height]).toEqual(['108px', '140px', '160px', '32px']);
    popLook(el, 0.5);
    expect(el.style.clipPath).toBe('inset(20.00px 16.00px 24.00px 4.00px round var(--radius-md, 4px))');
    expect([frame()!.style.left, frame()!.style.top, frame()!.style.width, frame()!.style.height]).toEqual(['104px', '120px', '180px', '76px']);
  });

  it('a menu under its trigger grows down and across from the trigger\'s edge', () => {
    const el = pop('menu-1', rect(100, 140, 220, 160), rect(100, 100, 120, 32), 'dropdown-menu-content');
    popLook(el, 0);
    // A line along its top, as wide as the trigger: nothing of it shows yet.
    expect(el.style.clipPath).toMatch(/^inset\(0\.00px 100\.00px 160\.00px 0\.00px/);
  });

  it('never moves what is in it and never fades: opaque from the first frame, no clip and no frame at rest', () => {
    const el = pop('list-2', rect(0, 0, 100, 100), rect(0, 40, 100, 20));
    popLook(el, 0.3);
    expect(el.style.opacity).toBe('1');
    expect(el.style.translate).toBe('');
    expect(el.style.scale).toBe('');
    popLook(el, 1);
    expect(el.style.clipPath).toBe('');
    expect(frame()).toBeNull();
    popLook(el, 1.02); // a spring past its end: still at rest
    expect(el.style.clipPath).toBe('');
  });

  it('closing goes back into where its trigger was, after the trigger stops naming it', () => {
    const el = pop('list-3', rect(0, 0, 100, 100), rect(0, 40, 100, 20));
    popLook(el, 0.5);
    document.querySelector('[aria-controls]')!.removeAttribute('aria-controls');
    popLook(el, 0);
    expect(el.style.clipPath).toMatch(/^inset\(40\.00px 0\.00px 40\.00px 0\.00px/);
  });

  it('a select closing with nothing chosen shrinks back into its trigger\'s box, fading as it goes', () => {
    const el = pop('list-4', rect(100, 100, 200, 120), rect(108, 140, 160, 32));
    el.dataset.closing = '';
    popLook(el, 0.5);
    expect(el.style.clipPath).toBe('inset(20.00px 16.00px 24.00px 4.00px round var(--radius-md, 4px))');
    expect(el.style.opacity).toBe('0.231');
    expect(frame()!.style.opacity).toBe('0.231');
    popLook(el, 0.3); // gone before it reaches the trigger
    expect(el.style.opacity).toBe('0');
    popLook(el, 0);
    expect(frame()).toBeNull();
  });

  it('a tooltip only fades in, a few pixels off its side', () => {
    const el = pop('tip-1', rect(0, 0, 80, 24), undefined, 'tooltip-content');
    popLook(el, 0.5);
    expect(el.style.opacity).toBe('0.5');
    expect(el.style.clipPath).toBe('');
  });
});

describe('a growing pop-up\'s box is whole at every size', () => {
  it('its frame carries its own look, sits just under it on the page, and goes when it is out', () => {
    const wrap = document.createElement('div');
    const el = document.createElement('div');
    el.dataset.slot = 'dropdown-menu-content';
    el.style.background = 'rgb(1, 2, 3)';
    wrap.append(el);
    document.body.append(wrap);
    popLook(el, 0.5);
    expect(el.hasAttribute('data-clipping')).toBe(true);
    expect(frame()!.style.background).toBe('rgb(1, 2, 3)');
    expect(frame()!.nextElementSibling).toBe(wrap);
    popLook(el, 1);
    expect(el.hasAttribute('data-clipping')).toBe(false);
    expect(frame()).toBeNull();
  });

  it('hides its own look while the frame draws it', () => {
    const css = readFileSync(join(__dirname, '../styles.css'), 'utf8');
    expect(css).toContain('[data-clipping] { background: transparent !important; border-color: transparent !important; box-shadow: none !important; }');
    expect(css).toMatch(/\[data-slot='pop-frame'\] \{ position: fixed; z-index: 50; pointer-events: none;/);
  });
});

describe('a growing box\'s shadow', () => {
  it('grows with it and goes with it: none at nothing open, so no line of it is left by its trigger', () => {
    const el = pop('menu-9', rect(100, 140, 220, 160), rect(100, 100, 120, 32), 'dropdown-menu-content');
    el.style.boxShadow = 'rgba(0, 0, 0, 0.1) 0px 4px 6px -1px';
    popLook(el, 0.5);
    expect(frame()!.style.boxShadow).toBe('rgba(0, 0, 0, 0.05) 0px 4px 6px -1px');
    el.dataset.closing = '';
    popLook(el, 0.05);
    expect(frame()!.style.boxShadow).toBe('rgba(0, 0, 0, 0.005) 0px 4px 6px -1px');
    expect(Number(frame()!.style.opacity)).toBeLessThan(0.5);
  });
});

describe('a select\'s arrow and line', () => {
  function select() {
    const el = pop('list-9', rect(100, 100, 200, 96), rect(100, 132, 200, 32));
    el.innerHTML = `<div data-slot="select-item" data-state="checked"><span data-slot="select-item-indicator"><svg><path d="M20 6 9 17l-5-5"></path></svg></span></div>`;
    const svg = el.querySelector('svg')!;
    svg.getBoundingClientRect = () => rect(270, 140, 16, 16);
    const t = document.querySelector<HTMLElement>('[aria-controls="list-9"]')!;
    const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    arrow.getBoundingClientRect = () => rect(276, 140, 16, 16);
    t.append(arrow);
    return { el, path: el.querySelector('path')!, svg };
  }
  it('the tick starts as the trigger\'s arrow, where it is, and bends into a tick on its way', () => {
    const { el, path, svg } = select();
    popLook(el, 0);
    expect(path.getAttribute('d')).toBe('M6.00 9.00 L12.00 15.00 L18.00 9.00');
    expect(svg.style.translate).toBe('6.00px 0.00px');
    popLook(el, 0.5);
    expect(path.getAttribute('d')).toBe('M5.00 10.50 L10.50 16.00 L19.00 7.50');
    popLook(el, 1);
    expect(path.getAttribute('d')).toBe('M20 6 9 17l-5-5');
    expect(svg.style.translate).toBe('');
  });
  it('choosing another row, its tick travels from the old row to the new one, not jumping', () => {
    const { el, svg } = select();
    popLook(el, 1); // open, at rest: its tick is at 270,140
    // another row chosen: Radix moves the tick to it at once (its row 32 px lower)
    svg.getBoundingClientRect = () => rect(270, 172, 16, 16);
    el.querySelector<HTMLElement>('[data-slot=select-item]')!.getBoundingClientRect = () => rect(100, 164, 200, 32);
    el.dataset.closing = '';
    popLook(el, 0.999);
    const [, y] = svg.style.translate.split(' ').map(parseFloat);
    // drawn where the old tick was (about 32 px up from its new row), not on its new row
    expect(y).toBeLessThan(-25);
  });

  it('a list laid over its trigger is the trigger\'s copy: the trigger\'s words and arrow hidden from its first frame to its last, then swapped back in that frame (1 Dec 2026)', () => {
    const { el } = select();
    el.dataset.position = 'item-aligned';
    const t = document.querySelector<HTMLElement>('[aria-controls="list-9"]')!;
    popLook(el, 0); // its first frame opening: the copy is on
    expect(t.dataset.covered).toBe('');
    popLook(el, 1);
    expect(t.dataset.covered).toBe('');
    // a choice two rows down: the trigger already says it, under the list
    el.querySelector<HTMLElement>('[data-slot=select-item]')!.getBoundingClientRect = () => rect(100, 164, 200, 32);
    el.dataset.closing = '';
    t.removeAttribute('aria-controls'); // Radix stops naming it as it closes
    popLook(el, 0.5);
    expect(t.dataset.covered).toBe('');
    expect(el.style.translate).toBe('0 -16.00px');
    popLook(el, 0.0011); // landed: the row on the trigger's words
    expect(parseFloat(el.style.translate.split(' ')[1])).toBeCloseTo(-32, 1);
    expect(t.dataset.covered).toBe('');
    popLook(el, 0); // the last frame: the copy goes and the trigger's own words come back, together
    expect(el.style.opacity).toBe('0');
    expect(t.dataset.covered).toBeUndefined();
    // its bar held until the focus is back on it, so it does not start to shrink in between
    expect(t.dataset.settling).toBe('');
    t.dispatchEvent(new FocusEvent('focus'));
    expect(t.dataset.settling).toBeUndefined();
  });
  it('a chosen row longer than the trigger: its words narrow to the trigger\'s as it closes, ending in … where the trigger\'s do, the list holding its width, the tick with no background of its own (1 Dec 2026: "the tick mark overlaps with the text when collapsing"; "no need for background behind the tick")', () => {
    const { el, svg } = select();
    el.dataset.position = 'item-aligned';
    const row = el.querySelector<HTMLElement>('[data-slot=select-item]')!;
    row.insertAdjacentHTML('beforeend', '<span data-slot="select-item-text">murillo@users.noreply.github.com</span>');
    const words = row.querySelector<HTMLElement>('[data-slot=select-item-text]')!;
    Object.defineProperty(words, 'scrollWidth', { get: () => 235 });
    const t = document.querySelector<HTMLElement>('[aria-controls="list-9"]')!;
    t.insertAdjacentHTML('afterbegin', '<span data-slot="select-value">murillo@users.noreply.githu…</span>');
    Object.defineProperty(t.querySelector('[data-slot=select-value]')!, 'clientWidth', { get: () => 206 });
    el.style.backgroundColor = 'rgb(22, 24, 31)'; // its frame carries it
    row.getBoundingClientRect = () => rect(100, 132, 200, 32); // the chosen row lies on the trigger
    popLook(el, 1); // open, at rest: its own width
    expect(words.style.maxWidth).toBe('');
    expect(el.style.width).toBe('');
    el.dataset.closing = '';
    popLook(el, 0.5);
    expect(el.style.width).toBe('200px');
    expect(words.style.maxWidth).toBe('220.50px');
    expect(svg.style.backgroundColor).toBe('');
    popLook(el, 0.003); // landed: the trigger's width
    expect(words.style.maxWidth).toBe('206.00px');
    popLook(el, 0); // gone: all of it back
    expect(words.style.maxWidth).toBe('');
    expect(el.style.width).toBe('');
  });
  it('opening, the list is never held narrower than its trigger (Radix makes it as wide only after its first frame), and one whose words fit is not held at all', () => {
    const { el } = select();
    el.dataset.position = 'item-aligned';
    el.getBoundingClientRect = () => rect(100, 100, 120, 96); // narrower than the trigger's 200, on its first frame
    const row = el.querySelector<HTMLElement>('[data-slot=select-item]')!;
    row.insertAdjacentHTML('beforeend', '<span data-slot="select-item-text">murillo@users.noreply.github.com</span>');
    Object.defineProperty(row.querySelector('[data-slot=select-item-text]')!, 'scrollWidth', { get: () => 235 });
    const t = document.querySelector<HTMLElement>('[aria-controls="list-9"]')!;
    t.insertAdjacentHTML('afterbegin', '<span data-slot="select-value">murillo@users.noreply.githu…</span>');
    Object.defineProperty(t.querySelector('[data-slot=select-value]')!, 'clientWidth', { get: () => 206 });
    popLook(el, 0.1);
    expect(el.style.width).toBe('200px');
    // words that fit: nothing held
    const { el: other } = (() => { document.body.innerHTML = ''; return select(); })();
    other.dataset.position = 'item-aligned';
    other.getBoundingClientRect = () => rect(100, 100, 120, 96);
    other.querySelector('[data-slot=select-item]')!.insertAdjacentHTML('beforeend', '<span data-slot="select-item-text">English (UK)</span>');
    Object.defineProperty(other.querySelector('[data-slot=select-item-text]')!, 'scrollWidth', { get: () => 90 });
    const t2 = document.querySelector<HTMLElement>('[aria-controls="list-9"]')!;
    t2.insertAdjacentHTML('afterbegin', '<span data-slot="select-value">English (UK)</span>');
    Object.defineProperty(t2.querySelector('[data-slot=select-value]')!, 'clientWidth', { get: () => 90 });
    popLook(other, 0.1);
    expect(other.style.width).toBe('');
  });
  it('a chosen row that fits the trigger is left as it is', () => {
    const { el } = select();
    el.dataset.position = 'item-aligned';
    const row = el.querySelector<HTMLElement>('[data-slot=select-item]')!;
    row.insertAdjacentHTML('beforeend', '<span data-slot="select-item-text">murillo@example.com</span>');
    const words = row.querySelector<HTMLElement>('[data-slot=select-item-text]')!;
    Object.defineProperty(words, 'scrollWidth', { get: () => 140 });
    const t = document.querySelector<HTMLElement>('[aria-controls="list-9"]')!;
    t.insertAdjacentHTML('afterbegin', '<span data-slot="select-value">murillo@example.com</span>');
    Object.defineProperty(t.querySelector('[data-slot=select-value]')!, 'clientWidth', { get: () => 140 });
    popLook(el, 1);
    el.dataset.closing = '';
    popLook(el, 0.5);
    expect(words.style.maxWidth).toBe('');
  });
  it('the copy never fades on its way, and once landed leaves its box to the trigger\'s own', () => {
    const { el } = select();
    el.dataset.position = 'item-aligned';
    popLook(el, 1);
    el.dataset.closing = '';
    popLook(el, 0.5);
    expect(frame()!.style.opacity).toBe(''); // opaque on its way: it covers the trigger (jsdom drops the color-mix edge it is drawn with)
    popLook(el, 0.0015); // landed (the spring's last sliver, under a third of a pixel from it)
    expect(frame()!.style.opacity).toBe('0');
  });
  it('covers nothing for a list that opens below its trigger, or with nothing chosen', () => {
    const { el } = select();
    el.dataset.position = 'popper';
    popLook(el, 0.5);
    expect(document.querySelector<HTMLElement>('[aria-controls="list-9"]')!.dataset.covered).toBeUndefined();
    const other = pop('list-3', rect(0, 0, 100, 64), rect(0, 16, 100, 32));
    other.dataset.position = 'item-aligned';
    other.innerHTML = '<div data-slot="select-item" data-state="unchecked"></div>';
    popLook(other, 0.5);
    expect(document.querySelector<HTMLElement>('[aria-controls="list-3"]')!.dataset.covered).toBeUndefined();
  });
  it('fades a chosen row\'s highlight in and out with the list, so the trigger\'s copy has none', () => {
    const { el } = select();
    popLook(el, 0.25);
    expect(el.style.getPropertyValue('--pop-q')).toBe('0.250');
    const css = readFileSync(join(__dirname, '../styles.css'), 'utf8');
    expect(css).toContain("[data-slot='select-trigger'][data-covered] > * { visibility: hidden; }");
    expect(css).toContain('calc(var(--pop-q, 1) * 100%)');
  });

  it('on its first frame closing, not moved yet, the tick is already where the old one was, not on its new row (1 Dec 2026: "sometimes double arrow")', () => {
    const { el, svg } = select();
    popLook(el, 1); // open, at rest: its tick at 270,140
    svg.getBoundingClientRect = () => rect(270, 172, 16, 16); // another row chosen, 32 px lower
    el.querySelector<HTMLElement>('[data-slot=select-item]')!.getBoundingClientRect = () => rect(100, 164, 200, 32);
    el.dataset.closing = '';
    popLook(el, 1); // the commit that closed it, drawn before the spring has moved
    const [x, y] = svg.style.translate.split(' ').map(parseFloat);
    expect(x).toBe(0);
    expect(y).toBe(-32);
  });

  it('a row chosen before it has finished opening: it sets out from where it is, box, list and tick, and still lands on the trigger (1 Dec 2026: "it jumps when clicked mid animation")', () => {
    const { el, svg } = select();
    el.dataset.position = 'item-aligned';
    popLook(el, 0.5); // half open, round its chosen row
    const clip = el.style.clipPath;
    expect(svg.style.translate).toBe('3.00px 0.00px');
    // another row chosen, 32 px lower: the tick is on it at once
    svg.getBoundingClientRect = () => rect(270, 172, 16, 16);
    el.querySelector<HTMLElement>('[data-slot=select-item]')!.getBoundingClientRect = () => rect(100, 164, 200, 32);
    el.dataset.closing = '';
    popLook(el, 0.5); // the turn: drawn as it was
    expect(el.style.translate).toBe('0 0.00px');
    expect(el.style.clipPath).toBe(clip);
    expect(svg.style.translate).toBe('3.00px -32.00px');
    popLook(el, 0.25); // on its way
    expect(parseFloat(el.style.translate.split(' ')[1])).toBeCloseTo(-16, 1);
    popLook(el, 0.0011); // landed: the row on the trigger, the tick on the arrow
    expect(parseFloat(el.style.translate.split(' ')[1])).toBeCloseTo(-32, 1);
    const [x, y] = svg.style.translate.split(' ').map(parseFloat);
    expect(x).toBeCloseTo(6, 1);
    expect(y).toBeCloseTo(0, 1);
  });

  it('closing on a far row, its box never crosses that row: the edge that would stops at the row and goes on with it, the other edge is free (3 Dec 2026)', () => {
    // A 300px list (100–400) over its trigger near its bottom (360–392); the row chosen is its first (104–136), 256px from the trigger.
    const el = pop('list-far', rect(100, 100, 200, 300), rect(100, 360, 200, 32));
    el.dataset.position = 'item-aligned';
    el.innerHTML = `<div data-slot="select-item" data-state="checked"></div>`;
    el.querySelector<HTMLElement>('[data-slot=select-item]')!.getBoundingClientRect = () => rect(100, 104, 200, 32);
    // (as a browser does: its box is where its translate puts it)
    el.getBoundingClientRect = () => rect(100, 100 + (parseFloat(el.style.translate.split(' ')[1] ?? '0') || 0), 200, 300);
    popLook(el, 1);
    el.dataset.closing = '';
    const edges = () => {
      const [t, , b] = el.style.clipPath.match(/[\d.]+px/g)!.map(parseFloat);
      const box = el.getBoundingClientRect();
      return { top: box.top + t, bottom: box.bottom - b, row: 104 + parseFloat(el.style.translate.split(' ')[1]) };
    };
    // and each edge only ever goes towards the trigger, never out and back
    let last = { top: 100, bottom: 400 };
    for (const q of [0.95, 0.8, 0.6, 0.4, 0.2, 0.05]) {
      popLook(el, q);
      const { top, bottom, row } = edges();
      expect(top).toBeLessThanOrEqual(row + 0.01);
      expect(bottom).toBeGreaterThanOrEqual(row + 32 - 0.01);
      expect(top).toBeGreaterThanOrEqual(last.top - 0.01);
      expect(bottom).toBeLessThanOrEqual(last.bottom + 0.01);
      last = { top, bottom };
    }
    // at 0.6 the top edge is at 204, just over the row (206.4), where it once was at 265.4, across it; the bottom edge goes its own
    // way, to the trigger
    popLook(el, 0.6);
    expect(edges().top).toBeCloseTo(204, 1);
    expect(edges().bottom).toBeCloseTo(392 + (400 - 392) * 0.6, 1);
    // landed, it is the trigger's box
    popLook(el, 0.0011);
    expect(edges().top).toBeCloseTo(360, 0);
    expect(edges().bottom).toBeCloseTo(392, 0);
  });

  it('a row chosen half open that the box lies across: that edge is left free, so it never jumps out to the row or back (3 Dec 2026)', () => {
    // A 300px list (100–400) over its trigger (240–272), half open round it (box 170–336); the row chosen lies across its top (160–192).
    const el = pop('list-turn', rect(100, 100, 200, 300), rect(100, 240, 200, 32));
    el.dataset.position = 'item-aligned';
    el.innerHTML = `<div data-slot="select-item" data-state="checked"></div>`;
    el.querySelector<HTMLElement>('[data-slot=select-item]')!.getBoundingClientRect = () => rect(100, 160, 200, 32);
    el.getBoundingClientRect = () => rect(100, 100 + (parseFloat(el.style.translate.split(' ')[1] ?? '0') || 0), 200, 300);
    popLook(el, 0.5);
    const top = () => el.getBoundingClientRect().top + parseFloat(el.style.clipPath.match(/[\d.]+px/)![0]);
    expect(top()).toBeCloseTo(170, 1);
    el.dataset.closing = '';
    popLook(el, 0.5); // the turn: drawn as it was
    expect(top()).toBeCloseTo(170, 1);
    let last = 170;
    for (const q of [0.45, 0.35, 0.2, 0.05]) {
      popLook(el, q);
      expect(top()).toBeGreaterThanOrEqual(last - 0.01);
      last = top();
    }
  });

  it('closing on a row far below, the edge nearest the trigger goes straight to it, not out with the list and back (3 Dec 2026)', () => {
    // A 400px list (440–840) whose trigger is near its top (456–488); the row chosen is near its bottom (776–808), 320px down.
    const el = pop('list-below', rect(100, 440, 200, 400), rect(100, 456, 200, 32));
    el.dataset.position = 'item-aligned';
    el.innerHTML = `<div data-slot="select-item" data-state="checked"></div>`;
    el.querySelector<HTMLElement>('[data-slot=select-item]')!.getBoundingClientRect = () => rect(100, 776, 200, 32);
    el.getBoundingClientRect = () => rect(100, 440 + (parseFloat(el.style.translate.split(' ')[1] ?? '0') || 0), 200, 400);
    popLook(el, 1);
    el.dataset.closing = '';
    let last = 440;
    for (const q of [0.9, 0.7, 0.5, 0.3, 0.1]) {
      popLook(el, q);
      const top = el.getBoundingClientRect().top + parseFloat(el.style.clipPath.match(/[\d.]+px/)![0]);
      expect(top).toBeGreaterThanOrEqual(last - 0.01);
      expect(top).toBeCloseTo(456 - 16 * q, 1);
      last = top;
    }
  });

  it('keeps the field\'s line along its bottom', () => {
    const css = readFileSync(join(__dirname, '../styles.css'), 'utf8');
    expect(css).toContain("[data-slot='select-content'] { background: linear-gradient(var(--ring), var(--ring)) 50% 100% / 100% 2px no-repeat var(--popover); }");
    expect(css).not.toContain("[data-slot='select-trigger'][data-state='open'] { background-size: 0% 2px; }");
  });
});
