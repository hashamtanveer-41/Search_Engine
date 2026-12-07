// Agent-to-agent messages: what the app posts in both chats when one project's agent messages another's, one line,
// `📨 **To the agent of "Planner"** (straight through):` and the message (its reader is the app's agentMessage.ts, carried over).
// Drawn as a message, not a card (1 Dec 2026: "i dont think cards looks good here", "a slight design difference to know this message
// is different"): its direction (a paper plane going out, the same plane turned round coming in) takes the avatar's place and holds its menu; the other workspace takes the
// author's, as the message's name, after To or From and in a chip that goes straight to its other half (or opens the workspace);
// how it went and the time follow, quieter, all on one line; and the message itself is the chat's Markdown beside a thin rule in the agent's violet. The rail marks one the same way (message-rail, kind "peer": violet, in a shape of its own).
//
//   const peer = readAgentMessage(m.text, bot);
//   {peer && <AgentMessageHead peer={peer} onShow={…} onOpen={…} />}
import * as React from 'react';
import { ArrowUpRight, Copy, Link2, Locate, Send } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from '../base/button';
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '../base/dropdown-menu';
import { Markdown } from '../derived/markdown';
import { Avatar, AvatarFallback } from '../base/avatar';
import { WorkspaceName } from './workspace-name';

export interface AgentMessage {
  /** "sent" in the sender's chat ("To the agent of …"), "received" in the receiver's ("From the agent of …"). */
  direction: 'sent' | 'received';
  /** The other project's name. */
  peer: string;
  /** How it went: "straight through", "approved by ann", "…, waiting for its current step". */
  how: string;
  /** The message itself, as the agent wrote it. */
  body: string;
}

const LINE = /^📨 \*\*(To|From) the agent of "(.+?)"\*\* \(([^)\n]*)\):\n\n([\s\S]*)$/u;

/** The card a chat message is, or null for any other. Only the app's own post (a bot's) counts, never a person who typed the same words. */
export function readAgentMessage(text: string, bot: boolean): AgentMessage | null {
  if (!bot) return null;
  const m = LINE.exec(text);
  if (!m) return null;
  return { direction: m[1] === 'To' ? 'sent' : 'received', peer: m[2], how: m[3].trim(), body: m[4].trim() };
}

