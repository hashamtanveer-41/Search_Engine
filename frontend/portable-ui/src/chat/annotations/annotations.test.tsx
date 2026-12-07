// Annotations: the app's passage code as it was, and picking, commenting and carrying them as the app's chat does.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { passageOf, rangeIn } from './passage';
import { AnnotationEditor, MessageQuote, QuoteTray, type PendingQuote } from './annotations';
import { MessageList, type ChatMessage } from '../message-list';
import { TooltipProvider } from '../../base/tooltip';

afterEach(cleanup);
beforeAll(() => {
  // jsdom lays nothing out: a selection has no rectangle of its own.
  if (!Range.prototype.getBoundingClientRect) Range.prototype.getBoundingClientRect = () => ({ top: 100, left: 40, right: 80, bottom: 120, width: 40, height: 20, x: 40, y: 100, toJSON() {} });
});

describe('passages', () => {
  it('reads a selection as offsets into the message’s text, without the whitespace at its ends', () => {
    const root = document.createElement('div');
    root.innerHTML = '<p>Make it <b>90 days</b> now.</p>';
    const r = document.createRange();
    r.setStart(root.querySelector('p')!.firstChild!, 7);
    r.setEnd(root.querySelector('b')!.firstChild!, 7);
    expect(rangeIn(root, r)).toEqual({ start: 8, end: 15, text: '90 days' });
  });
  it('finds a passage again by its words, across blocks, and skips the pins', () => {
    const root = document.createElement('div');
    root.innerHTML = '<span data-quote-pin="">1</span><p>one two</p><p>three</p>';
    expect(passageOf(root, 'two\nthree')!.text).toBe('twothree');
    expect(passageOf(root, '1one')).toBeNull();
  });
});

describe('AnnotationEditor', () => {
  it('saves on Enter, and Escape puts back the comment it opened with', () => {
    const onChange = vi.fn(), onDone = vi.fn();
    render(<AnnotationEditor number={1} note="was" onChange={onChange} onDone={onDone} />);
    const field = screen.getByRole('textbox', { name: 'Comment on annotation 1' });
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(onDone).toHaveBeenLastCalledWith('cancelled');
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onDone).toHaveBeenLastCalledWith('saved');
  });
});

