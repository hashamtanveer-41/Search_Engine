import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Composer } from './composer';
import { TooltipProvider } from '../base/tooltip';
import { acceptSuggestion, detectQuery, rankSuggestions, type ComposerSuggest } from './composer-suggest';
import { finishLineProblem, FINISH_LINE_MAX } from './finish-line';

afterEach(cleanup);

const SUGGEST: ComposerSuggest = {
  mentions: [{ value: 'agent', label: 'The agent', kind: 'agent' }, { value: 'murillo', label: 'Murillo' }, { value: 'sara', label: 'Sara' }],
  commands: [{ value: 'addtask', label: 'Add a task' }, { value: 'deploy', label: 'Deploy' }],
};

describe('what the caret is in', () => {
  it('an @ after a space or at the start is a mention; one inside an address is not; a space ends it', () => {
    expect(detectQuery('hi @mu', 6)).toEqual({ char: '@', start: 3, query: 'mu' });
    expect(detectQuery('@', 1)).toEqual({ char: '@', start: 0, query: '' });
    expect(detectQuery('me@mail.com', 11)).toBeNull();
    expect(detectQuery('hi @mu ', 7)).toBeNull();
  });
  it('a / is a command only at the start of a line', () => {
    expect(detectQuery('/dep', 4)).toEqual({ char: '/', start: 0, query: 'dep' });
    expect(detectQuery('one\n/ad', 7)).toEqual({ char: '/', start: 4, query: 'ad' });
    expect(detectQuery('and/or', 6)).toBeNull();
    expect(detectQuery('see /dep', 8)).toBeNull();
    expect(detectQuery('/dep', 4, { commands: false })).toBeNull();
  });
  it('ranks by handle or name, letters in order, a prefix first; taking one writes it with a space', () => {
    expect(rankSuggestions(SUGGEST.mentions!, 'ml').map((i) => i.value)).toEqual(['murillo']);
    expect(rankSuggestions(SUGGEST.mentions!, 'a').map((i) => i.value)[0]).toBe('agent');
    expect(rankSuggestions(SUGGEST.mentions!, '').length).toBe(3);
    expect(acceptSuggestion('hi @mu there', { char: '@', start: 3, query: 'mu' }, 'murillo')).toEqual({ text: 'hi @murillo there', caret: 12 });
    expect(acceptSuggestion('/dep', { char: '/', start: 0, query: 'dep' }, 'deploy')).toEqual({ text: '/deploy ', caret: 8 });
  });
});

function Harness({ initial = '', onSend = () => undefined }: { initial?: string; onSend?(): void }) {
  const [v, setV] = React.useState(initial);
  return <Composer value={v} onValueChange={setV} onSend={onSend} suggest={SUGGEST} />;
}
const type = (field: HTMLTextAreaElement, text: string) => { fireEvent.change(field, { target: { value: text, selectionStart: text.length, selectionEnd: text.length } }); };

describe('the list in the composer', () => {
  it('opens on @, narrows as you type, and Enter takes the option with the cursor instead of sending', () => {
    const onSend = vi.fn();
    render(<Harness onSend={onSend} />);
    const field = screen.getByRole('combobox') as HTMLTextAreaElement;
    type(field, 'ask @');
    expect(screen.getAllByRole('option')).toHaveLength(3);
    expect(field.getAttribute('aria-expanded')).toBe('true');
    type(field, 'ask @sa');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([expect.stringContaining('Sara')]);
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onSend).not.toHaveBeenCalled();
    expect(field.value).toBe('ask @sara ');
  });
  it('moves with the arrows, takes with Tab, closes with Escape, and opens commands on / at a line start', () => {
    render(<Harness />);
    const field = screen.getByRole('combobox') as HTMLTextAreaElement;
    type(field, '/');
    expect(screen.getByRole('listbox', { name: 'Commands' })).toBeTruthy();
    fireEvent.keyDown(field, { key: 'ArrowDown' });
    expect(screen.getAllByRole('option')[1].getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(field, { key: 'Tab' });
    expect(field.value).toBe('/deploy ');
    type(field, '/deploy @');
    expect(screen.getByRole('listbox', { name: 'Mention' })).toBeTruthy();
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
  });
  it('is the base Popover, persistent: it grows in, stays open while the field and the page scroll (no shade, no warning), and goes on its spring when an option is taken', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      render(<Harness />);
      const field = screen.getByRole('combobox') as HTMLTextAreaElement;
      type(field, 'ask @');
      const pop = () => document.querySelector<HTMLElement>('[data-slot=popover-content]');
      expect(pop()!.dataset.persistent).toBe('');
      expect(pop()!.querySelector('[role=listbox]')).toBe(screen.getByRole('listbox', { name: 'Mention' }));
      await waitFor(() => expect(Number(pop()!.style.getPropertyValue('--pop-q'))).toBeGreaterThan(0));
      expect(Number(pop()!.style.getPropertyValue('--pop-q'))).toBeLessThan(1);
      await waitFor(() => expect(pop()!.style.getPropertyValue('--pop-q')).toBe('1.000'), { timeout: 3000 });
      // past the moments after it opens, the field and the page scroll: it stays, with nothing over the page
      await new Promise((r) => setTimeout(r, 200));
      fireEvent.scroll(field);
      fireEvent.scroll(window);
      expect(pop()!.dataset.closing).toBeUndefined();
      expect(field.getAttribute('aria-expanded')).toBe('true');
      expect(document.querySelector('[data-slot=pop-shade]')).toBeNull();
      expect(warn).not.toHaveBeenCalledWith(expect.stringContaining('persistent'), expect.anything());
      // the focus never left the field, and a press there is not outside it
      fireEvent.pointerDown(field);
      expect(pop()!.dataset.closing).toBeUndefined();
      fireEvent.click(screen.getByRole('option', { name: /Sara/ }));
      expect(field.value).toBe('ask @sara ');
      await waitFor(() => expect(pop()!.dataset.closing).toBe(''));
      expect(pop()!.textContent).toContain('Sara');
      await waitFor(() => expect(pop()).toBeNull(), { timeout: 3000 });
    } finally { warn.mockRestore(); }
  });
  it('a press on an option takes it', () => {
    render(<Harness />);
    const field = screen.getByRole('combobox') as HTMLTextAreaElement;
    type(field, '@');
    fireEvent.click(screen.getByRole('option', { name: /Murillo/ }));
    expect(field.value).toBe('@murillo ');
  });
});

