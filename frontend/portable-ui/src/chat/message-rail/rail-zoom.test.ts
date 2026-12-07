// The rail's opening (rail-zoom.ts): what it starts it can take back, so a second opening (React mounts a layout effect twice under StrictMode)
// reads each circle as it is drawn, not mid-morph as the tick it was, and so morphs tick to circle rather than tick to tick.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openPane } from './rail-zoom';

afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('opening the rail', () => {
  it('returns a way to take back every animation it started, so it can run again from the rest state', () => {
    document.body.innerHTML = `
      <div id="rail"><div data-rail-scroll-arrows></div><div data-rail-ticks><div data-rail-stack><span data-rail-tick data-rail-msg-id="m1"></span><span data-rail-tick data-rail-msg-id="m2"></span></div></div></div>
      <div id="band"></div><div id="card"></div>
      <div id="rows">
        <div data-rail-row-slot="0" data-rail-at="0"><div data-rail-row="m1"><span data-rail-row-tick data-rail-rest-w="12"></span><span data-rail-row-text></span></div></div>
        <div data-rail-row-slot="1" data-rail-at="1"><div data-rail-row="m2"><span data-rail-row-tick data-rail-rest-w="8"></span><span data-rail-row-text></span></div></div>
      </div>`;
    const cancel = vi.fn();
    const animate = vi.fn(() => ({ cancel }) as unknown as Animation);
    Element.prototype.animate = animate;
    vi.stubGlobal('CSS', { escape: (s: string) => s });
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(6);
    const undo = openPane({ rowsId: 'rows', cardId: 'card', railId: 'rail', anchorSlot: 0, pitch: 6, cardFrom: { top: 0, bottom: 0, left: 0 }, dotColumn: 10, bandId: 'band' });
    expect(animate.mock.calls.length).toBeGreaterThan(0);
    // the arrows come in with the rows' text, not at full strength over a card still growing out of the rail
    expect(animate.mock.contexts.some((el) => (el as unknown as HTMLElement).hasAttribute?.('data-rail-scroll-arrows'))).toBe(true);
    expect(cancel).not.toHaveBeenCalled();
    undo();
    expect(cancel).toHaveBeenCalledTimes(animate.mock.calls.length);
  });
  it("a to-or-from shaft morphs from the tick's own end, so its chevron does not shift as the morph lands; a dot from its column's middle (2 Dec 2026)", () => {
    document.body.innerHTML = `
      <div id="rail"><div data-rail-ticks><div data-rail-stack><span data-rail-tick data-rail-msg-id="m1"></span><span data-rail-tick data-rail-msg-id="m2"></span></div></div></div>
      <div id="band"></div><div id="card"></div>
      <div id="rows">
        <div data-rail-row-slot="0" data-rail-at="0"><div data-rail-row="m1"><span data-rail-row-tick data-rail-rest-w="14" data-rail-row-head="to" style="right: 20px; top: 13px"></span><span data-rail-row-text></span></div></div>
        <div data-rail-row-slot="1" data-rail-at="1"><div data-rail-row="m2"><span data-rail-row-tick data-rail-rest-w="8" style="right: 22px; top: 10px"></span><span data-rail-row-text></span></div></div>
      </div>`;
    const animate = vi.fn((..._: unknown[]) => ({ cancel() {} }) as unknown as Animation);
    Element.prototype.animate = animate as unknown as typeof Element.prototype.animate;
    vi.stubGlobal('CSS', { escape: (s: string) => s });
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) { return this.dataset.railRowHead ? 7 : 6; });
    openPane({ rowsId: 'rows', cardId: 'card', railId: 'rail', anchorSlot: 0, pitch: 6, cardFrom: { top: 0, bottom: 0, left: 0 }, dotColumn: 10, bandId: 'band' });
    const firstFrame = (el: Element) => (animate.mock.calls[animate.mock.contexts.indexOf(el as never)]?.[0] as Keyframe[] | undefined)?.[0];
    const [shaft, dot] = [...document.querySelectorAll('[data-rail-row-tick]')];
    expect(firstFrame(shaft)?.right).toBe('20px');
    expect(firstFrame(dot)?.right).toBe('20px');
  });
});
