// A message between two projects' agents: read from the app's line, drawn as a message named by the other workspace, linked to its other
// half in the other chat, and marked in the rail and its pane.
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AgentMessageApproval, readAgentMessage, agentMessagePreview } from './agent-message';
import { MessageList, MessageRow, continuesRun, type ChatMessage } from './message-list';
import { TooltipProvider } from '../base/tooltip';
import { MessageRail } from './message-rail/message-rail';
import type { RailMessage } from './message-rail/types';

afterEach(cleanup);

const SENT = '📨 **To the agent of "Planner"** (straight through):\n\nA correction to my point 2: you are **right**, and I was wrong.\n\nRevisits are fast only because of the cache.';
const FROM = '📨 **From the agent of "Planner"** (approved by ann):\n\nThanks for checking.';

describe('reading the line', () => {
  it('reads which way it went, the other project, how, and the message', () => {
    expect(readAgentMessage(SENT, true)).toEqual({ direction: 'sent', peer: 'Planner', how: 'straight through', body: 'A correction to my point 2: you are **right**, and I was wrong.\n\nRevisits are fast only because of the cache.' });
    expect(readAgentMessage(FROM, true)).toMatchObject({ direction: 'received', peer: 'Planner', how: 'approved by ann', body: 'Thanks for checking.' });
  });
  it('is no card from a person who typed the same words, nor for any other message', () => {
    expect(readAgentMessage(SENT, false)).toBeNull();
    expect(readAgentMessage('Tests: **24 pass**.', true)).toBeNull();
  });
  it('previews the message as the words it shows, on one line', () => {
    expect(agentMessagePreview('See **04e579b** in [the doc](https://x.y)\n- one\n- `two`')).toBe('See 04e579b in the doc one two');
  });
});