describe('QuoteTray', () => {
  it('is one pill: the numbers stacked and the count (with the passage when there is one), and × as its own end', () => {
    render(<QuoteTray quotes={quotes.slice(0, 1)} onRemove={() => undefined} onClear={() => undefined} />);
    const open = screen.getByRole('button', { name: '1 annotation to send: show them' });
    expect(open.textContent).toContain('1 annotation');
    expect(open.textContent).toContain('“');
    expect(screen.getByRole('button', { name: 'Remove the annotation' }).closest('[data-slot=quote-tray]')).toBe(open.closest('[data-slot=quote-tray]'));
  });

  const quotes: PendingQuote[] = [{ localId: 'a', quotedText: 'days for', sourceMessageId: 'm', sourceAuthor: 'M', note: 'Not free' }, { localId: 'b', quotedText: 'two', sourceMessageId: 'm', sourceAuthor: 'M' }];
  it('is one chip with a count, and a × that removes them all', () => {
    const onClear = vi.fn();
    render(<QuoteTray quotes={quotes} onRemove={() => undefined} onClear={onClear} />);
    expect(screen.getByRole('button', { name: /2 annotations/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove all annotations' }));
    expect(onClear).toHaveBeenCalled();
  });
  it('pressed, a card lists each with its passage and comment, to show or remove', async () => {
    const onShow = vi.fn(), onRemove = vi.fn();
    render(<QuoteTray quotes={quotes} onRemove={onRemove} onClear={() => undefined} onShow={onShow} />);
    fireEvent.click(screen.getByRole('button', { name: /2 annotations/ }));
    const card = await screen.findByRole('dialog');
    expect(within(card).getByText('Not free')).toBeTruthy();
    fireEvent.click(within(card).getByRole('button', { name: 'Remove annotation 2' }));
    expect(onRemove).toHaveBeenCalledWith('b');
    fireEvent.click(within(card).getAllByTitle('Show it in the chat')[0]);
    expect(onShow).toHaveBeenCalledWith('a');
  });
});

describe('annotating a message', () => {
  it('a selection in a message offers Add to chat; it adds the annotation, opens its comment, and pins the message', () => {
    const messages: ChatMessage[] = [{ id: 'm1', kind: 'agent', authorName: 'Agent', authorId: 'a', text: 'Runs keep 30 days by default.', createdAt: '2026-11-29T10:00:00Z' }];
    function Harness() {
      const [quotes, setQuotes] = React.useState<PendingQuote[]>([]);
      return <TooltipProvider><MessageList label="Chat" messages={messages} quotes={quotes} onQuotesChange={setQuotes} /><span data-testid="count">{quotes.length}:{quotes[0]?.quotedText ?? ''}:{quotes[0]?.note ?? ''}</span></TooltipProvider>;
    }
    render(<Harness />);
    const text = document.querySelector('[data-message-body="m1"] p')!.firstChild!;
    const r = document.createRange();
    r.setStart(text, 10);
    r.setEnd(text, 17);
    act(() => { document.getSelection()!.removeAllRanges(); document.getSelection()!.addRange(r); document.dispatchEvent(new Event('selectionchange')); });
    const add = screen.getByRole('button', { name: 'Add to chat' });
    fireEvent.pointerDown(add);
    expect(screen.getByTestId('count').textContent).toBe('1:30 days:');
    const comment = screen.getByRole('textbox', { name: 'Comment on annotation 1' });
    fireEvent.change(comment, { target: { value: 'Not for free' } });
    fireEvent.keyDown(comment, { key: 'Enter' });
    expect(screen.getByTestId('count').textContent).toBe('1:30 days:Not for free');
    expect(screen.getByRole('button', { name: 'Annotation 1' })).toBeTruthy();
  });
  it('closes the comment on a press outside it, keeping the annotation and what was typed', () => {
    const messages: ChatMessage[] = [{ id: 'm1', kind: 'agent', authorName: 'Agent', authorId: 'a', text: 'Runs keep 30 days by default.', createdAt: '2026-11-29T10:00:00Z' }];
    function Harness() {
      const [quotes, setQuotes] = React.useState<PendingQuote[]>([]);
      return <TooltipProvider><MessageList label="Chat" messages={messages} quotes={quotes} onQuotesChange={setQuotes} /><span data-testid="q">{quotes.length}:{quotes[0]?.note ?? ''}</span></TooltipProvider>;
    }
    render(<Harness />);
    const text = document.querySelector('[data-message-body="m1"] p')!.firstChild!;
    const r = document.createRange();
    r.setStart(text, 0); r.setEnd(text, 4);
    act(() => { document.getSelection()!.removeAllRanges(); document.getSelection()!.addRange(r); document.dispatchEvent(new Event('selectionchange')); });
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Add to chat' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Comment on annotation 1' }), { target: { value: 'why?' } });
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('textbox', { name: 'Comment on annotation 1' })).toBeNull();
    expect(screen.getByTestId('q').textContent).toBe('1:why?');
  });
  it('Add to chat is the kit\'s Button; the comment opens and closes through the base Popover with its motion, holding what was typed as it goes', async () => {
    const messages: ChatMessage[] = [{ id: 'm1', kind: 'agent', authorName: 'Agent', authorId: 'a', text: 'Runs keep 30 days by default.', createdAt: '2026-11-29T10:00:00Z' }];
    function Harness() {
      const [quotes, setQuotes] = React.useState<PendingQuote[]>([]);
      return <TooltipProvider><MessageList label="Chat" messages={messages} quotes={quotes} onQuotesChange={setQuotes} /></TooltipProvider>;
    }
    render(<Harness />);
    const text = document.querySelector('[data-message-body="m1"] p')!.firstChild!;
    const r = document.createRange();
    r.setStart(text, 0); r.setEnd(text, 4);
    act(() => { document.getSelection()!.removeAllRanges(); document.getSelection()!.addRange(r); document.dispatchEvent(new Event('selectionchange')); });
    const add = screen.getByRole('button', { name: 'Add to chat' });
    expect(add.dataset.slot).toBe('button');
    fireEvent.pointerDown(add);
    const pop = () => document.querySelector<HTMLElement>('[data-slot=popover-content]');
    expect(pop()!.querySelector('[data-slot=annotation-editor]')).not.toBeNull();
    await waitFor(() => expect(Number(pop()!.style.getPropertyValue('--pop-q'))).toBeGreaterThan(0));
    expect(Number(pop()!.style.getPropertyValue('--pop-q'))).toBeLessThan(1);
    await waitFor(() => expect(pop()!.style.getPropertyValue('--pop-q')).toBe('1.000'), { timeout: 3000 });
    fireEvent.change(screen.getByRole('textbox', { name: 'Comment on annotation 1' }), { target: { value: 'why?' } });
    fireEvent.pointerDown(document.body);
    await waitFor(() => expect(pop()!.dataset.closing).toBe(''));
    expect((pop()!.querySelector('textarea') as HTMLTextAreaElement).value).toBe('why?');
    await waitFor(() => expect(pop()).toBeNull(), { timeout: 3000 });
  });
});