/** Markdown read as the words it shows, on one line: for the rail's row. */
export function agentMessagePreview(body: string): string {
  return body
    .replace(/```[^\n]*\n?/g, '')
    .replace(/!?\[([^\]\n]*)\]\([^)\s]*\)/g, '$1')
    .replace(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g, '$2')
    .replace(/`([^`\n]*)`/g, '$1')
    .replace(/^[ \t]*(?:[-*+]|\d+\.)[ \t]+/gm, '')
    .replace(/^[ \t]*(?:#{1,6}|>)[ \t]*/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export const agentMessageTitle = (card: Pick<AgentMessage, 'direction' | 'peer'>) => (card.direction === 'sent' ? `Sent to ${card.peer}` : `From ${card.peer}`);

/** The rule a message between agents has beside it: the one difference in how its body is drawn. */
export const AGENT_MESSAGE_RULE = 'border-s-2 border-who-agent-line ps-3';

/** What can be done with a message between agents: its icon's menu, and where its chip goes. All but copying are the app's. */
export interface AgentMessageActions {
  /** Shows its other half in the other workspace's chat (the chip goes there); absent when that chat is not open. */
  onShow?(): void;
  /** Opens the other workspace (the chip goes there when its other half cannot be shown). */
  onOpen?(): void;
  /** Copies a link to this message. */
  onCopyLink?(): void;
  /** Whether the two agents wait for a person before each message, and changing it. */
  askFirst?: { value: boolean; onChange(value: boolean): void };
}

export interface AgentMessageHeadProps extends Pick<AgentMessageActions, 'onShow' | 'onOpen'> {
  peer: Pick<AgentMessage, 'direction' | 'peer' | 'how'>;
  /** The other workspace's agent: its mark is that workspace's identity, before its name in the chip. */
  provider?: string | null;
}

/** In the avatar's place: which way it went, as one pair (1 Dec 2026: "from and to one should be similar"; he chose this pair of
 *  six), the paper plane going out or the same plane turned round coming in, on the agent's violet; pressed, its menu
 *  (1 Dec 2026: "click on the icon to show the menu"): its other half, the other workspace, copying it or a link, and whether
 *  the two agents ask first. */
function AgentMessageMark({ peer, actions = {} }: { peer: Pick<AgentMessage, 'direction' | 'peer' | 'body'>; actions?: AgentMessageActions }) {
  const sent = peer.direction === 'sent';
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" data-slot="agent-message-mark" aria-label={`${sent ? 'Sent to' : 'From'} ${peer.peer}: menu`} className="rounded-full outline-none ui-focus">
          <Avatar className="size-9">
            <AvatarFallback className="bg-who-agent-soft text-who-agent-ink transition-colors hover:bg-who-agent-line"><AgentMessageIcon direction={peer.direction} className="size-4" /></AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">{peer.direction === 'sent' ? `Sent to ${peer.peer}'s agent` : `From ${peer.peer}'s agent`}</DropdownMenuLabel>
        {actions.onShow && <DropdownMenuItem onSelect={actions.onShow}><Locate />Show it in {peer.peer}</DropdownMenuItem>}
        {actions.onOpen && <DropdownMenuItem onSelect={actions.onOpen}><ArrowUpRight />Open {peer.peer}</DropdownMenuItem>}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void navigator.clipboard?.writeText(peer.body)}><Copy />Copy the message</DropdownMenuItem>
        {actions.onCopyLink && <DropdownMenuItem onSelect={actions.onCopyLink}><Link2 />Copy a link to it</DropdownMenuItem>}
        {actions.askFirst && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuCheckboxItem checked={actions.askFirst.value} onCheckedChange={(v) => actions.askFirst!.onChange(v === true)}>Ask me before they message</DropdownMenuCheckboxItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Which way a message between agents went: the paper plane going out, or the same plane turned round, coming in. */
export function AgentMessageIcon({ direction, className }: { direction: AgentMessage['direction']; className?: string }) {
  return <Send aria-hidden data-direction={direction} className={cn(direction === 'received' && 'rotate-180', className)} />;
}

/** The header's name for a message between agents, in order: To or From (quiet), the other workspace (the name, in a chip that goes straight
 *  to its other half, or opens it), then how it went (quiet). Every part is centred on the one line; the time follows it in the row's header. */
function AgentMessageHead({ peer, provider = 'claude', onShow, onOpen }: AgentMessageHeadProps) {
  const sent = peer.direction === 'sent';
  const go = onShow ?? onOpen;
  return (
    <span data-slot="agent-message-head" data-direction={peer.direction} className="flex min-w-0 items-center gap-1.5">
      <span className="shrink-0 text-xs font-medium text-muted-foreground">{sent ? 'To' : 'From'}</span>
      <Button type="button" variant="secondary" size="xs" data-agent-message-peer disabled={!go} onClick={go}
        aria-label={onShow ? `${peer.peer}: show its other half` : onOpen ? `Open ${peer.peer}` : peer.peer}
        className="min-w-0 gap-1.5 bg-muted text-sm font-semibold text-foreground disabled:opacity-100">
        <WorkspaceName name={peer.peer} agent={provider} className="gap-1.5" />
      </Button>
      <span className="truncate text-xs text-muted-foreground">{peer.how}</span>
      <span aria-hidden className="text-xs text-muted-foreground">·</span>
    </span>
  );
}

export interface AgentMessageApprovalProps {
  /** The workspace it would go to. */
  to: string;
  /** Why it waits for a person ("Docs runtime asks you first"). */
  why: string;
  /** The message, as the agent wrote it (Markdown). */
  body: string;
  provider?: string | null;
  onSend(): void;
  onDiscard(): void;
}

/** A message between agents waiting for a person: where it would go and why it waits, the message as it would be sent (cut at a few lines,
 *  Show all), and Send or Don't send. Drawn at the top of the box you answer in, as the agent's question is. */
function AgentMessageApproval({ to, why, body, provider = 'claude', onSend, onDiscard }: AgentMessageApprovalProps) {
  const [whole, setWhole] = React.useState(false);
  const text = React.useRef<HTMLDivElement>(null);
  const [long, setLong] = React.useState(() => body.length > 280 || body.split('\n').length > 4);
  React.useLayoutEffect(() => {
    const el = text.current;
    if (el && el.scrollHeight > 0) setLong(el.scrollHeight > el.clientHeight + 1 || whole);
  }, [body, whole]);
  return (
    <section data-slot="agent-message-approval" aria-label={`Send to ${to}?`} className="grid gap-2.5 p-3">
      <header className="flex min-w-0 items-center gap-2">
        <span className="grid size-6 shrink-0 place-items-center rounded-md bg-who-agent-soft text-who-agent-ink"><AgentMessageIcon direction="sent" className="size-3.5" /></span>
        <span className="flex min-w-0 items-center gap-1.5 text-sm font-semibold">
          Send to
          <WorkspaceName name={to} agent={provider} className="h-6 gap-1.5 rounded-md bg-muted px-1.5" />?
        </span>
        <span className="ms-auto truncate text-xs text-muted-foreground">{why}</span>
      </header>
      <div ref={text} data-slot="agent-message-approval-body" className={cn('relative overflow-hidden', AGENT_MESSAGE_RULE, !whole && 'max-h-[5lh]')}>
        <Markdown source={body} className="text-sm" />
      </div>
      <footer className="flex items-center gap-2">
        {long && <Button variant="ghost" size="sm" className="-ms-2 text-muted-foreground" onClick={() => setWhole((v) => !v)}>{whole ? 'Show less' : 'Show all'}</Button>}
        <Button variant="ghost" size="sm" className="ms-auto" onClick={onDiscard}>Don't send</Button>
        <Button size="sm" onClick={onSend}><Send />Send</Button>
      </footer>
    </section>
  );
}

export { AgentMessageHead, AgentMessageMark, AgentMessageApproval };
