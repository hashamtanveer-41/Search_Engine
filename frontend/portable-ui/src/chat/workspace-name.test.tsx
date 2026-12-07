import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { WorkspaceName } from './workspace-name';

describe('WorkspaceName', () => {
  it('draws the agent\'s mark, then the name', () => {
    const { container } = render(<WorkspaceName name="Planner" agent="codex" mark={<svg data-testid="logo" />} />);
    const row = container.querySelector('[data-slot=workspace-name]')!;
    expect(row.getAttribute('data-agent')).toBe('codex');
    expect(row.querySelector('[data-slot=workspace-name-mark] [data-testid=logo]')).not.toBeNull();
    expect(row.textContent).toBe('Planner');
  });

  it('draws the neutral agent icon when no mark is given', () => {
    const { container } = render(<WorkspaceName name="Docs" />);
    expect(container.querySelector('[data-slot=workspace-name-mark] svg')).not.toBeNull();
    expect(container.querySelector('[data-slot=workspace-name]')!.hasAttribute('data-agent')).toBe(false);
  });

  it('its name is what a screen reader hears, and it truncates rather than wrapping', () => {
    const { container } = render(<WorkspaceName name="A very long workspace name" agent="claude" className="max-w-40" />);
    expect(screen.getByText('A very long workspace name').className).toContain('truncate');
    expect(container.querySelector('[data-slot=workspace-name]')!.className).toContain('min-w-0');
    expect(container.querySelector('[data-slot=workspace-name-mark]')!.getAttribute('aria-hidden')).toBe('true');
  });
});
