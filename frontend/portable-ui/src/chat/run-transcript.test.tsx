// A run's transcript: the job, a slim row per tool call that opens in place on what it did (a file, matches, a command's
// output, a diff, an image) with the raw call behind a link, what it said, its answer; live, it says so and grows; in its dialog, its
// name, state and time over it, and Escape closes it.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { TooltipProvider } from '../base/tooltip';
import { itemsOf, RunTranscript, RunTranscriptDialog, type TranscriptEntry, type TranscriptRun } from './run-transcript';

beforeAll(() => {
  window.matchMedia ??= vi.fn((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList);
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
});
afterEach(cleanup);

const F = '/home/coder/project/atlas/apps/x.py';
const call = (tool: string, input: object): TranscriptEntry => ({ kind: 'tool_call', tool, text: '', input: JSON.stringify(input) });
const ENTRIES: TranscriptEntry[] = [
  { kind: 'system', text: 'init' },
  { kind: 'user', text: 'You are an assistant doing one job for the agent.\n\nFind the **run** function.' },
  call('Read', { file_path: F }),
  { kind: 'tool_result', text: '     1\tdef run():\n     2\t    return 1' },
  call('Grep', { pattern: 'def run', path: F, output_mode: 'content' }),
  { kind: 'tool_result', text: `${F}:1:def run():` },
  { kind: 'assistant', text: 'Looking at the caller next.' },
  call('Bash', { command: 'pytest -q', description: 'Run the tests' }),
  { kind: 'tool_result', text: '3 passed' },
  call('Edit', { file_path: F, old_string: '    return 1', new_string: '    return 2' }),
  { kind: 'tool_result', text: 'The file has been updated.' },
  call('Read', { file_path: '/home/coder/project/atlas/shot.png' }),
  { kind: 'tool_result', text: '', image: 'data:image/png;base64,iVBORw0KGgo=' },
  call('Grep', { pattern: 'x', path: '/nope' }),
  { kind: 'tool_result', text: '<tool_use_error>Path does not exist: /nope</tool_use_error>' },
  { kind: 'assistant', text: 'It is `run` in **apps/x.py**.' },
];
const row = (title: RegExp | string) => screen.getByRole('button', { name: title });

describe('RunTranscript', () => {
  it('reads the entries: the job without its preamble, a row per call with its results, the last thing said as the answer', () => {
    const items = itemsOf(ENTRIES);
    expect(items.filter((i) => i.kind === 'tool')).toHaveLength(6);
    expect(items.at(-1)).toMatchObject({ kind: 'said', last: true });
    render(<RunTranscript entries={ENTRIES} />);
    const job = document.querySelector('[data-kind=job]')!;
    expect(job.textContent).toContain('Find the run function.');
    expect(job.textContent).not.toContain('You are an assistant');
    expect(document.querySelector('[data-kind=answer]')!.textContent).toContain('It is run in apps/x.py.');
    expect(document.querySelector('[data-kind=said]')!.textContent).toContain('Looking at the caller next.');
    // slim rows: what it did, and its count
    expect(row(/Read x\.py/).textContent).toContain('lines 1–2');
    expect(row(/Searched x\.py for “def run”/).textContent).toContain('1 match');
    expect(row(/Edited x\.py/).textContent).toContain('+1 −1');
    expect(row(/x was refused|Grep was refused/).textContent).toContain('refused');
  });

  it('a tool row opens in place on what it did, and again closes; the raw call is behind a link', () => {
    render(<RunTranscript entries={ENTRIES} />);
    const read = row(/Read x\.py/);
    expect(read.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(read);
    expect(read.getAttribute('aria-expanded')).toBe('true');
    const body = read.closest('[data-slot=run-tool]')!.querySelector<HTMLElement>('[data-slot=run-tool-body]')!;
    expect(body.textContent).toContain('def run():');
    expect(body.textContent).toContain('apps/x.py');
    fireEvent.click(within(body).getByRole('button', { name: 'Show the raw call' }));
    expect(body.textContent).toContain('"file_path"');
    fireEvent.click(within(body).getByRole('button', { name: 'Show it plainly' }));
    fireEvent.click(read);
    expect(read.closest('[data-slot=run-tool]')!.querySelector('[data-slot=run-tool-body]')).toBeNull();
    // a command shows its output, an edit its diff, a search its matches
    fireEvent.click(row(/Run the tests/));
    expect(document.body.textContent).toContain('$ pytest -q');
    expect(document.body.textContent).toContain('3 passed');
    fireEvent.click(row(/Edited x\.py/));
    expect(row(/Edited x\.py/).closest('[data-slot=run-tool]')!.querySelector('[data-slot=diff-view], [data-slot=diff]')).not.toBeNull();
    fireEvent.click(row(/Searched x\.py/));
    expect(document.querySelector('[data-slot=run-matches]')!.textContent).toContain('def run():');
  });

  it('an image it read is shown, open from the start; a refused call says why', () => {
    render(<RunTranscript entries={ENTRIES} />);
    const shot = row(/Read shot\.png/);
    expect(shot.getAttribute('aria-expanded')).toBe('true');
    expect(shot.textContent).toContain('image');
    expect(screen.getByRole('button', { name: 'An image Read read: actual size' })).toBeTruthy();
    fireEvent.click(row(/was refused/));
    expect(document.body.textContent).toContain('Path does not exist: /nope');
  });

  it('live: a Working… row at its end, and what it said last is not yet its answer', () => {
    render(<RunTranscript entries={ENTRIES} live />);
    expect(screen.getByRole('status').textContent).toBe('Working…');
    expect(document.querySelector('[data-kind=answer]')).toBeNull();
  });
});

describe('RunTranscriptDialog', () => {
  const run: TranscriptRun = { name: 'haiku', kind: 'assistant', state: 'running', startedAt: new Date(Date.now() - 125_000).toISOString(), model: 'claude-haiku-4-5' };
  function Harness({ entries = ENTRIES.slice(0, 6) }: { entries?: TranscriptEntry[] }) {
    const [open, setOpen] = useState(false);
    return (
      <TooltipProvider>
        <button type="button" onClick={() => setOpen(true)}>Open</button>
        <RunTranscriptDialog open={open} onOpenChange={setOpen} run={run} entries={entries} />
      </TooltipProvider>
    );
  }

  it('has the run as its name, its state and how long it has run; whole screen on a phone; Escape closes it', async () => {
    const { rerender } = render(<Harness />);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    const dlg = await screen.findByRole('dialog', { name: 'haiku' });
    expect(within(dlg).getByText('Running')).toBeTruthy();
    expect(dlg.textContent).toMatch(/for 2m 0\ds/);
    expect(dlg.textContent).toContain('2 steps');
    expect(dlg.textContent).toContain('claude-haiku-4-5');
    expect(dlg.getAttribute('data-full-on-phone')).toBe('true');
    // it grows as the run goes on
    rerender(<Harness entries={ENTRIES.slice(0, 9)} />);
    expect(within(dlg).getByRole('button', { name: /Run the tests/ })).toBeTruthy();
    expect(dlg.textContent).toContain('3 steps');
    fireEvent.keyDown(dlg, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), { timeout: 3000 });
  });
});
