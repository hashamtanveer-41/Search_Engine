import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { barFrom, installPressFeedback, pressTarget } from './press';

afterEach(() => { document.body.innerHTML = ''; });

describe('press feedback', () => {
  it('belongs to every button variant, ghost and link included, but not to other controls', () => {
    document.body.innerHTML = `
      <button data-slot="button" data-variant="default" id="primary"><span id="label">Start reading</span></button>
      <button data-slot="button" data-variant="outline" id="outline">Outline</button>
      <button data-slot="button" data-variant="success" id="success">Approve</button>
      <button data-slot="button" data-variant="ghost" id="ghost">Ghost</button>
      <button data-slot="button" data-variant="link" id="link">Link</button>
      <button data-slot="checkbox" id="cb"></button>
      <button data-slot="button" data-variant="default" id="off" disabled></button>`;
    expect(pressTarget(document.getElementById('label'))?.id).toBe('primary');
    expect(pressTarget(document.getElementById('outline'))?.id).toBe('outline');
    expect(pressTarget(document.getElementById('success'))?.id).toBe('success');
    expect(pressTarget(document.getElementById('ghost'))?.id).toBe('ghost');
    expect(pressTarget(document.getElementById('link'))?.id).toBe('link');
    expect(pressTarget(document.getElementById('cb'))).toBeNull();
    expect(pressTarget(document.getElementById('off'))).toBeNull();
  });

  it('holds while pressed and lets go on release, from the pointer or the keyboard', () => {
    installPressFeedback(document);
    document.body.innerHTML = '<button data-slot="button" data-variant="default" id="b">Go</button>';
    const b = document.getElementById('b')!;
    b.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
    expect(b.dataset.pressed).toBe('');
    document.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    expect(b.dataset.pressed).toBeUndefined();
    b.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }));
    expect(b.dataset.pressed).toBe('');
    b.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'Enter' }));
    expect(b.dataset.pressed).toBeUndefined();
  });

  it('says how the last press came, so focus moved by code after a tap draws no ring', () => {
    installPressFeedback(document);
    document.body.innerHTML = '<button id="b">Open pages</button>';
    document.getElementById('b')!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
    expect(document.documentElement.dataset.modality).toBe('pointer');
    document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Shift' }));
    expect(document.documentElement.dataset.modality).toBe('pointer');
    document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Tab' }));
    expect(document.documentElement.dataset.modality).toBe('keyboard');
    const css = readFileSync(join(__dirname, '../styles.css'), 'utf8');
    expect(css).toMatch(/:root\[data-modality='pointer'\] :focus-visible \{ --tw-ring-shadow: 0 0 #0000 !important;/);
    expect(css).toContain(":root:not([data-modality='pointer']) :is(.ui-row-focus:has([data-row-press]:focus-visible), .ui-row-focus[data-row-press]:focus-visible)");
  });
});

describe('a field\'s focus bar', () => {
  const field = () => {
    const el = document.createElement('input');
    el.dataset.slot = 'input';
    el.getBoundingClientRect = () => ({ left: 100, width: 200, top: 0, height: 32, right: 300, bottom: 32, x: 100, y: 0, toJSON: () => ({}) }) as DOMRect;
    document.body.append(el);
    return el;
  };

  it('grows from where the field was pressed, across: the x only', () => {
    installPressFeedback();
    const el = field();
    // jsdom has no PointerEvent: a MouseEvent of that type carries the same x.
    el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 150, clientY: 999 }));
    expect(el.style.getPropertyValue('--bar-x')).toBe('25.0%');
    el.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    // the focus that follows the press keeps where it was pressed
    expect(el.style.getPropertyValue('--bar-x')).toBe('25.0%');
  });

  it('from the keyboard, grows from the centre', () => {
    installPressFeedback();
    const el = field();
    el.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(el.style.getPropertyValue('--bar-x')).toBe('50.0%');
  });

  it('a press past either end grows from that end', () => {
    const el = field();
    barFrom(el, 40);
    expect(el.style.getPropertyValue('--bar-x')).toBe('0.0%');
    barFrom(el, 900);
    expect(el.style.getPropertyValue('--bar-x')).toBe('100.0%');
  });
});

describe('a pressed button', () => {
  const css = readFileSync(join(__dirname, '../styles.css'), 'utf8');
  it('neither grows nor shrinks: its content dims, nothing scales, its outline stays 1px', () => {
    expect(css).toContain("[data-slot='button'][data-pressed] > [data-slot='button-content'] { opacity: .8; }");
    expect(css).not.toMatch(/\[data-slot='button'\][^{]*data-pressed\][^{]*\{[^}]*scale:/);
    expect(css).not.toMatch(/data-pressed\][^{]*\{[^}]*inset 0 0 0 2px/);
    const pressed = css.match(/\[data-slot='button'\]:not\(\[data-variant='ghost'\], \[data-variant='link'\], \[data-variant='outline'\]\)\[data-pressed\] \{ box-shadow: ([^;]+);/)!;
    expect(pressed[1]).toBe('inset 0 0 0 1px var(--press-edge)');
    expect(css).toContain("[data-slot='button'][data-variant='outline'][data-pressed] { border-color: var(--press-edge); }");
  });
  it('its outline takes more contrast and colour: its fill darker and more saturated; an outline one its label\'s colour', () => {
    expect(css).toContain('--press-edge: oklch(from var(--press-fill) calc(l * 0.62) calc(c * 1.6) h);');
    expect(css).toContain("[data-slot='button'][data-variant='default'] { --press-edge: var(--primary-press); }");
    expect(css).toContain("[data-slot='button'][data-variant='outline'] { --press-edge: color-mix(in oklch, currentColor 70%, transparent); }");
  });
});
