// A checkbox checked in a workspace's own colour (3 Dec 2026: "use the kits checkbox, extend it to support custom
// colors"): a typed `color`, one of the project-* tokens, for the control and for its look alone; without it, the primary as before.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Checkbox, CheckboxMark, CHECKED_IN } from './checkbox';
import { CONTRAST, PROJECT_COLOURS } from '../lib/palette';

afterEach(cleanup);

describe('Checkbox color', () => {
  it('checks in the workspace colour, its tick in on-tone', () => {
    render(<Checkbox aria-label="Planner" color="teal" />);
    const box = screen.getByRole('checkbox', { name: 'Planner' });
    expect(box.getAttribute('data-color')).toBe('teal');
    const cls = box.className.split(' ');
    for (const c of ['data-[state=checked]:bg-project-teal', 'data-[state=checked]:border-project-teal', 'data-[state=checked]:text-on-tone']) expect(cls).toContain(c);
    fireEvent.click(box);
    expect(box.getAttribute('data-state')).toBe('checked');
  });
  it('without a colour it is the primary, as before', () => {
    render(<Checkbox aria-label="Plain" />);
    const box = screen.getByRole('checkbox', { name: 'Plain' });
    expect(box.getAttribute('data-color')).toBeNull();
    expect(box.className).not.toContain('project-');
    expect(box.className).toContain('data-[state=checked]:bg-primary');
  });
  it('CheckboxMark, the look alone, takes the same colour; a right or wrong tone wins over it', () => {
    const { container } = render(<><CheckboxMark checked color="pink" /><CheckboxMark checked tone="ok" color="pink" /></>);
    const [mark, toned] = container.querySelectorAll<HTMLElement>('[data-slot=checkbox]');
    expect(mark.getAttribute('data-state')).toBe('checked');
    expect(mark.className).toContain('data-[state=checked]:bg-project-pink');
    expect(toned.className).not.toContain('project-pink');
  });
  it('every workspace colour has its classes, and a contrast rule for the tick on it', () => {
    for (const c of PROJECT_COLOURS) {
      expect(CHECKED_IN[c]).toContain(`data-[state=checked]:bg-project-${c}`);
      expect(CONTRAST.some((r) => r.over === 'on-tone' && r.on.includes(`project-${c}`) && r.min >= 3)).toBe(true);
    }
  });
});
