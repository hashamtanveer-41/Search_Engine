import { afterEach, describe, expect, it } from 'vitest';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Dialog, DialogContent, DialogTitle } from './dialog';

afterEach(cleanup);

function Opener() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>New project</button>
      <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogTitle>New project</DialogTitle></DialogContent></Dialog>
    </>
  );
}

describe('Dialog', () => {
  it('dims the page behind it once it has opened (the backdrop is driven, not left at 0)', async () => {
    render(<Opener />);
    fireEvent.click(screen.getByRole('button', { name: 'New project' }));
    const content = await screen.findByRole('dialog');
    await waitFor(() => expect(content.style.opacity).toBe('1'), { timeout: 3000 });
    const overlay = document.querySelector<HTMLElement>('[data-slot="dialog-overlay"]')!;
    expect(overlay.style.opacity).toBe('1');
  });
});

describe('Dialog focus', () => {
  function FromAKey() {
    const [open, setOpen] = useState(false);
    // opened from a key on a row, with no DialogTrigger, its first field kept from the focus (as the task's dialog)
    return (
      <>
        <button type="button" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setOpen(true); } }}>A task</button>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}><DialogTitle>A task</DialogTitle><input aria-label="Its title" /></DialogContent>
        </Dialog>
      </>
    );
  }

  it('takes the focus as it opens, even when its first field is kept from it, and gives it back to what had it as it closes', async () => {
    render(<FromAKey />);
    const row = screen.getByRole('button', { name: 'A task' });
    row.focus();
    fireEvent.keyDown(row, { key: 'Enter' });
    const content = await screen.findByRole('dialog');
    await waitFor(() => expect(document.activeElement).toBe(content));
    expect(document.activeElement).not.toBe(screen.getByRole('textbox', { name: 'Its title' }));
    fireEvent.keyDown(content, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), { timeout: 3000 });
    await waitFor(() => expect(document.activeElement).toBe(row));
  });
});

// 3 Dec 2026: "the header always fixed, the rest resized the height as content changes"
describe('Dialog, its top in place and its height on its content', () => {
  function Rows({ fullOnPhone = false }: { fullOnPhone?: boolean }) {
    const [rows, setRows] = useState(2);
    return (
      <Dialog open onOpenChange={() => undefined}>
        <DialogContent fullOnPhone={fullOnPhone} className="sm:max-w-md">
          <DialogTitle>Rows</DialogTitle>
          <ul>{Array.from({ length: rows }, (_, i) => <li key={i}>Row {i + 1}</li>)}</ul>
          <button type="button" onClick={() => setRows((n) => n + 4)}>More</button>
        </DialogContent>
      </Dialog>
    );
  }
  const content = () => document.querySelector<HTMLElement>('[data-slot=dialog-content]')!;

  it('sits 10vh down, not centred, as tall as what it holds, capped above the foot, scrolling past that', () => {
    render(<Rows />);
    const cls = content().className.split(/\s+/);
    expect(cls).toEqual(expect.arrayContaining(['top-[10vh]', 'bottom-[10vh]', 'h-fit', 'max-h-[80dvh]', 'overflow-y-auto', 'sm:max-w-md']));
    expect(cls).not.toContain('top-[50%]');
    // drawn down by its rise and a drag only, never by half its height
    expect(cls.find((c) => c.startsWith('translate-y-'))).toBe('translate-y-[calc(var(--dialog-drag,0px)+var(--dialog-rise,0px))]');
  });

  it('full screen on a phone as before (its own placing marked important)', () => {
    render(<Rows fullOnPhone />);
    const cls = content().className.split(/\s+/);
    expect(cls).toEqual(expect.arrayContaining(['phone:inset-0!', 'phone:top-0!', 'phone:h-dvh!', 'phone:max-h-none!']));
  });

  it('when what it holds grows, its height springs from the old to the new, then is left to its content', async () => {
    // jsdom lays nothing out: the content is 40px a row here
    const was = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!;
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get(this: HTMLElement) { return this.dataset.slot === 'dialog-content' ? this.querySelectorAll('li').length * 40 : 0; },
    });
    try {
      render(<Rows />);
      await waitFor(() => expect(content().style.opacity).toBe('1'), { timeout: 3000 });
      fireEvent.click(screen.getByRole('button', { name: 'More' }));
      // on its way from 80px to 240px
      await waitFor(() => {
        const h = parseFloat(content().style.height);
        expect(h).toBeGreaterThan(80);
        expect(h).toBeLessThan(240);
      }, { timeout: 3000 });
      // landed, the height is its content's again
      await waitFor(() => expect(content().style.height).toBe(''), { timeout: 3000 });
    } finally {
      Object.defineProperty(HTMLElement.prototype, 'offsetHeight', was);
    }
  });

  // (3 Dec 2026: "should smoothly extend and collapse instead of abrupt jump")
  const rowsHigh = () => {
    const was = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!;
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get(this: HTMLElement) { return this.dataset.slot === 'dialog-content' && !this.style.height ? this.querySelectorAll('li').length * 40 : parseFloat(this.style.height) || 0; },
    });
    return () => Object.defineProperty(HTMLElement.prototype, 'offsetHeight', was);
  };

  it('holds its old height from the moment what it holds changes, before a frame is drawn, clipping rather than scrolling as it moves', async () => {
    const undo = rowsHigh();
    try {
      render(<Rows />);
      await waitFor(() => expect(content().style.opacity).toBe('1'), { timeout: 3000 });
      fireEvent.click(screen.getByRole('button', { name: 'More' }));
      await Promise.resolve(); // the change's own task: no frame yet
      expect(content().style.height).toBe('80px');
      expect(content().style.overflow).toBe('hidden');
      // it heads for the new content's height, measured then, and gives the box back at rest
      await waitFor(() => expect(parseFloat(content().style.height)).toBeGreaterThan(200), { timeout: 3000 });
      await waitFor(() => { expect(content().style.height).toBe(''); expect(content().style.overflow).toBe(''); }, { timeout: 3000 });
    } finally { undo(); }
  });

  it('keeps its rows at their own heights while it moves, so nothing above what changed is pushed down', () => {
    render(<Rows />);
    expect(content().className.split(/\s+/)).toContain('content-start');
  });

  it('with reduced motion takes the new height at once, nothing animated', async () => {
    const undo = rowsHigh();
    const media = window.matchMedia;
    window.matchMedia = ((q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;
    try {
      render(<Rows />);
      await waitFor(() => expect(content().style.opacity).toBe('1'), { timeout: 3000 });
      fireEvent.click(screen.getByRole('button', { name: 'More' }));
      await Promise.resolve();
      expect(content().style.height).toBe('');
      expect(content().style.overflow).toBe('');
      expect(screen.getAllByRole('listitem')).toHaveLength(6);
    } finally { window.matchMedia = media; undo(); }
  });
});
