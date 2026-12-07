// The chat widgets rebuilt from the app's kit: what each is for, held by a test.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Copy, Reply } from 'lucide-react';
import { TabGlyph } from './tab-glyph';
import { MessageActions } from './message-actions';
import { ChatQuestion, ChatQuestions, type ChatQuestionData } from './chat-question';
import { inClosedFold } from '../base/fold';
import * as React from 'react';
import { scheduledAt, Composer, ComposerTool, attachmentOf } from './composer';
import { AttachmentTile } from './attachment-tile';
import { MarkdownComposer } from './markdown-composer';
import { agentTicks, continuesRun, MessageList, MessageRow, type ChatMessage, type MessageListHandle } from './message-list';
import { TooltipProvider } from '../base/tooltip';

afterEach(cleanup);


describe('TabGlyph', () => {
  it('draws its icon in its tint, or the tint’s dot', () => {
    const { container, rerender } = render(<TabGlyph tint="teal" icon="rocket" />);
    expect(container.querySelector('svg')).toBeTruthy();
    expect((container.firstChild as HTMLElement).className).toContain('text-label-6');
    rerender(<TabGlyph tint="red" icon="" />);
    expect(container.querySelector('svg')).toBeNull();
    expect(container.querySelector('.rounded-full')).toBeTruthy();
  });
});