describe('in the thread', () => {
  const at = new Date().toISOString();
  const row = (m: Partial<ChatMessage> & { id: string; text: string }) => ({ kind: 'agent' as const, authorName: 'Claude', authorId: 'a', createdAt: at, ...m });
  it('is a message, not a card: the other workspace is its name after To or From, how it went beside it, and a thin rule by the text', () => {
    render(<MessageRow message={row({ id: 's', text: SENT, peerLink: 'x1' })} botMark={<span data-testid="claude" />} />, { wrapper: TooltipProvider });
    const r = document.querySelector<HTMLElement>('[data-slot="message-row"]')!;
    expect(r.dataset.peer).toBe('sent');
    expect(r.dataset.peerLink).toBe('x1');
    expect(document.querySelector('[data-slot="agent-message-card"]')).toBeNull();
    const head = r.querySelector('[data-slot="agent-message-head"]')!;
    expect(head.textContent).toBe('ToPlannerstraight through·');
    // which way it went takes the avatar's place, not the agent's mark; the header's parts are centred on one line
    expect(r.querySelector('[data-slot="agent-message-mark"] svg')).not.toBeNull();
    expect(screen.queryByTestId('claude')).toBeNull();
    expect(r.querySelector('header')!.className).toContain('items-center');
    expect(head.querySelector('[data-agent-message-peer]')!.className).toContain('font-semibold');
    // the other workspace written the one way (WorkspaceName): its agent's mark, then its name, in its chip
    const name = head.querySelector('[data-agent-message-peer] [data-slot="workspace-name"]')!;
    expect(name.firstElementChild!.getAttribute('data-slot')).toBe('workspace-name-mark');
    expect(name.lastElementChild!.textContent).toBe('Planner');
    expect(r.getAttribute('aria-label')).toBe('Claude, to Planner');
    const body = r.querySelector<HTMLElement>('[data-message-body]')!;
    expect(body.className).toContain('border-s-2');
    expect(body.querySelector('strong')?.textContent).toBe('right');
    expect(r.textContent).not.toContain('📨');
  });
  it('its chip goes straight to its other half; its icon (the paper plane, turned round for one coming in) holds the menu', () => {
    const show = vi.fn(), open = vi.fn(), link = vi.fn(), ask = vi.fn();
    render(<MessageRow message={row({ id: 'r', text: FROM, peerLink: 'x1' })} peerActions={{ onShow: show, onOpen: open, onCopyLink: link, askFirst: { value: false, onChange: ask } }} />, { wrapper: TooltipProvider });
    fireEvent.click(screen.getByRole('button', { name: 'Planner: show its other half' }));
    expect(show).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[data-slot="popover-content"]')).toBeNull();
    const icon = screen.getByRole('button', { name: 'From Planner: menu' });
    expect(icon.querySelector('svg')!.getAttribute('class')).toMatch(/lucide-send.*rotate-180|rotate-180.*lucide-send/);
    fireEvent.keyDown(icon, { key: 'Enter' });
    const items = Array.from(document.querySelectorAll('[role=menuitem], [role=menuitemcheckbox]'), (i) => i.textContent);
    expect(items).toEqual(['Show it in Planner', 'Open Planner', 'Copy the message', 'Copy a link to it', 'Ask me before they message']);
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Ask me before they message' }));
    expect(ask).toHaveBeenCalledWith(true);
  });
  it('without its other half to show, its chip opens the other workspace', () => {
    const open = vi.fn();
    render(<MessageRow message={row({ id: 's', text: SENT })} peerActions={{ onOpen: open }} />, { wrapper: TooltipProvider });
    fireEvent.click(screen.getByRole('button', { name: 'Open Planner' }));
    expect(open).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Sent to Planner: menu' }).querySelector('svg')!.getAttribute('class')).not.toContain('rotate-180');
  });
  it('a message waiting for a person: where it would go, why it waits, the message, and Send or Don\'t send', () => {
    const send = vi.fn(), discard = vi.fn();
    render(<AgentMessageApproval to="Planner" why="Docs runtime asks you first" body="Could you load **three** lessons?" onSend={send} onDiscard={discard} />);
    const card = screen.getByRole('region', { name: 'Send to Planner?' });
    expect(card.textContent).toContain('Docs runtime asks you first');
    expect(card.querySelector('[data-slot="agent-message-approval-body"] strong')?.textContent).toBe('three');
    fireEvent.click(screen.getByRole('button', { name: "Don't send" }));
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect([discard.mock.calls.length, send.mock.calls.length]).toEqual([1, 1]);
  });
  it('a person typing those words is a plain message', () => {
    render(<MessageRow message={row({ id: 'b', kind: 'user', authorName: 'Sara', authorId: 's', text: FROM })} />, { wrapper: TooltipProvider });
    expect(document.querySelector('[data-slot="agent-message-head"]')).toBeNull();
  });
  it('always has its header, even straight after the same author', () => {
    expect(continuesRun(row({ id: '1', text: 'Done.' }), row({ id: '2', text: SENT }))).toBe(false);
    expect(continuesRun(row({ id: '1', text: 'Done.' }), row({ id: '2', text: 'And tests.' }))).toBe(true);
  });
});

