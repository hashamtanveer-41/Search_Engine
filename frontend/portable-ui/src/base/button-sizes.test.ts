import { describe, expect, it } from 'vitest';
import { buttonVariants } from './button';

// A finger's 44 px on a touch screen (a tap-target audit on a phone).
describe('button sizes on a touch screen', () => {
  it.each(['default', 'sm', 'lg'] as const)('%s is at least 44 px tall, and grows with what is in it', (size) => {
    const classes = buttonVariants({ size });
    expect(classes).toContain('pointer-coarse:min-h-11');
    // A fixed 44 px would beat a button's own `h-auto` (a notification's lines spilled out of it).
    expect(classes).not.toMatch(/pointer-coarse:h-11\b/);
  });
  it.each(['icon', 'icon-sm', 'icon-lg'] as const)('%s is 44 px square', (size) => {
    expect(buttonVariants({ size })).toContain('pointer-coarse:size-11');
  });
  it.each(['icon', 'icon-sm', 'icon-lg'] as const)('%s fills itself with a 20 px icon', (size) => {
    expect(buttonVariants({ size })).toContain("pointer-coarse:[&_svg:not([class*='size-'])]:size-5");
  });
  it.each(['default', 'sm', 'lg'] as const)('%s has an 18 px icon beside its label', (size) => {
    expect(buttonVariants({ size })).toContain("pointer-coarse:[&_svg:not([class*='size-'])]:size-[18px]");
  });
  it.each(['xs', 'icon-xs'] as const)('%s keeps its look, with a 44 px hit area round it', (size) => {
    const classes = buttonVariants({ size });
    expect(classes).toContain('pointer-coarse:after:absolute');
    expect(classes).toContain('pointer-coarse:after:-inset-2.5');
  });
});

// shadcn's sizes and spacing (the pack came in a step smaller).
describe('button sizes as the shadcn template has them', () => {
  it('sm is 32 px tall with 12 px sides, and a direct icon gives 10 px', () => {
    const classes = buttonVariants({ size: 'sm' });
    expect(classes).toContain('h-8');
    expect(classes).toContain('px-3');
    expect(classes).toContain('has-[>[data-slot=button-content]>:is(svg,[data-slot=button-icon],[data-slot=spinner])]:px-2.5');
  });
  it('default is 36 px tall with 16 px sides, and a direct icon gives 12 px', () => {
    const classes = buttonVariants({ size: 'default' });
    expect(classes).toContain('h-9');
    expect(classes).toContain('px-4');
    expect(classes).toContain('has-[>[data-slot=button-content]>:is(svg,[data-slot=button-icon],[data-slot=spinner])]:px-3');
  });
  it('lg is 40 px tall with 24 px sides, and a direct icon gives 16 px', () => {
    const classes = buttonVariants({ size: 'lg' });
    expect(classes).toContain('h-10');
    expect(classes).toContain('px-6');
    expect(classes).toContain('has-[>[data-slot=button-content]>:is(svg,[data-slot=button-icon],[data-slot=spinner])]:px-4');
  });
  it('the icon sizes are 36, 32 and 40 px square', () => {
    expect(buttonVariants({ size: 'icon' })).toContain('size-9');
    expect(buttonVariants({ size: 'icon-sm' })).toContain('size-8');
    expect(buttonVariants({ size: 'icon-lg' })).toContain('size-10');
  });
  it('the label is medium weight, and only a direct icon gets the icon padding (not one in a badge)', () => {
    const classes = buttonVariants({});
    expect(classes).toContain('font-medium');
    expect(classes).not.toContain('font-semibold');
    expect(classes).not.toMatch(/(^|\s)has-\[svg\]/);
  });
});