describe('MessageActions', () => {
  const actions = (fn = vi.fn()) => [{ id: 'reply', label: 'Reply', icon: Reply, onSelect: fn }, { id: 'copy', label: 'Copy text', icon: Copy, onSelect: () => undefined }];
  it('as a toolbar: an icon button each, named', () => {
    const reply = vi.fn();
    render(<TooltipProvider><MessageActions mode="toolbar" actions={actions(reply)} /></TooltipProvider>);
    fireEvent.click(within(screen.getByRole('toolbar', { name: 'Message actions' })).getByRole('button', { name: 'Reply' }));
    expect(reply).toHaveBeenCalled();
  });
  it('as a sheet: the message, then a row each, closing on a choice', async () => {
    const reply = vi.fn(), onOpenChange = vi.fn();
    render(<MessageActions mode="sheet" open onOpenChange={onOpenChange} author="Agent" preview="The archive is in." actions={actions(reply)} />);
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByText('The archive is in.')).toBeTruthy();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Reply' }));
    expect(reply).toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

const pending = (questions: ChatQuestionData['questions']): ChatQuestionData => ({ status: 'pending', questions, answers: {}, answeredBy: null, answeredAt: null });

describe('ChatQuestion', () => {
  it('one question: a tap is the answer, and so is its number key', () => {
    const onAnswer = vi.fn();
    const { unmount } = render(<ChatQuestion question={pending([{ question: 'Which database?', options: ['Postgres', 'MySQL'] }])} onAnswer={onAnswer} onDismiss={() => undefined} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Postgres' }));
    expect(onAnswer).toHaveBeenLastCalledWith({ 'Which database?': 'Postgres' });
    unmount();
    render(<ChatQuestion question={pending([{ question: 'Which database?', options: ['Postgres', 'MySQL'] }])} onAnswer={onAnswer} onDismiss={() => undefined} />);
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Postgres' }), { key: '2' });
    expect(onAnswer).toHaveBeenLastCalledWith({ 'Which database?': 'MySQL' });
  });
  it('says Agent when no name is given', () => {
    render(<ChatQuestion question={pending([{ question: 'Q?', options: ['A'] }])} onAnswer={() => undefined} onDismiss={() => undefined} />);
    expect(screen.getByRole('region', { name: 'Question from Agent' })).toBeTruthy();
  });
  it('several: one to a page, an option moves on, Back returns, and Something else takes words (the note) in its own row', () => {
    const onAnswer = vi.fn();
    render(<ChatQuestion question={pending([{ question: 'Deploy now?', options: ['Yes', 'No'] }, { question: 'Region?', options: ['eu'] }])} onAnswer={onAnswer} onDismiss={() => undefined} />);
    expect(screen.getByRole('img', { name: 'Question 1 of 2' })).toBeTruthy();
    expect(screen.queryByText('1 of 2')).toBeNull();
    expect(screen.queryByRole('radiogroup', { name: 'Region?' })).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: 'Yes' }));
    expect(screen.getByRole('img', { name: 'Question 2 of 2' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('radio', { name: 'Yes' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    const send = screen.getByRole('button', { name: 'Send' }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);
    expect(screen.queryByRole('button', { name: /Add a note/ })).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: 'Something else…' }));
    fireEvent.change(screen.getByRole('textbox', { name: /Your answer to: Region\?/ }), { target: { value: 'us-east-1, and quickly' } });
    fireEvent.click(send);
    expect(onAnswer).toHaveBeenCalledWith({ 'Deploy now?': 'Yes', 'Region?': 'us-east-1, and quickly' });
  });
  it('clicking around keeps its height: the field takes its row, the footer stays, every page keeps room for the most options', () => {
    const { container } = render(<ChatQuestion question={pending([{ question: 'A?', options: ['1', '2', '3'] }, { question: 'B?', options: ['x'] }])} onAnswer={() => undefined} onDismiss={() => undefined} />);
    const shape = () => ({ rows: container.querySelector('[role=radiogroup]')!.children.length, room: (container.querySelector('[role=radiogroup]') as HTMLElement).style.minHeight, footer: !!container.querySelector('footer') });
    const before = shape();
    fireEvent.click(screen.getByRole('radio', { name: 'Something else…' }));
    expect(shape()).toEqual(before);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(shape().room).toBe(before.room);
    expect(shape().footer).toBe(true);
  });
  it('steps to the next or previous question without answering the current one', () => {
    render(<ChatQuestion question={pending([{ question: 'A?', options: ['1'] }, { question: 'B?', options: ['2'] }, { question: 'C?', options: ['3'] }])} onAnswer={() => undefined} onDismiss={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('img', { name: 'Question 3 of 3' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('radiogroup', { name: 'B?' })).toBeTruthy();
  });
  it("the header's icon is the fold arrow's size in every state: waiting, sending and failed", () => {
    const q = pending([{ question: 'Which database?', options: ['Postgres'] }]);
    const header = (busy: 'answer' | null, error?: string) => {
      const { container, unmount } = render(<ChatQuestion question={q} busy={busy} error={error} onAnswer={() => undefined} onDismiss={() => undefined} />);
      const [arrow, icon] = [...container.querySelectorAll('header svg')];
      const size = (el: Element) => el.getAttribute('class')?.match(/size-[\d.]+/)?.[0] ?? `size-(${(el.closest('[data-slot=spinner]') as HTMLElement).style.getPropertyValue('--spinner')})`;
      const out = [size(arrow), size(icon)];
      unmount();
      return out;
    };
    expect(header(null)).toEqual(['size-4.5', 'size-4.5']);
    expect(header(null, 'It failed')).toEqual(['size-4.5', 'size-4.5']);
    // The spinner takes its size in px: 18, as size-4.5 is.
    expect(header('answer')).toEqual(['size-4.5', 'size-(18px)']);
  });
  it('answered: each question with what was chosen and by whom, with nothing left to press', () => {
    render(<ChatQuestion question={{ ...pending([{ question: 'Which database?', options: ['Postgres'] }]), status: 'answered', answers: { 'Which database?': 'Postgres' }, answeredBy: 'Murillo' }} onAnswer={() => undefined} onDismiss={() => undefined} />);
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.getByText('Postgres').closest('dd')).toBeTruthy();
    // the header says Answered, in its state's colour; who answered is in the foreground's ink, and who asked
    expect(document.querySelector('header')!.textContent).toContain('Answered');
    const by = document.querySelector('[data-slot=chat-question-done] > p')!;
    expect(by.textContent).toContain('Answered by Murillo');
    expect(by.textContent).toContain('asked by Agent');
    expect(within(by as HTMLElement).getByText('Murillo').className).toContain('text-foreground');
  });
  it('dismissed: what was asked, with no answers', () => {
    render(<ChatQuestion question={{ ...pending([{ question: 'Deploy now?', options: ['Yes'] }, { question: 'Region?', options: ['eu'] }]), status: 'cancelled', answeredBy: 'Murillo' }} onAnswer={() => undefined} onDismiss={() => undefined} />);
    expect(screen.getByText('Deploy now?').tagName).toBe('DT');
    expect(screen.getByText('Region?').tagName).toBe('DT');
    expect(document.querySelector('header')!.textContent).toContain('Dismissed');
    expect(document.querySelector('[data-slot=chat-question-done] > p')!.textContent).toContain('Dismissed by Murillo');
    expect(screen.getAllByText('Not answered')).toHaveLength(2);
  });
  it('a long failure is cut short in the footer, never widening the card', () => {
    const long = 'Couldn’t send the answer: the server did not answer.';
    const { container } = render(<ChatQuestion question={pending([{ question: 'A?', options: ['1'] }, { question: 'B?', options: ['2'] }])} error={long} onAnswer={() => undefined} onDismiss={() => undefined} />);
    expect(container.querySelector('section')!.className).toContain('grid-cols-[minmax(0,1fr)]');
    expect(container.querySelector('footer')!.className).toContain('grid-cols-[1fr_minmax(0,auto)_1fr]');
    expect(screen.getByTitle(long).className).toContain('truncate');
  });
  it('with several questions, which of how many is a chip in the icon\'s place, a deck under it of one card per further question, at most five', () => {
    const long = 'Deploy the whole preview now, with every part rebuilt and the seed loaded again from the start?';
    render(<ChatQuestion question={pending([{ question: long, options: ['Yes'] }, { question: 'Which region?', options: ['eu'] }])} defaultCollapsed onAnswer={() => undefined} onDismiss={() => undefined} />);
    const chip = document.querySelector<HTMLElement>("header [data-slot='chat-question-count']")!;
    expect(chip.getAttribute('aria-label')).toBe('Question 1 of 2');
    expect(chip.textContent).toBe('1/2');
    expect(chip.className).toContain('shrink-0');
    expect(chip.querySelectorAll('[data-slot=chat-question-deck]')).toHaveLength(1);
    expect(document.querySelector('header svg.lucide-circle-help')).toBeNull();
    cleanup();
    render(<ChatQuestion question={pending(Array.from({ length: 8 }, (_, i) => ({ question: `Q${i}?`, options: ['A'] })))} onAnswer={() => undefined} onDismiss={() => undefined} />);
    expect(document.querySelectorAll('[data-slot=chat-question-deck]')).toHaveLength(4);
    cleanup();
    render(<ChatQuestion question={pending([{ question: 'One?', options: ['A'] }])} onAnswer={() => undefined} onDismiss={() => undefined} />);
    expect(document.querySelector('[data-slot=chat-question-count]')).toBeNull();
  });
  it('folds to its header, which names the question open or folded, and opens again; several fold each on their own', () => {
    const qs = pending([{ question: 'Deploy now?', options: ['Yes'] }, { question: 'Which region?', options: ['eu'] }]);
    render(<><ChatQuestion question={qs} onAnswer={() => undefined} onDismiss={() => undefined} /><ChatQuestion question={qs} defaultCollapsed onAnswer={() => undefined} onDismiss={() => undefined} /></>);
    const [first, second] = screen.getAllByRole('region', { name: /Question from/ });
    const foldFirst = within(first).getByRole('button', { name: 'Fold the question' });
    expect(foldFirst.getAttribute('aria-expanded')).toBe('true');
    expect(within(second).getByRole('button', { name: 'Show the question' }).getAttribute('aria-expanded')).toBe('false');
    expect(second.querySelector('header')!.textContent).toContain('1/2Deploy now?');
    // the same title open and folded: opening swaps no words
    expect(first.querySelector('header')!.textContent).toContain('Deploy now?');
    expect(first.querySelector('header')!.textContent).not.toContain('asks');
    fireEvent.click(within(first).getByRole('radio', { name: /Yes/ }).closest('section')!.querySelector('header [title]')!);
    const body = first.querySelector<HTMLElement>('[data-slot=chat-question-body]')!;
    // the accordion's fold (2 Dec 2026), and the title line folds it as the chevron does
    expect(inClosedFold(body)).toBe(true);
    expect(first.querySelector('header')!.textContent).toContain('1/2Deploy now?');
    fireEvent.click(within(first).getByRole('button', { name: 'Show the question' }));
    expect(inClosedFold(body)).toBe(false);
  });
  it('says when it folds and opens', () => {
    const onCollapsedChange = vi.fn();
    render(<ChatQuestion question={pending([{ question: 'Q?', options: ['A'] }])} defaultCollapsed onCollapsedChange={onCollapsedChange} onAnswer={() => undefined} onDismiss={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: 'Show the question' }));
    expect(onCollapsedChange).toHaveBeenCalledWith(false);
    fireEvent.click(screen.getByRole('button', { name: 'Fold the question' }));
    expect(onCollapsedChange).toHaveBeenLastCalledWith(true);
  });
  it('the thread\'s handle can lead a change under it, and does nothing when away from the end', () => {
    const list = React.createRef<MessageListHandle>();
    render(<MessageList ref={list} label="Chat" messages={[msg('1')]} />, { wrapper: TooltipProvider });
    expect(() => list.current!.lead(120)).not.toThrow();
    expect(() => list.current!.lead(-50)).not.toThrow();
  });
  it('several: one open at a time, opening one folds the other; folded, the question is the title', () => {
    const a = pending([{ question: 'Deploy now?', options: ['Yes'] }, { question: 'Which region?', options: ['eu'] }]);
    const b = pending([{ question: 'Which database?', options: ['Postgres'] }]);
    render(<ChatQuestions questions={[a, b]} onAnswer={() => undefined} onDismiss={() => undefined} />);
    const [first, second] = screen.getAllByRole('region', { name: /Question from/ });
    expect(within(first).getByRole('button', { name: 'Fold the question' })).toBeTruthy();
    expect(second.querySelector('header')!.textContent).toContain('Which database?');
    fireEvent.click(within(second).getByRole('button', { name: 'Show the question' }));
    expect(within(first).getByRole('button', { name: 'Show the question' })).toBeTruthy();
    expect(first.querySelector('header')!.textContent).toContain('1/2Deploy now?');
    expect(inClosedFold(first.querySelector('[data-slot=chat-question-body]'))).toBe(true);
    expect(inClosedFold(second.querySelector('[data-slot=chat-question-body]'))).toBe(false);
  });
  it('a failure takes the header\'s place (its words and icon), with Try again on the kit\'s button, and sending says so there', () => {
    const onRetry = vi.fn();
    const { rerender } = render(<ChatQuestion question={pending([{ question: 'Q?', options: ['A'] }])} error="Couldn’t send the answer" onRetry={onRetry} onAnswer={() => undefined} onDismiss={() => undefined} />);
    expect(screen.getByRole('alert').closest('header')).toBeTruthy();
    // and the whole card is tinted red
    expect(screen.getByRole('alert').closest('[data-failed]')!.className).toContain('bg-bad-soft');
    expect(screen.queryByText(/Agent asks/)).toBeNull();
    const again = screen.getByRole('button', { name: 'Try again' });
    expect(again.getAttribute('data-size')).toBe('sm');
    expect(again.querySelector('svg')).not.toBeNull();
    fireEvent.click(again);
    expect(onRetry).toHaveBeenCalled();
    rerender(<ChatQuestion question={pending([{ question: 'Q?', options: ['A'] }])} busy="answer" onAnswer={() => undefined} onDismiss={() => undefined} />);
    expect(screen.getByText('Sending…').closest('header')).toBeTruthy();
  });
});

describe('Composer', () => {
  it('Enter sends, Shift+Enter does not, and nothing is sent when empty', () => {
    const onSend = vi.fn();
    const { rerender } = render(<Composer value="" onValueChange={() => undefined} onSend={onSend} />);
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' });
    expect(onSend).not.toHaveBeenCalled();
    expect((screen.getByRole('button', { name: 'Send' }) as HTMLButtonElement).disabled).toBe(true);
    rerender(<Composer value="Ship it" onValueChange={() => undefined} onSend={onSend} />);
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter', shiftKey: true });
    expect(onSend).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' });
    expect(onSend).toHaveBeenCalledTimes(1);
  });
  it('Mod+Enter queues it when it can be sent later', () => {
    const onQueue = vi.fn(), onSend = vi.fn();
    render(<Composer value="Later" onValueChange={() => undefined} onSend={onSend} later={{ onQueue }} />);
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter', ctrlKey: true });
    expect(onQueue).toHaveBeenCalled();
    expect(onSend).not.toHaveBeenCalled();
  });
  it('lists files to send, each removable, and says why it is off', () => {
    const onChange = vi.fn();
    const a = attachmentOf(new File(['x'], 'notes.md'));
    const { rerender } = render(<TooltipProvider><Composer value="" onValueChange={() => undefined} onSend={() => undefined} attachments={[a]} onAttachmentsChange={onChange} /></TooltipProvider>);
    expect(screen.getByText('MD · 1 B')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove notes.md' }));
    expect(onChange).toHaveBeenCalledWith([]);
    rerender(<TooltipProvider><Composer value="" onValueChange={() => undefined} onSend={() => undefined} disabledReason="The agent is offline" /></TooltipProvider>);
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).placeholder).toBe('The agent is offline');
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).disabled).toBe(true);
  });
  it('a picture takes a caption, and Send waits while a file uploads', () => {
    URL.createObjectURL = () => 'blob:shot';
    URL.revokeObjectURL = () => undefined;
    function Harness({ upload }: { upload?: boolean }) {
      const [atts, setAtts] = React.useState(() => [{ ...attachmentOf(new File(['x'], 'shot.png', { type: 'image/png' })), ...(upload ? { upload: { status: 'uploading' as const, progress: 40 } } : {}) }]);
      return <TooltipProvider><Composer value="" onValueChange={() => undefined} onSend={() => undefined} attachments={atts} onAttachmentsChange={setAtts} /></TooltipProvider>;
    }
    const { unmount } = render(<Harness />);
    expect(screen.getAllByRole('button', { name: 'Mark up shot.png' })).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Add a caption to shot.png' }));
    fireEvent.change(screen.getByRole('textbox', { name: /Caption for shot.png/ }), { target: { value: 'The broken header' } });
    fireEvent.keyDown(screen.getByRole('textbox', { name: /Caption for shot.png/ }), { key: 'Enter' });
    expect(screen.getByText('The broken header')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Edit the caption of shot.png' })).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Send' }) as HTMLButtonElement).disabled).toBe(false);
    unmount();
    render(<Harness upload />);
    expect(screen.getByText('40%')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Send' }) as HTMLButtonElement).disabled).toBe(true);
  });
});

