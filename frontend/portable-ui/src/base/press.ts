// Press feedback, for every button variant (0.13). While one is held down (pointer, or Enter/Space),
// its label (text and icons) sinks a little and a 2px edge is drawn inside it, its own fill darkened
// (an outline button's border thickens inward, in its label's colour);
// a ghost button takes a fill where its hover fill was; a link only dims. All go back when
// released. They are box-shadow and scale, so nothing re-lays out or moves, and transitions, so a
// quick tap shows a little of them and a long press all of them (styles.css, "Press").
// It also sets where a field's focus bar grows from: the text cursor's x (see caretX, barFrom), and how the last press came (data-modality:
// focus moved by code after a tap draws no ring).
// Call `installPressFeedback()` once, at start-up.
const PRESSABLE = '[data-slot="button"]';

/** The pressable button an event reached; null when it was not one. */
export function pressTarget(target: EventTarget | null): HTMLElement | null {
  const el = target instanceof Element ? target.closest<HTMLElement>(PRESSABLE) : null;
  return el && !el.matches(':disabled, [aria-disabled="true"], [data-disabled]') ? el : null;
}

/** Holds `el` pressed. */
export function pressDown(el: HTMLElement) {
  el.dataset.pressed = '';
}

export function pressUp(el: HTMLElement) {
  delete el.dataset.pressed;
}

let installed = false;
export function installPressFeedback(doc: Document = document) {
  if (installed) return;
  installed = true;
  // How the last press came: 'pointer' after a mouse or a finger, 'keyboard' after a key, on <html> as data-modality, so focus
  // that code moves after a tap draws no ring (styles.css, "Focus"); Tab after it brings the rings back.
  const root = doc.documentElement;
  doc.addEventListener('pointerdown', () => { root.dataset.modality = 'pointer'; }, true);
  doc.addEventListener('keydown', (e) => { if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) root.dataset.modality = 'keyboard'; }, true);
  let held: HTMLElement | null = null;
  const release = () => { if (held) pressUp(held); held = null; };
  doc.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const el = pressTarget(e.target);
    if (!el) return;
    release();
    held = el;
    pressDown(el);
  }, true);
  doc.addEventListener('pointerup', release, true);
  doc.addEventListener('pointercancel', release, true);
  doc.defaultView?.addEventListener('blur', release);
  doc.addEventListener('keydown', (e) => {
    if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat) return;
    const el = pressTarget(e.target);
    if (!el) return;
    release();
    held = el;
    pressDown(el);
  }, true);
  doc.addEventListener('keyup', (e) => { if (e.key === 'Enter' || e.key === ' ') release(); }, true);
  // A field's focus bar (styles.css, "Fields") grows from where the text cursor lands, across: on a
  // press, from the press's x at once, then (a frame on, when the browser has placed the cursor) from
  // the cursor's; from the keyboard, from the cursor's, or the centre when it has none.
  let pointed: Element | null = null;
  const toCaret = (field: HTMLElement) => {
    const raf = doc.defaultView?.requestAnimationFrame;
    raf?.(() => { const x = caretX(field); if (x !== null) barFrom(field, x); });
  };
  doc.addEventListener('pointerdown', (e) => {
    const field = fieldTarget(e.target);
    pointed = field;
    if (field) { barFrom(field, e.clientX); toCaret(field); }
  }, true);
  doc.addEventListener('focusin', (e) => {
    const field = fieldTarget(e.target);
    if (field && field !== pointed) { barFrom(field, null); toCaret(field); }
    pointed = null;
  }, true);
}

const TEXT_TYPES = new Set(['text', 'search', 'email', 'url', 'tel', 'password']);
let measure: CanvasRenderingContext2D | null | undefined;

/** Where a one-line field's text cursor is, across the page (the end of a selection the way it was
 *  made); null for a field that has none (a select, a textarea's lines, a number), or no way to
 *  measure (no canvas). */
export function caretX(field: HTMLElement): number | null {
  if (!(field instanceof HTMLInputElement) || !TEXT_TYPES.has(field.type) || field.selectionStart === null) return null;
  // (jsdom, the tests' page, has no canvas to measure with: it says so on every try.)
  if (measure === undefined) { try { measure = /jsdom/.test(navigator.userAgent) ? null : field.ownerDocument.createElement('canvas').getContext('2d'); } catch { measure = null; } }
  if (!measure) return null;
  const at = field.selectionDirection === 'backward' ? field.selectionStart : (field.selectionEnd ?? field.selectionStart);
  const before = field.type === 'password' ? '•'.repeat(at) : field.value.slice(0, at);
  const cs = getComputedStyle(field);
  measure.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const r = field.getBoundingClientRect();
  return r.left + field.clientLeft + (parseFloat(cs.paddingLeft) || 0) + measure.measureText(before).width - field.scrollLeft;
}

const FIELD = '[data-slot="input"], [data-slot="textarea"], [data-slot="select-trigger"]';
function fieldTarget(target: EventTarget | null): HTMLElement | null {
  return target instanceof Element ? target.closest<HTMLElement>(FIELD) : null;
}

/** Sets where `field`'s focus bar grows from: `x` (a pointer's, on the page), or its centre. */
export function barFrom(field: HTMLElement, x: number | null) {
  const r = field.getBoundingClientRect();
  const at = x === null || r.width <= 0 ? 50 : Math.max(0, Math.min(100, ((x - r.left) / r.width) * 100));
  field.style.setProperty('--bar-x', `${at.toFixed(1)}%`);
}
