// Fold: the accordion with one item and a trigger of your own. Its panel is the accordion's (same slots, so the same spring), drawn
// from the first opening on and kept while it closes; open or closed by itself or by its owner.
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Fold, FoldContent, FoldTrigger, inClosedFold } from './fold';

afterEach(cleanup);

describe('Fold', () => {
  it('opens on its trigger, wires aria-expanded (and aria-controls while open), and draws its panel only once opened', () => {
    render(<Fold><FoldTrigger><button type="button">Details</button></FoldTrigger><FoldContent className="pt-2">The whole log</FoldContent></Fold>);
    const trigger = screen.getByRole('button', { name: 'Details' });
    const panel = document.querySelector<HTMLElement>('[data-slot=accordion-content]')!;
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(panel.dataset.state).toBe('closed');
    expect(screen.queryByText('The whole log')).toBeNull();
    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(trigger.getAttribute('aria-controls')).toBe(panel.id);
    expect(panel.dataset.state).toBe('open');
    expect(document.querySelector('[data-slot=accordion-body]')!.className).toBe('pt-2');
    // closed again, what it holds stays, to shrink away
    fireEvent.click(trigger);
    expect(panel.dataset.state).toBe('closed');
    expect(inClosedFold(screen.getByText('The whole log'))).toBe(true);
    expect(inClosedFold(trigger)).toBe(false);
  });

  it('follows its owner when controlled, and hands out each press', () => {
    const onOpenChange = vi.fn();
    const Owned = () => {
      const [open, setOpen] = React.useState(true);
      return <Fold open={open} onOpenChange={(o) => { onOpenChange(o); setOpen(o); }}><FoldTrigger><button type="button">Output</button></FoldTrigger><FoldContent>Lines</FoldContent></Fold>;
    };
    render(<Owned />);
    expect(screen.getByText('Lines')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Output' }));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(document.querySelector<HTMLElement>('[data-slot=accordion-content]')!.dataset.state).toBe('closed');
  });

  it('draws no box of its own, or puts itself on your element', () => {
    const { rerender } = render(<Fold><FoldTrigger><button type="button">A</button></FoldTrigger><FoldContent>x</FoldContent></Fold>);
    expect(document.querySelector('[data-slot=fold]')!.className).toBe('contents');
    rerender(<ul><Fold asChild><li className="row"><FoldTrigger><button type="button">A</button></FoldTrigger><FoldContent>x</FoldContent></li></Fold></ul>);
    const li = document.querySelector('li')!;
    expect(li.dataset.slot).toBe('fold');
    expect(li.className).toBe('row');
  });

  it('a disabled Fold does not open', () => {
    render(<Fold disabled><FoldTrigger><button type="button">A</button></FoldTrigger><FoldContent>x</FoldContent></Fold>);
    fireEvent.click(screen.getByRole('button', { name: 'A' }));
    expect(screen.queryByText('x')).toBeNull();
  });

  it('the panel gives its children no padding: its body holds only what the caller passes, and a trigger\'s hover never runs into it unless they add their own', () => {
    render(<Fold defaultOpen><FoldTrigger><button type="button">Runs</button></FoldTrigger><FoldContent>Run 1</FoldContent></Fold>);
    const body = document.querySelector('[data-slot=accordion-body]')!;
    expect(body.className).not.toMatch(/\bp[lrtb]?-/);
    expect(body.className).not.toMatch(/\bm[lrtb]?-/);
  });

  it('takes the gap of the grid it stands in inside itself, so a closed panel adds no space and an open one the gap only', () => {
    // jsdom lays nothing out: the grid's style is given as a browser would compute it
    const real = window.getComputedStyle;
    const spy = vi.spyOn(window, 'getComputedStyle').mockImplementation((el) =>
      (el as HTMLElement).dataset?.grid ? ({ display: 'grid', rowGap: '12px', flexDirection: 'row' } as CSSStyleDeclaration)
        : (el as HTMLElement).dataset?.slot === 'fold' ? ({ display: 'contents' } as CSSStyleDeclaration) : real(el));
    render(
      <div data-grid="12">
        <p>A row</p>
        <Fold><FoldTrigger><button type="button">More</button></FoldTrigger><FoldContent>Hidden</FoldContent></Fold>
      </div>,
    );
    const panel = document.querySelector<HTMLElement>('[data-slot=accordion-content]')!;
    expect(panel.style.marginTop).toBe('-12px');
    expect(document.querySelector<HTMLElement>('[data-slot=fold-gap]')!.style.height).toBe('12px');
    spy.mockRestore();
  });
});