const msg = (id: string, over: Partial<ChatMessage> = {}): ChatMessage => ({ id, kind: 'agent', authorName: 'Agent', authorId: 'c', text: `Message ${id}`, createdAt: '2026-11-29T14:00:00Z', ...over });

describe('MessageList, MessageRow', () => {
  it('lights a message that did not go in red, and draws the New messages line over the first unseen one', () => {
    const { container } = render(<TooltipProvider><MessageList label="Chat" messages={[msg("1"), msg("2", { kind: "user", delivery: "failed" }), msg("3")]} unreadFrom="3" rail={false} /></TooltipProvider>);
    const failed = container.querySelector('#message-2')!;
    expect(failed.className).toContain('bg-bad-soft');
    expect(failed.className).toContain('var(--bad)');
    const line = screen.getByRole('separator', { name: 'New messages' });
    expect(line.nextElementSibling!.id).toBe('message-3');
  });
  it('runs one author’s close messages together, not across a gap, a kind or a reply', () => {
    expect(continuesRun(msg('1'), msg('2', { createdAt: '2026-11-29T14:03:00Z' }))).toBe(true);
    expect(continuesRun(msg('1'), msg('2', { createdAt: '2026-11-29T14:30:00Z' }))).toBe(false);
    expect(continuesRun(msg('1'), msg('2', { kind: 'user' }))).toBe(false);
    expect(continuesRun(msg('1'), msg('2', { replyTo: { id: '1', authorName: 'Agent', text: 'x' } }))).toBe(false);
  });
  it('names a run once, keeps every message in one column, rules runs off and divides the day', () => {
    render(<MessageList label="Chat" me="me" messages={[msg('1'), msg('2', { createdAt: '2026-11-29T14:01:00Z' }), msg('3', { kind: 'user', authorId: 'me', authorName: 'Murillo' })]} />, { wrapper: TooltipProvider });
    const log = screen.getByRole('log', { name: 'Chat' });
    expect(within(log).getAllByText('Agent').length).toBe(1);
    expect(within(log).getAllByRole('separator').length).toBe(1);
    // Built for agents, not a messenger: the viewer's message is a row like the others, not a bubble on the other side.
    for (const row of log.querySelectorAll('[data-slot=message-row]')) expect(row.className).not.toContain('reverse');
    // No rule between authors (it made the room around a row look uneven): a new author's rows have more room instead.
    for (const row of log.querySelectorAll('[data-slot=message-row]')) expect(row.className).not.toContain('border-t');
    expect(log.querySelector('#message-3')!.className).toContain('py-3');
    expect(log.querySelector('#message-2')!.className).toContain('py-1.5');
  });
  it("a failed message says Not delivered in its avatar's place: one press arms the mark, a second retries, any modifier turns it into Discard, pointing offers both", async () => {
    const onRetry = vi.fn(), onDiscard = vi.fn();
    render(<MessageRow message={msg('1', { delivery: 'failed' })} onRetry={onRetry} onDiscard={onDiscard} />, { wrapper: TooltipProvider });
    expect(screen.getByRole('alert').textContent).toBe('Not delivered');
    const mark = screen.getByRole('button', { name: /^Not delivered: press twice/ });
    fireEvent.click(mark);
    expect(onRetry).not.toHaveBeenCalled();
    expect(mark.getAttribute('aria-label')).toBe('Press again to retry');
    // Retry and Discard each in their own colour: Retry the info blue, Discard red.
    expect(mark.className).toContain('bg-info');
    fireEvent.click(mark);
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(mark.hasAttribute('data-armed')).toBe(false);
    fireEvent.click(mark, { shiftKey: true });
    expect(onDiscard).toHaveBeenCalledTimes(1);
    fireEvent.click(mark, { altKey: true });
    expect(onDiscard).toHaveBeenCalledTimes(2);
    fireEvent.pointerEnter(mark, { pointerType: 'mouse' });
    // Wherever the pointer is: off the mark, a held modifier turns it into Discard too.
    fireEvent.pointerLeave(mark, { pointerType: 'mouse' });
    act(() => mark.blur());
    fireEvent.keyDown(window, { key: 'Shift', shiftKey: true });
    expect(mark.getAttribute('aria-label')).toBe('Press to discard');
    expect(mark.className).toContain('bg-bad ');
    fireEvent.keyUp(window, { key: 'Shift', shiftKey: false });
    expect(mark.getAttribute('aria-label')).not.toBe('Press to discard');
    fireEvent.pointerEnter(mark, { pointerType: 'mouse' });
    fireEvent.keyDown(window, { key: 'Control', ctrlKey: true });
    expect(mark.getAttribute('aria-label')).toBe('Press to discard');
    fireEvent.keyUp(window, { key: 'Control', ctrlKey: false });
    expect(mark.getAttribute('aria-label')).not.toBe('Press to discard');
    fireEvent.click(await screen.findByRole('menuitem', { name: /Discard/ }, { timeout: 2000 }));
    expect(onDiscard).toHaveBeenCalledTimes(3);
  });
  it('a failed mark changes its fill with its icon, at once, and typing a capital in a field leaves it alone', () => {
    const onDiscard = vi.fn();
    render(<><input aria-label="Composer" /><MessageRow message={msg('1', { delivery: 'failed' })} onRetry={vi.fn()} onDiscard={onDiscard} /></>, { wrapper: TooltipProvider });
    const mark = screen.getByRole('button', { name: /^Not delivered: press twice/ });
    // no colour transition: a faded fill under a swapped icon is what glitched
    expect(mark.className).not.toMatch(/transition-(colors|all)\b/);
    expect(mark.className).toContain('transition-[box-shadow]');
    const field = screen.getByRole('textbox', { name: 'Composer' });
    fireEvent.keyDown(field, { key: 'Shift', shiftKey: true });
    fireEvent.keyDown(field, { key: 'A', shiftKey: true });
    expect(mark.hasAttribute('data-discard')).toBe(false);
    fireEvent.keyUp(field, { key: 'Shift', shiftKey: false });
    fireEvent.keyDown(window, { key: 'Alt', altKey: true });
    expect(mark.getAttribute('data-discard')).toBe('true');
    expect(mark.className).toContain('bg-bad ');
    fireEvent.keyUp(window, { key: 'Alt', altKey: false });
    expect(mark.hasAttribute('data-discard')).toBe(false);
  });
  it("a message to the agent carries the app's ticks after its time: one grey on its way, two grey waiting, two green once read", () => {
    expect(agentTicks('pending', 'Claude')).toEqual({ count: 1, read: false, label: 'Sending to Claude' });
    expect(agentTicks('held').count).toBe(2);
    const { rerender } = render(<MessageRow message={msg('1', { toAgent: 'queued' })} agentName="Claude" />, { wrapper: TooltipProvider });
    const ticks = screen.getByRole('img', { name: 'Queued for Claude' });
    expect(ticks.getAttribute('data-ticks')).toBe('2');
    expect(ticks.closest('header')).toBeTruthy();
    rerender(<MessageRow message={msg('1', { toAgent: 'delivered' })} agentName="Claude" head={false} />);
    const read = screen.getByRole('img', { name: 'Read by Claude' });
    expect(read.className).toContain('text-ok');
    expect(read.closest('header')).toBeNull();
    rerender(<MessageRow message={msg('1', { toAgent: 'delivered', delivery: 'failed' })} agentName="Claude" />);
    expect(screen.queryByRole('img', { name: 'Read by Claude' })).toBeNull();
  });
  it('every state is as tall: sending and failed add no line, and a continued row shows its mark small in the avatar column', () => {
    const { rerender } = render(<MessageRow message={msg('1', { delivery: 'sending' })} />, { wrapper: TooltipProvider });
    expect(screen.getByRole('status', { name: 'Sending' }).className).toContain('size-9');
    expect(document.querySelector('[data-slot=chip]')).toBeNull();
    expect(document.querySelector('[data-slot=message-row]')!.className).not.toContain('opacity');
    rerender(<MessageRow message={msg('1', { delivery: 'sending' })} head={false} />);
    expect(screen.getByRole('status', { name: 'Sending' }).className).toContain('size-5');
    rerender(<MessageRow message={msg('1', { delivery: 'failed' })} head={false} onRetry={() => undefined} />);
    expect(screen.getByRole('button', { name: /^Not delivered: press twice/ }).className).toContain('size-5');
  });
  it('a status is a quiet line, with no author', () => {
    render(<MessageRow message={msg('s', { kind: 'status', text: 'Deploy **214** finished' })} />, { wrapper: TooltipProvider });
    expect(document.querySelector('[data-kind=status]')!.textContent).toContain('Deploy 214 finished');
    expect(screen.queryByText('Agent')).toBeNull();
  });
  it('scrolled up, new messages are counted on a pill that takes the reader back', () => {
    const { rerender } = render(<MessageList label="Chat" messages={[msg('1')]} />, { wrapper: TooltipProvider });
    const log = screen.getByRole('log');
    Object.defineProperties(log, { scrollHeight: { value: 1000, configurable: true }, clientHeight: { value: 200, configurable: true } });
    log.scrollTop = 100;
    fireEvent.scroll(log);
    rerender(<MessageList label="Chat" messages={[msg('1'), msg('2'), msg('3')]} />);
    fireEvent.click(screen.getByRole('button', { name: '2 new messages' }));
    expect(screen.queryByRole('button', { name: /new message/ })).toBeNull();
  });
});