describe('MessageQuote', () => {
  it('compact is one short line each: the comment alone, the passage only when there is none, and the head stays inside the card', () => {
    render(<MessageQuote compact onCompactChange={() => undefined} onShowAll={() => undefined} quotes={[{ id: 'a', quotedText: '30 days', sourceMessageId: 'm1', sourceAuthor: 'Agent', note: 'Not free' }, { id: 'b', quotedText: 'two', sourceMessageId: 'm1', sourceAuthor: 'Agent' }]} onJumpToSource={() => undefined} />);
    const first = screen.getByRole('button', { name: /^Annotation 1/ });
    expect(first.textContent).toContain('Not free');
    expect(first.querySelector('[data-fold]')!.hasAttribute('data-open')).toBe(false);
    const second = screen.getByRole('button', { name: /^Annotation 2/ });
    expect(second.textContent).toContain('two');
    expect(second.querySelector('[data-fold]')!.hasAttribute('data-open')).toBe(true);
    expect(document.querySelector('[data-slot=message-quote]')!.className).toContain('grid-cols-[minmax(0,1fr)]');
  });

  it('reads as quotes with comments: who wrote each passage, the comment under it, and a source deleted marked as such', () => {
    render(<MessageQuote quotes={[{ id: 'a', quotedText: '30 days', sourceMessageId: 'm1', sourceAuthor: 'Agent', note: 'Not free' }, { id: 'b', quotedText: 'gone', sourceMessageId: null, sourceAuthor: 'Agent' }]} onJumpToSource={() => undefined} onShowAll={() => undefined} />);
    expect(screen.getByRole('button', { name: 'Show in chat' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Annotation 1: Not free/ }).textContent).toContain('Agent');
    expect(screen.getByText('Not free')).toBeTruthy();
    expect(screen.getByText('Agent · message deleted')).toBeTruthy();
  });

  it('lists a sent message’s annotations, each going to its passage', () => {
    const onJump = vi.fn();
    render(<MessageQuote quotes={[{ id: 'a', quotedText: '30 days', sourceMessageId: 'm1', sourceAuthor: 'Agent', note: 'Not free' }, { id: 'b', quotedText: 'gone', sourceMessageId: null, sourceAuthor: '' }]} onJumpToSource={onJump} />);
    expect(screen.getByText('2 annotations')).toBeTruthy();
    expect(screen.getByText('Not free')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Annotation 1: Not free, show it in the chat' }));
    expect(onJump).toHaveBeenCalledWith('m1', expect.objectContaining({ id: 'a' }), 1);
    // Its message is gone: it still reads, but goes nowhere.
    expect((screen.getByRole('button', { name: 'Annotation 2: gone' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
