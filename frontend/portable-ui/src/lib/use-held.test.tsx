// useHeld: a dialog opened by a nullable value keeps drawing its last words while it closes.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, renderHook, screen } from '@testing-library/react';
import { Dialog, DialogContent, DialogTitle } from '../base/dialog';
import { useHeld } from './use-held';

afterEach(cleanup);

describe('useHeld', () => {
  it('returns the value while it is set, and the last one once it is null', () => {
    const { result, rerender } = renderHook(({ value }: { value: string | null }) => useHeld(value), { initialProps: { value: 'Leave Acme?' as string | null } });
    expect(result.current).toBe('Leave Acme?');
    rerender({ value: null });
    expect(result.current).toBe('Leave Acme?');
    rerender({ value: 'Remove Beta?' });
    expect(result.current).toBe('Remove Beta?');
  });

  it('returns null until a value has been set', () => {
    const { result } = renderHook(() => useHeld<string | null>(null));
    expect(result.current).toBeNull();
  });

  it('a dialog closed by a null value keeps its title while it closes, not blank or "undefined"', () => {
    function Probe({ value }: { value: { name: string } | null }) {
      const held = useHeld(value);
      return (
        <Dialog open={!!value}>
          <DialogContent showCloseButton={false}>
            <DialogTitle>{`Leave ${held?.name}?`}</DialogTitle>
          </DialogContent>
        </Dialog>
      );
    }
    const { rerender } = render(<Probe value={{ name: 'Acme' }} />);
    expect(screen.getByRole('heading').textContent).toBe('Leave Acme?');
    rerender(<Probe value={null} />);
    // While it closes (still drawn, its presence not yet ended) its title reads the last words, never blank or "undefined"
    const title = screen.getByRole('heading');
    expect(title.textContent).toBe('Leave Acme?');
    expect(document.body.textContent).not.toContain('undefined');
  });
});
