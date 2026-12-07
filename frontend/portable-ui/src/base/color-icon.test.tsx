// ColorIcon (flat icons in their own tone) and StateWord (a state's icon and word in its tone): what each names, and that colour is never
// the only thing that says a state.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { COLOR_ICON_NAMES, ColorIcon, colorIconOf } from './color-icon';
import { StateWord } from '../chat/state-word';

afterEach(cleanup);

describe('ColorIcon', () => {
  it('a thing is a grey line; a state is flat in its tone, filled lightly with it; decoration unless it has a label', () => {
    const { container } = render(<><ColorIcon name="tests" /><ColorIcon name="failed" /></>);
    const [thing, state] = container.querySelectorAll('svg');
    expect(thing.getAttribute('aria-hidden')).toBe('true');
    expect(thing.getAttribute('class')).toContain('text-muted-foreground');
    expect(thing.getAttribute('fill')).toBe('none');
    expect(state.getAttribute('class')).toContain('text-bad');
    expect(state.getAttribute('fill')).toBe('currentColor');
    expect(state.getAttribute('fill-opacity')).toBe('0.16');
    expect(container.querySelector('linearGradient, radialGradient')).toBeNull();
  });
  it('says what it is when it has a label, and takes another tone when asked', () => {
    render(<ColorIcon name="finish-line" label="Finish line set" tone="neutral" />);
    const icon = screen.getByRole('img', { name: 'Finish line set' });
    expect(icon.getAttribute('class')).toContain('text-muted-foreground');
  });
  it('keeps colour for the states alone (30 Nov 2026: "drop the colors from all icons, just stays on some")', () => {
    expect([colorIconOf('ok').tone, colorIconOf('running').tone, colorIconOf('warning').tone, colorIconOf('failed').tone]).toEqual(['ok', 'info', 'warn', 'bad']);
    const states = new Set(['ok', 'running', 'warning', 'failed', 'error', 'due']);
    for (const n of COLOR_ICON_NAMES) if (!states.has(n)) expect(colorIconOf(n).tone, n).toBe('neutral');
  });
});

describe('StateWord', () => {
  it('draws a state in its tone with its icon and its word; a neutral one is grey words alone', () => {
    const { container, rerender } = render(<StateWord tone="bad">Failed</StateWord>);
    const word = container.querySelector('[data-slot=state-word]')!;
    expect(word.className).toContain('text-bad');
    expect(word.querySelector('[data-icon=failed]')).toBeTruthy();
    expect(word.textContent).toBe('Failed');
    rerender(<StateWord tone="neutral">Skipped</StateWord>);
    expect(container.querySelector('[data-slot=state-word]')!.className).toContain('text-muted-foreground');
    expect(container.querySelector('[data-icon]')).toBeNull();
  });
});
