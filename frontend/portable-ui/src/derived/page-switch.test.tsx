import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { PageSwitch } from './page-switch';

afterEach(cleanup);

describe('PageSwitch', () => {
  it('brings a new page in with a 100 ms fade and no lift, and none with reduced motion', () => {
    const { rerender } = render(<PageSwitch value="general"><p>General</p></PageSwitch>);
    const first = screen.getByText('General').parentElement!;
    rerender(<PageSwitch value="danger"><p>Danger</p></PageSwitch>);
    const page = screen.getByText('Danger').parentElement!;
    expect(page).not.toBe(first);
    expect(screen.queryByText('General')).toBeNull();
    expect(page.className).toContain('duration-100');
    expect(page.className).not.toMatch(/slide-in/);
    expect(page.className).toContain('motion-reduce:animate-none');
  });
});
