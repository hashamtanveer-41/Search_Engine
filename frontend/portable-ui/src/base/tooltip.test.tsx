// Tooltip on focus (3 Dec 2026: "sometimes when a popup is opened, it shows a tooltip of some element"): it opens when
// a key moved the focus onto its trigger, never when an overlay put the focus there by itself, opening or closing; pointing still opens it.
import { afterEach, describe, expect, it } from 'vitest';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './tooltip';
import { Dialog, DialogContent, DialogTitle } from './dialog';
import { Popover, PopoverContent, PopoverTrigger } from './popover';
import { Timestamp } from '../derived/timestamp';

afterEach(cleanup);

const settle = () => new Promise((r) => setTimeout(r, 80));
// a key that moved the focus counts for a moment (100 ms): the tests that want none wait that out first
const noKeyJustNow = () => new Promise((r) => setTimeout(r, 150));
const Tip = ({ label, tip }: { label: string; tip: string }) => (
  <Tooltip>
    <TooltipTrigger asChild><button type="button">{label}</button></TooltipTrigger>
    <TooltipContent>{tip}</TooltipContent>
  </Tooltip>
);

function Opener() {
  const [open, setOpen] = useState(false);
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild><button type="button" onClick={() => setOpen(true)}>Details</button></TooltipTrigger>
        <TooltipContent>Details of Staging</TooltipContent>
      </Tooltip>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>Staging</DialogTitle>
          {/* the first thing in it that takes the focus carries a tooltip, as the deploy's time does */}
          <Tip label="49 min. ago" tip="Dec 3, 2026, 06:55 PM" />
        </DialogContent>
      </Dialog>
    </TooltipProvider>
  );
}

describe('Tooltip, on focus', () => {
  it('a dialog opening puts the focus on its first control, and that control\'s tooltip stays shut', async () => {
    render(<Opener />);
    await noKeyJustNow();
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    await waitFor(() => expect(document.activeElement?.textContent).toBe('49 min. ago'));
    await settle();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('Tab onto it opens its tooltip', async () => {
    render(<TooltipProvider><button type="button">Before</button><Tip label="49 min. ago" tip="Dec 3, 2026, 06:55 PM" /></TooltipProvider>);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Before' }), { key: 'Tab' });
    screen.getByRole('button', { name: '49 min. ago' }).focus();
    expect((await screen.findByRole('tooltip')).textContent).toBe('Dec 3, 2026, 06:55 PM');
  });

  it('a focus no key moved (a script\'s) opens nothing, also a while after a key that does not move the focus', async () => {
    render(<TooltipProvider><Tip label="49 min. ago" tip="Dec 3, 2026, 06:55 PM" /></TooltipProvider>);
    await noKeyJustNow();
    fireEvent.keyDown(document.body, { key: 'Enter' });
    screen.getByRole('button', { name: '49 min. ago' }).focus();
    await settle();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('pointing at it still opens it', async () => {
    render(<TooltipProvider><Tip label="49 min. ago" tip="Dec 3, 2026, 06:55 PM" /></TooltipProvider>);
    fireEvent.pointerMove(screen.getByRole('button', { name: '49 min. ago' }), { pointerType: 'mouse' });
    expect((await screen.findByRole('tooltip')).textContent).toBe('Dec 3, 2026, 06:55 PM');
  });

  it('a popover opening on a control with a tooltip, and closing back onto its trigger, opens no tooltip either', async () => {
    render(
      <TooltipProvider>
        <Popover>
          <Tooltip>
            <TooltipTrigger asChild><PopoverTrigger asChild><button type="button">Filters</button></PopoverTrigger></TooltipTrigger>
            <TooltipContent>Filter the list</TooltipContent>
          </Tooltip>
          <PopoverContent><Tip label="Clear" tip="Clear every filter" /></PopoverContent>
        </Popover>
      </TooltipProvider>,
    );
    await noKeyJustNow();
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    await waitFor(() => expect(document.activeElement?.textContent).toBe('Clear'));
    await settle();
    expect(screen.queryByRole('tooltip')).toBeNull();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await waitFor(() => expect(document.activeElement?.textContent).toBe('Filters'));
    await settle();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('a time is kept on one line, so its tooltip sits on it, not between two lines', () => {
    render(<TooltipProvider><Timestamp value={Date.now() - 49 * 60_000} /></TooltipProvider>);
    expect(document.querySelector('[data-slot=timestamp]')!.className.split(/\s+/)).toContain('whitespace-nowrap');
  });
});