describe('Composer: keys and a picked time', () => {
  it('carries tools on the send row: Add files, then the tools given, each putting its text at the caret', () => {
    function Harness() {
      const [v, setV] = React.useState('hi there');
      return <Composer value={v} onValueChange={setV} onSend={() => undefined} onAttachmentsChange={() => undefined}
        tools={(insert) => <ComposerTool label="Mention" shortcut="@" onClick={() => insert('@')}>@</ComposerTool>} />;
    }
    render(<Harness />);
    const field = screen.getByRole('textbox') as HTMLTextAreaElement;
    field.setSelectionRange(3, 3);
    const tools = [screen.getByRole('button', { name: 'Add files' }), screen.getByRole('button', { name: 'Mention' })];
    expect(tools[0].compareDocumentPosition(tools[1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(tools[1]);
    expect(field.value).toBe('hi @there');
  });
  it('shows the keys instead of spelling them out: a ↵ mark by Send, and Send and New line in its tooltip', async () => {
    render(<TooltipProvider><Composer value="Hi" onValueChange={() => undefined} onSend={() => undefined} /></TooltipProvider>);
    expect(screen.queryByText(/Enter to send/)).toBeNull();
    const send = screen.getByRole('button', { name: 'Send' });
    expect(send.getAttribute('aria-keyshortcuts')).toBe('Enter');
    // a tooltip opens on a focus a key moved
    fireEvent.keyDown(document.body, { key: 'Tab' });
    fireEvent.focus(send);
    const tip = await screen.findByRole('tooltip');
    expect(tip.textContent).toContain('New line');
  });
  it('schedules for a date and time picked in Send later, and refuses one already past', () => {
    expect(scheduledAt('2026-12-01', '09:30')!.getHours()).toBe(9);
    expect(scheduledAt('', '09:30')).toBeNull();
    const onSchedule = vi.fn();
    render(<TooltipProvider><Composer value="Later" onValueChange={() => undefined} onSend={() => undefined} later={{ onQueue: () => undefined, onSchedule }} /></TooltipProvider>);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Send later' }), { key: 'Enter' });
    fireEvent.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: /Pick a date and time/ }));
    const card = screen.getByRole('dialog', { name: 'Schedule the message' });
    expect(within(card).getByText(/^Sends /)).toBeTruthy();
    fireEvent.click(within(card).getByRole('button', { name: 'Schedule' }));
    expect(onSchedule).toHaveBeenCalledTimes(1);
    const at: Date = onSchedule.mock.calls[0][0];
    expect(at.getTime()).toBeGreaterThan(Date.now());
    expect(at.getMinutes()).toBe(0);
  });
});

