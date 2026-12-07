import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Sheet, SheetContent, SheetTitle } from './sheet';
import { Dialog, DialogContent, DialogTitle } from './dialog';

// "Remove animations" on a phone is prefers-reduced-motion: the springs jump in one step.
const realMatchMedia = window.matchMedia;
beforeEach(() => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes('reduce'), media: query, onchange: null,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => { cleanup(); window.matchMedia = realMatchMedia; });

function Nav() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Open navigation</button>
      <Sheet open={open} onOpenChange={setOpen}><SheetContent side="left"><SheetTitle>Navigation</SheetTitle></SheetContent></Sheet>
    </>
  );
}

describe('with reduced motion', () => {
  it('a sheet opened from the left is on screen, not just its backdrop', async () => {
    render(<Nav />);
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }));
    const content = await screen.findByRole('dialog');
    await waitFor(() => expect(content.style.translate).toMatch(/^-?0(\.0+)?% 0$/));
    expect(document.querySelector<HTMLElement>('[data-slot="sheet-overlay"]')!.style.opacity).toBe('1');
  });

  it('a dialog is fully shown at once', async () => {
    render(<Dialog open><DialogContent><DialogTitle>New project</DialogTitle></DialogContent></Dialog>);
    const content = await screen.findByRole('dialog');
    await waitFor(() => expect(content.style.opacity).toBe('1'));
    expect(document.querySelector<HTMLElement>('[data-slot="dialog-overlay"]')!.style.opacity).toBe('1');
  });
});

describe('handle', () => {
  beforeEach(() => {
    if (typeof PointerEvent === 'undefined' || !('pointerId' in new PointerEvent('pointerdown'))) {
      vi.stubGlobal('PointerEvent', class extends MouseEvent {
        pointerId: number; pointerType: string;
        constructor(type: string, init: PointerEventInit = {}) { super(type, init); this.pointerId = init.pointerId ?? 0; this.pointerType = init.pointerType ?? 'touch'; }
      });
    }
  });
  afterEach(() => vi.unstubAllGlobals());
  function Pages({ handle, onOpenChange }: { handle?: boolean; onOpenChange?(open: boolean): void }) {
    const [open, setOpen] = useState(true);
    return (
      <Sheet open={open} onOpenChange={(o) => { setOpen(o); onOpenChange?.(o); }}>
        <SheetContent side="bottom" handle={handle}><SheetTitle>Open pages</SheetTitle><ul data-testid="rows"><li>Chat</li><li>Docs</li></ul></SheetContent>
      </Sheet>
    );
  }
  /** A finger pressed on `el`, moved down `by` px and let go. */
  const drag = (el: Element, by: number) => {
    fireEvent.pointerDown(el, { button: 0, pointerId: 1, pointerType: 'touch', clientX: 100, clientY: 100 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 100, clientY: 110 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 100, clientY: 100 + by });
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 100, clientY: 100 + by });
  };
  const content = () => document.querySelector<HTMLElement>('[data-slot=sheet-content]')!;

  it('off (the default): no grab bar, and the whole sheet drags', async () => {
    const onOpenChange = vi.fn();
    render(<Pages onOpenChange={onOpenChange} />);
    expect(document.querySelector('[data-slot=sheet-handle]')).toBeNull();
    expect(content().className).toContain('touch-pan-x');
    drag(screen.getByTestId('rows'), 600);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it('on: a grab bar over its top edge, the one place it drags from; its body is left to scroll by touch', () => {
    const onOpenChange = vi.fn();
    render(<Pages handle onOpenChange={onOpenChange} />);
    const bar = document.querySelector<HTMLElement>('[data-slot=sheet-handle]')!;
    expect(bar).not.toBeNull();
    expect(bar.className).toMatch(/absolute inset-x-12 h-6 top-0/);
    expect(bar.className).toContain('touch-none');
    expect(content().className).not.toMatch(/touch-(pan|none)/);
    drag(screen.getByTestId('rows'), 600);
    expect(onOpenChange).not.toHaveBeenCalled();
    drag(bar, 600);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it('on: a press outside it closes it', async () => {
    vi.unstubAllGlobals(); // jsdom's own pointer events, as Radix reads them
    const onOpenChange = vi.fn();
    render(<Pages handle onOpenChange={onOpenChange} />);
    await new Promise((r) => setTimeout(r, 10));
    fireEvent.pointerDown(document.querySelector('[data-slot=sheet-overlay]')!, { button: 0, pointerId: 2, pointerType: 'mouse' });
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });
});