describe('two chats linked by the messages between their agents', () => {
  const at = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
  const thread = (sent: boolean): ChatMessage[] => [
    { id: 'p1', kind: 'agent', authorName: 'Claude', authorId: 'a', text: sent ? SENT : FROM, createdAt: at(30), peerLink: 'x1' },
    { id: 'n1', kind: 'user', authorName: 'Murillo', authorId: 'me', text: 'Nice.', createdAt: at(5) },
  ];
  it('pointing at one says its link and does not light it; its other half is lit in the other chat', () => {
    const hover = vi.fn();
    const { rerender } = render(<MessageList label="A" messages={thread(true)} rail={false} onPeerHover={hover} />, { wrapper: TooltipProvider });
    const mine = document.querySelector<HTMLElement>('#message-p1')!;
    fireEvent.pointerOver(mine);
    expect(hover).toHaveBeenLastCalledWith('x1');
    expect(mine.className).not.toContain('bg-info-soft');
    fireEvent.pointerOver(document.querySelector('#message-n1')!);
    expect(hover).toHaveBeenLastCalledWith(null);
    rerender(<MessageList label="A" messages={thread(true)} rail={false} peerLit="x1" />);
    expect(document.querySelector('#message-p1')!.className).toContain('bg-info-soft');
    expect(document.querySelector('#message-n1')!.className).not.toContain('bg-info-soft');
  });
  it('says which way to scroll when the other half is off screen, laid over the thread, and goes to it when pressed', () => {
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const top = this.id === 'message-p1' ? -400 : 0;
      return { top, bottom: top + 100, left: 0, right: 100, width: 100, height: 100, x: 0, y: top, toJSON() {} } as DOMRect;
    });
    try {
      render(<MessageList label="B" messages={thread(false)} rail={false} peerLit="x1" />, { wrapper: TooltipProvider });
      const hint = screen.getByRole('button', { name: 'Scroll up to see it' });
      expect(hint.dataset.side).toBe('above');
      expect(hint.className).toContain('absolute');
      // in the colour of the lit message it points to, not a plain popover
      expect(hint.className).toMatch(/(^|\s)bg-info-soft(\s|$)/);
      expect(hint.className).toMatch(/(^|\s)text-info(\s|$)/);
      expect(hint.className).not.toContain('bg-popover');
    } finally { rect.mockRestore(); }
  });
});

describe('on the rail', () => {
  const height = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight');
  beforeAll(() => { Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return this.dataset?.slot === 'message-rail' ? 400 : 0; } }); });
  afterAll(() => { if (height) Object.defineProperty(HTMLElement.prototype, 'clientHeight', height); });
  const thread = (): RailMessage[] => Array.from({ length: 10 }, (_, i) => {
    const text = i === 3 ? SENT : i === 6 ? FROM : `Message ${i}`;
    return { id: `m${i}`, author: i === 6 ? 'Planner · agent' : 'Agent', authorId: 'a', kind: 'agent', text, peer: readAgentMessage(text, true) };
  });

  it('marks them in the agent\'s violet with a shape of their own (a longer tick with a chevron), apart from the agent\'s own messages', () => {
    render(<MessageRail messages={thread()} activeId={null} onJump={() => undefined} />);
    const ticks = Array.from(document.querySelectorAll<HTMLElement>('[data-rail-tick]'));
    expect(ticks.map((t) => t.dataset.railKind)).toEqual(['agent', 'agent', 'agent', 'peer', 'agent', 'agent', 'peer', 'agent', 'agent', 'agent']);
    expect(ticks[3].className).toContain('bg-who-agent');
    expect(ticks[0].className).toContain('bg-who-agent');
    // its shape: a chevron beside its tick, which the agent's own messages have not
    expect([...document.querySelectorAll<HTMLElement>('[data-rail-tick-head]')].map((h) => h.dataset.railTickHead)).toEqual(['to', 'from']);
    expect(parseFloat(ticks[3].style.width)).toBeGreaterThan(parseFloat(ticks[0].style.width));
  });
  it('a pane row says which way it went and shows the message, not the app\'s line', () => {
    render(<MessageRail messages={thread()} activeId="m3" onJump={() => undefined} />);
    fireEvent.keyDown(screen.getByRole('button', { name: /Conversation map/ }), { key: 'Enter' });
    const sent = document.querySelector<HTMLElement>('[data-rail-row="m3"]')!;
    expect(sent.querySelector('[data-rail-row-name]')!.textContent).toBe('To Planner');
    expect(sent.querySelector('[data-rail-row-name] svg')).not.toBeNull();
    expect(sent.textContent).toContain('A correction to my point 2: you are right');
    expect(sent.textContent).not.toContain('📨');
    expect(sent.getAttribute('aria-label')).toMatch(/^Agent, sent to Planner's agent: A correction/);
    expect(document.querySelector('[data-rail-row="m6"] [data-rail-row-name]')!.textContent).toBe('From Planner');
    expect(sent.querySelector<HTMLElement>('[data-rail-row-tick]')!.dataset.railRowHead).toBe('to');
    expect(document.querySelector<HTMLElement>('[data-rail-row="m2"] [data-rail-row-tick]')!.dataset.railRowHead).toBeUndefined();
  });
});
