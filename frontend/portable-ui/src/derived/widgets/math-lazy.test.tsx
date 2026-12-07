// KaTeX is fetched when a formula is first drawn: the formula shows as its source until then, then typeset.
import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MathBlock } from './blocks';

describe('MathBlock', () => {
  it('shows the source until KaTeX arrives, then the typeset formula', async () => {
    const { container } = render(<MathBlock latex="a^2+b^2=c^2" />);
    const pending = container.querySelector('[data-slot=math][data-pending]');
    if (pending) expect(screen.getByText('a^2+b^2=c^2')).toBeTruthy();
    await waitFor(() => expect(container.querySelector('[data-slot=math] .katex')).toBeTruthy());
    expect(container.querySelector('[data-pending]')).toBeNull();
  });
});