describe('MarkdownComposer', () => {
  function Harness({ initial = 'ship it', onSend = () => undefined }: { initial?: string; onSend?(): void }) {
    const [v, setV] = React.useState(initial);
    return <TooltipProvider><MarkdownComposer value={v} onValueChange={setV} onSend={onSend} /></TooltipProvider>;
  }
  it('has no format bar or view switch: one plain field, and Enter sends (30 Nov 2026: "cut the markdown controls")', () => {
    const onSend = vi.fn();
    render(<Harness onSend={onSend} />);
    expect(screen.queryByRole('toolbar', { name: 'Formatting' })).toBeNull();
    expect(screen.queryByRole('button', { name: /formatted|Bold/i })).toBeNull();
    const field = screen.getByRole('textbox') as HTMLTextAreaElement;
    expect(field.tagName).toBe('TEXTAREA');
    fireEvent.keyDown(field, { key: 'b', code: 'KeyB', ctrlKey: true });
    expect(field.value).toBe('ship it');
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onSend).toHaveBeenCalled();
  });
  it('draws pasted Markdown under the field with every mark kept, the field clear over it', () => {
    render(<Harness initial={'**done** and *more*'} />);
    const field = screen.getByRole('textbox') as HTMLTextAreaElement;
    const drawn = document.querySelector<HTMLElement>('[data-slot=composer-backdrop]')!;
    expect(drawn.getAttribute('aria-hidden')).toBe('true');
    expect(drawn.textContent).toBe(field.value);
    expect(drawn.querySelector('[data-md=strong]')!.textContent).toBe('done');
    expect([...drawn.querySelectorAll('[data-md=mark]')].map((m) => m.textContent)).toContain('**');
    expect(field.className).toContain('text-transparent');
  });
  it('draws a table as a table, its button shows that table\'s Markdown and back, and the caret inside shows it too', () => {
    const md = 'Look:\n| Part | State |\n| --- | --- |\n| web | **live** |\nafter';
    render(<Harness initial={md} />);
    const field = screen.getByRole('textbox') as HTMLTextAreaElement;
    const under = () => document.querySelector<HTMLElement>('[data-slot=composer-backdrop]')!;
    const table = within(under()).getByRole('table', { hidden: true });
    expect(within(table).getAllByRole('columnheader', { hidden: true }).map((c) => c.textContent)).toEqual(['Part', 'State']);
    // the cell shows "live" bold, without its asterisks
    expect(within(table).getAllByRole('cell', { hidden: true }).map((c) => c.textContent)).toEqual(['web', 'live']);
    const toggle = document.querySelector<HTMLButtonElement>('[data-slot=composer-overlay] [data-slot=md-table-toggle]')!;
    expect(toggle.getAttribute('aria-label')).toBe('Show this table’s Markdown');
    fireEvent.click(toggle);
    expect(under().querySelector('[data-slot=md-table]')).toBeNull();
    expect(under().querySelector('[data-md="table mark"]')!.textContent).toContain('|');
    fireEvent.click(document.querySelector<HTMLButtonElement>('[data-slot=composer-overlay] [data-slot=md-table-toggle]')!);
    expect(under().querySelector('[data-slot=md-table]')).toBeTruthy();
    act(() => { field.focus(); field.setSelectionRange(md.indexOf('web'), md.indexOf('web')); document.dispatchEvent(new Event('selectionchange')); });
    expect(under().querySelector('[data-slot=md-table]')).toBeNull();
    act(() => { field.setSelectionRange(0, 0); document.dispatchEvent(new Event('selectionchange')); });
    expect(under().querySelector('[data-slot=md-table]')).toBeTruthy();
  });
  it('edits a drawn table\'s cell in place: its Markdown in a field, typed into its place in the text, Tab to the next cell', () => {
    const md = 'Look:\n| Part | State |\n| --- | --- |\n| web | **live** |\nafter';
    render(<Harness initial={md} />);
    const field = screen.getByRole('textbox', { name: /message/i }) as HTMLTextAreaElement;
    const over = document.querySelector<HTMLElement>('[data-slot=composer-overlay]')!;
    const cells = within(over).getAllByRole('cell');
    expect(cells.map((c) => c.textContent)).toEqual(['web', 'live']);
    fireEvent.click(cells[1]);
    const input = over.querySelector<HTMLInputElement>('[data-slot=md-table-cell]')!;
    expect(input.value).toBe('**live**');
    expect(document.activeElement).toBe(input);
    fireEvent.change(input, { target: { value: '**down**' } });
    expect(field.value).toBe(md.replace('**live**', '**down**'));
    // the table stays a table while a cell is written in
    expect(document.querySelector('[data-slot=composer-backdrop] [data-slot=md-table]')).toBeTruthy();
    fireEvent.keyDown(input, { key: 'Tab', shiftKey: true });
    const back = over.querySelector<HTMLInputElement>('[data-slot=md-table-cell]')!;
    expect(back.value).toBe('web');
    fireEvent.keyDown(back, { key: 'Escape' });
    expect(over.querySelector('[data-slot=md-table-cell]')).toBeNull();
    expect(document.activeElement).toBe(field);
  });
  it('the table button shows the table even with the caret in it, taking the caret out of the table (30 Nov 2026: "clicking button does nothing")', () => {
    const md = 'Look:\n| Part | State |\n| --- | --- |\n| web | live |\nafter';
    render(<Harness initial={md} />);
    const field = screen.getByRole('textbox', { name: /message/i }) as HTMLTextAreaElement;
    const under = () => document.querySelector<HTMLElement>('[data-slot=composer-backdrop]')!;
    act(() => { field.focus(); field.setSelectionRange(md.indexOf('web'), md.indexOf('web')); document.dispatchEvent(new Event('selectionchange')); });
    expect(under().querySelector('[data-slot=md-table]')).toBeNull();
    const button = document.querySelector<HTMLButtonElement>('[data-slot=md-table-toggle]')!;
    expect(button.getAttribute('aria-label')).toBe('Show this table as a table');
    act(() => { fireEvent.click(button); });
    expect(under().querySelector('[data-slot=md-table]')).toBeTruthy();
    expect(field.selectionStart).toBe(md.indexOf('after'));
    expect(document.activeElement).toBe(field);
    // and back to its Markdown, then to the table again, with the caret out of it
    act(() => { fireEvent.click(document.querySelector<HTMLButtonElement>('[data-slot=md-table-toggle]')!); });
    expect(under().querySelector('[data-slot=md-table]')).toBeNull();
    act(() => { fireEvent.click(document.querySelector<HTMLButtonElement>('[data-slot=md-table-toggle]')!); });
    expect(under().querySelector('[data-slot=md-table]')).toBeTruthy();
  });
  it('the layer over the field only follows the field\'s scroll, and a wheel over a table scrolls the field (30 Nov 2026: "the table breaking on scroll")', () => {
    render(<Harness initial={'| a |\n| --- |\n| 1 |\n\n\n\nend'} />);
    const field = screen.getByRole('textbox') as HTMLTextAreaElement;
    const over = document.querySelector<HTMLElement>('[data-slot=composer-overlay]')!;
    for (const el of [field, over]) Object.defineProperty(el, 'scrollTop', { value: 0, writable: true });
    field.scrollTop = 30;
    over.scrollTop = 80; // as a cell brought into view would
    fireEvent.scroll(over);
    expect(over.scrollTop).toBe(30);
    expect(field.scrollTop).toBe(30);
    fireEvent.wheel(within(over).getByRole('table'), { deltaY: 40 });
    expect(field.scrollTop).toBe(70);
  });
  it('each header has an arrow that aligns its column left, centre or right, written into the separator', async () => {
    const md = '| Part | State |\n| --- | --- |\n| web | live |';
    render(<Harness initial={md} />);
    const field = screen.getByRole('textbox', { name: /message/i }) as HTMLTextAreaElement;
    const arrows = document.querySelectorAll<HTMLButtonElement>('[data-slot=composer-overlay] [data-slot=md-table-align]');
    expect(arrows).toHaveLength(2);
    fireEvent.keyDown(arrows[1], { key: 'Enter' });
    const menu = await screen.findByRole('menu');
    expect(within(menu).getAllByRole('menuitemradio').map((i) => i.textContent)).toEqual(['Left', 'Centre', 'Right']);
    fireEvent.click(within(menu).getByRole('menuitemradio', { name: 'Right' }));
    expect(field.value).toBe('| Part | State |\n| --- | ---: |\n| web | live |');
    const cells = document.querySelectorAll('[data-slot=composer-overlay] [role=cell]');
    expect(cells[1].getAttribute('data-align')).toBe('right');
  });
  it('draws a divider as a line, and its dashes when the caret is on it', () => {
    const md = 'a\n\n---\nb';
    render(<Harness initial={md} />);
    const field = screen.getByRole('textbox') as HTMLTextAreaElement;
    const under = () => document.querySelector<HTMLElement>('[data-slot=composer-backdrop]')!;
    expect(under().querySelector('[data-slot=md-rule]')).toBeTruthy();
    expect(under().textContent).toBe(md.replace('---\n', '---'));
    act(() => { field.focus(); field.setSelectionRange(md.indexOf('---') + 1, md.indexOf('---') + 1); document.dispatchEvent(new Event('selectionchange')); });
    expect(under().querySelector('[data-slot=md-rule]')).toBeNull();
    expect(under().querySelector('[data-md=mark]')!.textContent).toBe('---');
  });
  it('the corner button shows the Markdown with a code sign and the table with a table sign; the send-row button shows formatted text while drawn, plain text while plain', () => {
    render(<Harness initial={'| a |\n| --- |\n| 1 |'} />);
    const corner = document.querySelector<HTMLButtonElement>('[data-slot=md-table-toggle]')!;
    expect(corner.querySelector('svg')!.getAttribute('class')).toContain('lucide-code-xml');
    fireEvent.click(corner);
    expect(document.querySelector('[data-slot=md-table-toggle] svg')!.getAttribute('class')).toContain('lucide-table');
    expect(screen.getByRole('button', { name: 'Markdown is drawn: show it plain' }).querySelector('svg')!.getAttribute('class')).toContain('lucide-bold');
    fireEvent.click(screen.getByRole('button', { name: 'Markdown is drawn: show it plain' }));
    expect(screen.getByRole('button', { name: 'Draw the Markdown' }).querySelector('svg')!.getAttribute('class')).toContain('lucide-type');
  });
  it('the send row\'s tools are in groups, each set apart by a line: what goes in the message, formatting, the finish line (2 Dec 2026)', () => {
    render(<Harness initial="**done**" />);
    const groups = [...document.querySelectorAll<HTMLElement>('[data-slot=composer-actions] [data-slot=composer-tool-group]')];
    const names = groups.map((g) => g.getAttribute('aria-label'));
    expect(names).toContain('Formatting');
    expect(names.indexOf('Formatting')).toBe(names.length - 1 - (names.includes('Finish line') ? 1 : 0));
    const formatting = groups.find((g) => g.getAttribute('aria-label') === 'Formatting')!;
    expect(formatting.getAttribute('role')).toBe('group');
    expect(formatting.querySelector('button[aria-label="Markdown is drawn: show it plain"]')).toBeTruthy();
  });
  it('the Markdown button on the send row turns the drawing off and on', () => {
    render(<Harness initial="**done**" />);
    const toggle = screen.getByRole('button', { name: 'Markdown is drawn: show it plain' });
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(toggle.closest('[data-slot=composer-actions]')).toBeTruthy();
    fireEvent.click(toggle);
    expect(document.querySelector('[data-slot=composer-backdrop]')).toBeNull();
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).className).not.toContain('text-transparent');
    fireEvent.click(screen.getByRole('button', { name: 'Draw the Markdown' }));
    expect(document.querySelector('[data-slot=composer-backdrop]')).toBeTruthy();
  });
});