describe('the finish line', () => {
  function Line({ initial = null as string | null, onStop = () => undefined }) {
    const [text, setText] = React.useState<string | null>(initial);
    return <TooltipProvider><Composer value="" onValueChange={() => undefined} onSend={() => undefined}
      finishLine={{ text, status: 'Set by Murillo just now.', onSet: setText, onStop: () => { onStop(); setText(null); } }} /></TooltipProvider>;
  }
  it('takes no room until used: a flag on the send row opens the editor; ⌘/Ctrl+Enter saves it into a one-line strip', () => {
    render(<Line />);
    const strip = () => document.querySelector('[data-slot=finish-line]')!;
    expect(strip().hasAttribute('data-open')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Set a finish line' }));
    const editor = screen.getByRole('textbox', { name: 'Finish line' });
    fireEvent.keyDown(editor, { key: 'Enter', ctrlKey: true });
    expect(screen.getByRole('alert').textContent).toBe(finishLineProblem(''));
    fireEvent.change(editor, { target: { value: '#12 done and pushed.\nThen the video.' } });
    fireEvent.keyDown(editor, { key: 'Enter', ctrlKey: true });
    expect(strip().hasAttribute('data-open')).toBe(true);
    expect(strip().hasAttribute('data-editing')).toBe(false);
    // The header line shows the first line; the rest is in the part that opens when it is pressed.
    expect(screen.getByRole('button', { name: '#12 done and pushed.' }).getAttribute('aria-expanded')).toBe('false');
    expect(screen.getAllByRole('button', { name: 'Change the finish line', pressed: false }).length).toBe(2);
  });
  it('shows all of it and its status when pressed; Escape cancels a change; Stop needs a second press', () => {
    const onStop = vi.fn();
    render(<Line initial="Ship it" onStop={onStop} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ship it' }));
    expect(screen.getByText('Set by Murillo just now.')).toBeTruthy();
    const strip = document.querySelector('[data-slot=finish-line]')!;
    const header = strip.querySelector('.flex')!;
    fireEvent.click(screen.getAllByRole('button', { name: 'Change the finish line' })[0]);
    // The header stays where it was, with the same words; the editor opens under it.
    expect(strip.querySelector('.flex')).toBe(header);
    expect(header.textContent).toContain('Ship it');
    expect(strip.hasAttribute('data-editing')).toBe(true);
    const editor = screen.getByRole('textbox', { name: 'Finish line' }) as HTMLTextAreaElement;
    expect(editor.value).toBe('Ship it');
    fireEvent.keyDown(editor, { key: 'Escape' });
    expect(strip.hasAttribute('data-editing')).toBe(false);
    const stop = screen.getByRole('button', { name: 'Stop the finish line' });
    fireEvent.click(stop);
    expect(onStop).not.toHaveBeenCalled();
    // Only its icon changes (no words in it), and its tooltip says what the second press does.
    expect(stop.textContent).toBe('');
    expect(stop.hasAttribute('data-armed')).toBe(true);
    expect(screen.getAllByText('Press again to stop').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Press again to stop the finish line' }));
    expect(onStop).toHaveBeenCalled();
    expect(strip.hasAttribute('data-open')).toBe(false);
  });
  it('refuses one too long', () => {
    expect(finishLineProblem('x'.repeat(FINISH_LINE_MAX + 1))).toMatch(/under 1500/);
    expect(finishLineProblem(' ok ')).toBe('');
  });
});

describe('the place to type', () => {
  it('is three lines high before anything is typed (two on a phone), with or without the finish line over it', () => {
    render(<Composer value="" onValueChange={() => undefined} onSend={() => undefined} placeholder="Message Claude" />, { wrapper: TooltipProvider });
    const field = screen.getByRole('textbox', { name: 'Message Claude' });
    expect(field.className).toMatch(/(^|\s)min-h-16(\s|$)/);
    expect(field.className).toMatch(/(^|\s)sm:min-h-20(\s|$)/);
    expect(field.className).not.toMatch(/(^|\s)min-h-10(\s|$)/);
  });
});
