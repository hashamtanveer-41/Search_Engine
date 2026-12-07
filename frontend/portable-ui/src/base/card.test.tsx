// The card's surface: it sets the card's height once (fills its cell, a column), says its tone, edge and tint, and goes on your element.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { CardBase } from './card';

afterEach(cleanup);

const base = () => document.querySelector<HTMLElement>('[data-slot=card-base]')!;

describe('CardBase', () => {
  it('fills the cell it is put in, as a column, so cards side by side are one height', () => {
    render(<CardBase>Planner</CardBase>);
    const classes = base().className.split(/\s+/);
    // a grid's cell stretches it; it takes a wrapper's full height only as its only child, so a card under a row of other things in
    // a box (the lesson list under its marks) never runs past that box's bottom
    expect(classes).toEqual(expect.arrayContaining(['flex', 'only:h-full', 'flex-col', 'min-w-0', 'bg-card', 'p-4']));
    expect(classes).not.toContain('h-full');
    expect(base().dataset.tone).toBe('plain');
  });

  it('each tone, a state’s side edge and soft tint, and a hover only when pressed as a whole', () => {
    const { rerender } = render(<CardBase tone="dashed" edge="bad">x</CardBase>);
    expect(base().className).toContain('border-dashed');
    expect(base().className).toContain('border-s-bad');
    expect(base().dataset.edge).toBe('bad');
    expect(base().className).not.toContain('hover:bg-accent');
    rerender(<CardBase tint="ok" interactive pad="none">x</CardBase>);
    expect(base().className).toContain('bg-ok-soft');
    expect(base().className).toContain('hover:bg-accent');
    // the hover changes the inside only: a state's edge or tint keeps its colour
    expect(base().className).not.toContain('hover:border');
    expect(base().className).not.toContain('p-4');
    rerender(<CardBase tone="quiet">x</CardBase>);
    expect(base().className).toContain('bg-muted');
  });

  it('goes on your own element with asChild', () => {
    render(<ul><CardBase asChild edge="warn"><li>Release 0.6</li></CardBase></ul>);
    expect(base().tagName).toBe('LI');
    expect(base().className.split(/\s+/)).toContain('only:h-full');
  });
});