describe('AttachmentTile', () => {
  it('a failed upload is retried from its own mark (pressed twice), discarded with a modifier, and removed from its top right corner', () => {
    const onRetry = vi.fn(), onRemove = vi.fn();
    render(<TooltipProvider><ul><AttachmentTile name="backup.tar.gz" size={9_000_000} upload={{ status: 'error', progress: 100, error: 'Too large' }} onRetry={onRetry} onRemove={onRemove} /></ul></TooltipProvider>);
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    const mark = screen.getByRole('button', { name: /^Upload failed: press twice/ });
    fireEvent.click(mark);
    expect(onRetry).not.toHaveBeenCalled();
    fireEvent.click(mark);
    expect(onRetry).toHaveBeenCalledTimes(1);
    fireEvent.click(mark, { shiftKey: true });
    expect(onRemove).toHaveBeenCalledTimes(1);
    const remove = screen.getByRole('button', { name: 'Remove backup.tar.gz' });
    // On a file as on a picture, round and off the top right corner (30 Nov 2026).
    expect(remove.closest('[data-slot=attachment-tile][data-kind=file]')).toBeTruthy();
    expect(remove.className).toMatch(/-top-3/);
    expect(remove.className).toMatch(/-right-3/);
    // 32 px with a mouse, 40 under a finger
    expect(remove.className).toContain('size-8');
    expect(remove.className).toContain('pointer-coarse:size-10');
  });
  it('every file is the same tile as a picture: a square (its icon and type), its name, its type and size under it', () => {
    render(<TooltipProvider><ul><AttachmentTile name="release-notes.md" size={1_200} onRemove={() => undefined} /><AttachmentTile name="board.png" size={1} previewUrl="data:image/png;base64,AA==" onRemove={() => undefined} /></ul></TooltipProvider>);
    const [file, pic] = [...document.querySelectorAll<HTMLElement>('[data-slot=file-tile]')];
    expect(file.className).toBe(pic.className.replace('picture', 'file'));
    expect(file.querySelector('.aspect-square [data-slot=file-tile-icon]')!.textContent).toBe('MD');
    expect(file.textContent).toContain('MD · 1.2 KB');
  });
});

