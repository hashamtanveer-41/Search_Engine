import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CircleSlash } from 'lucide-react';
import { StateBadge, StateIcon } from './state-badge';

describe('StateBadge', () => {
  it('draws the icon and the word in the state\'s tone', () => {
    const { container } = render(<StateBadge kind="run" state="failed" />);
    const badge = container.querySelector('[data-slot=state-badge]')!;
    expect(badge.textContent).toBe('Failed');
    expect(badge.getAttribute('data-tone')).toBe('bad');
    expect(badge.className).toContain('text-bad');
    expect(badge.querySelector('svg')).not.toBeNull();
  });

  it('draws the spinner for a state under way, and no pulse', () => {
    const { container } = render(<StateBadge kind="deploy" state="building" />);
    expect(container.querySelector('[data-slot=spinner]')).not.toBeNull();
    expect(container.querySelector('[class*=animate-ping], [class*=animate-pulse]')).toBeNull();
    expect(container.querySelector('[data-slot=state-badge]')!.textContent).toBe('Building');
  });

  it('icon only: the word is its name and its tooltip, and no text is drawn', () => {
    const { container } = render(<StateBadge kind="activity" state="waiting" size="iconOnly" />);
    const badge = container.querySelector('[data-slot=state-badge]')!;
    expect(badge.textContent).toBe('');
    expect(screen.getByRole('img', { name: 'Waiting for you' }).getAttribute('title')).toBe('Waiting for you');
  });

  it('takes the class and the props of its span', () => {
    const { container } = render(<StateBadge kind="check" state="passed" className="text-xs" data-testid="x" />);
    const badge = container.querySelector('[data-slot=state-badge]')!;
    expect(badge.className).toContain('text-xs');
    expect(badge.getAttribute('data-testid')).toBe('x');
  });
});

describe('StateBadge with a look', () => {
  it('draws a widget\'s own state mapped to a look, with words after the state\'s own', () => {
    const { container } = render(<StateBadge look={{ word: 'Not sent', tone: 'neutral', icon: CircleSlash }}>, Murillo said so</StateBadge>);
    const badge = container.querySelector('[data-slot=state-badge]')!;
    expect(badge.textContent).toBe('Not sent, Murillo said so');
    expect(badge.getAttribute('data-tone')).toBe('neutral');
  });

  it('StateIcon draws the spinner for a state under way, else the icon, hidden', () => {
    const { container } = render(<><StateIcon look={{ word: 'Working', tone: 'info', icon: 'spinner' }} /><StateIcon look={{ word: 'Sent', tone: 'ok', icon: CircleSlash }} /></>);
    expect(container.querySelector('[data-slot=spinner]')).not.toBeNull();
    expect(container.querySelector('svg.lucide-circle-slash, svg[aria-hidden]')).not.toBeNull();
  });
});
