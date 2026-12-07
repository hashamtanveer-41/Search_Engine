// Key caps are drawn only for a keyboard: on a phone or under a finger, Kbd and KbdGroup (and so Keys) hide, whatever class a caller adds.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { Kbd, KbdGroup, KbdMouse } from './kbd';

afterEach(cleanup);

describe('Kbd', () => {
  it('hides on a phone and under a finger', () => {
    const { container } = render(<><Kbd className="inline-flex">K</Kbd><KbdGroup><Kbd>Ctrl</Kbd></KbdGroup><KbdMouse /></>);
    for (const el of container.querySelectorAll('[data-slot^=kbd]')) {
      expect(el.className).toContain('phone:hidden');
      expect(el.className).toContain('pointer-coarse:hidden');
    }
  });
});
