import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Button, buttonVariants } from '../base/button';
import { Progress } from '../base/progress';
import { TONES, TONE_FILL, TONE_SOFT, TONE_TEXT } from './tone';

// The semantic colours, said the same way by every widget.
describe('tones', () => {
  it('every tone has its text, fill and tinted surface', () => {
    for (const t of TONES) {
      expect(TONE_TEXT[t]).toMatch(/^text-/);
      expect(TONE_FILL[t]).toMatch(/^bg-/);
      expect(TONE_SOFT[t]).toContain('border-');
    }
  });
  it('a quiet button takes its tone; a solid one keeps its own colour', () => {
    expect(buttonVariants({ variant: 'ghost', tone: 'bad' })).toContain('text-bad');
    expect(buttonVariants({ variant: 'outline', tone: 'info' })).toContain('hover:bg-info-soft');
    expect(buttonVariants({ variant: 'default', tone: 'bad' })).not.toContain('text-bad');
  });
  it('warning is a solid button of its own', () => {
    expect(buttonVariants({ variant: 'warning' })).toContain('bg-warn');
  });
  it('a button says its tone, and not the default', () => {
    render(<><Button variant="ghost" tone="bad">Delete</Button><Button>Save</Button></>);
    expect(screen.getByText('Delete').closest('button')!.getAttribute('data-tone')).toBe('bad');
    expect(screen.getByText('Save').closest('button')!.hasAttribute('data-tone')).toBe(false);
  });
  it('a progress bar is drawn in its tone', () => {
    render(<Progress value={92} tone="warn" aria-label="Quota" />);
    const bar = screen.getByRole('progressbar', { name: 'Quota' });
    expect(bar.getAttribute('data-tone')).toBe('warn');
    expect(bar.className).toContain('bg-warn-line');
    expect(bar.querySelector('[data-slot=progress-indicator]')!.className).toContain('bg-warn');
  });
});