describe('AttachmentTile picture controls', () => {
  it('hang off the picture\'s corners, round, so the picture stays in view', () => {
    render(<TooltipProvider><ul><AttachmentTile name="board.png" size={1} previewUrl="data:image/png;base64,AA==" onCaptionChange={() => undefined} onDraw={() => undefined} onRemove={() => undefined} /></ul></TooltipProvider>);
    for (const [name, corner] of [['Remove board.png', /-top-3 .*-right-3|-right-3 .*-top-3/], ['Mark up board.png', /-bottom-3 .*-left-3/]] as const) {
      const b = screen.getAllByRole('button', { name }).find((e) => e.className.includes('absolute'))!;
      expect(b.className).toMatch(corner);
      expect(b.className).toContain('rounded-full');
    }
  });
});

describe('MessageList as a virtual list', () => {
  const many = (n: number): ChatMessage[] => Array.from({ length: n }, (_, i) => ({
    id: `v${i}`, kind: i % 3 ? 'agent' : 'user', authorName: i % 3 ? 'Claude' : 'Murillo', authorId: i % 3 ? 'bot' : 'me', text: `Message number ${i}`,
    createdAt: new Date(Date.UTC(2026, 10, 1 + Math.floor(i / 50), 9, i % 50)).toISOString(),
  }));
  it('draws only a window of a long thread, with spacers for the rest', () => {
    const { container } = render(<MessageList label="Chat" messages={many(400)} me="me" rail={false} />, { wrapper: TooltipProvider });
    const drawn = container.querySelectorAll('[data-slot=message-row]').length;
    expect(drawn).toBeGreaterThan(0);
    expect(drawn).toBeLessThan(100);
    expect(container.querySelector('[data-virtual]')).toBeTruthy();
    expect(container.querySelector('[data-slot=message-list-before], [data-slot=message-list-after]')).toBeTruthy();
  });
  it('a short thread is drawn whole', () => {
    const { container } = render(<MessageList label="Chat" messages={many(30)} me="me" rail={false} />, { wrapper: TooltipProvider });
    expect(container.querySelectorAll('[data-slot=message-row]').length).toBe(30);
    expect(container.querySelector('[data-virtual]')).toBeNull();
  });
  it('going to a message that is not drawn draws it and lights it', async () => {
    const ref = React.createRef<MessageListHandle>();
    const { container } = render(<MessageList ref={ref} label="Chat" messages={many(400)} me="me" rail={false} />, { wrapper: TooltipProvider });
    const far = container.querySelector('#message-v0') ? 'v399' : 'v0';
    expect(container.querySelector(`#message-${far}`)).toBeNull();
    act(() => ref.current!.jumpTo(far));
    await waitFor(() => expect(container.querySelector(`#message-${far}`)).toBeTruthy());
    await waitFor(() => expect(container.querySelector(`#message-${far}`)!.className).toContain('bg-info-soft'));
  });
});
