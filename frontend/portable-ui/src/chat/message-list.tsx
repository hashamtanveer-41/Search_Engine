// MessageList: a conversation with agents, read top to bottom, every message in one column as a row (not a
// bubble on one side or the other): the author's avatar (an agent's mark for a bot), name and time, then the
// text as Markdown at the column's width, its files, the message it replies to, or an agent's question as a
// card. Messages from the same author a few minutes apart run together under one name; runs are ruled off;
// a new day gets a divider. While sending a message is faded; one that failed says "Not delivered" with
// Retry and Discard. A status (a deploy finished, an alert) is a quiet line. The list keeps to the newest
// while the reader is there; scrolled up, new messages add to a "N new" pill that takes them back. Hover or
// focus a row for its actions. From eight messages on, the rail (MessageRail) runs down the end edge.
//
//   <MessageList label="Chat with the agent" messages={thread} me={user.id} renderActions={(m) => <MessageActions mode="toolbar" actions={…} />} />
import * as React from 'react';
import { ArrowDown, ArrowUp, Check, CheckCheck, CornerUpLeft, Info } from 'lucide-react';
import { cn } from '../lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '../base/avatar';
import { Button } from '../base/button';
import { Popover, PopoverAnchor, PopoverContent } from '../base/popover';
import { useHeld } from '../lib/use-held';
import { FailedMark } from './failed-mark';
import { Tooltip, TooltipContent, TooltipTrigger } from '../base/tooltip';
import { Spinner } from '../derived/spinner';
import { Markdown } from '../derived/markdown';
import { AGENT_MESSAGE_RULE, AgentMessageHead, AgentMessageMark, readAgentMessage, type AgentMessage, type AgentMessageActions } from './agent-message';
import { AttachmentGallery, type LightboxItem } from '../derived/lightbox';
import { Timestamp } from '../derived/timestamp';
import { MessageRail, MIN_MESSAGES_FOR_RAIL } from './message-rail/message-rail';
import { railSpan, type RailMention, type RailViewport } from './message-rail/rail-math';
import type { MessageRailProps } from './message-rail/types';
import { AddToChatButton, AnnotationEditor, AnnotationPin, MessageQuote, type PendingQuote, type SentQuote } from './annotations/annotations';
import { passageAt, passageOf, rangeIn, type QuoteRange } from './annotations/passage';
import { paintPassages } from './annotations/highlights';

export interface ChatMessage {
  id: string;
  kind: 'user' | 'agent' | 'system' | 'status';
  authorName: string;
  authorId: string | number | null;
  avatarUrl?: string;
  /** Markdown. */
  text: string;
  /** ISO 8601. */
  createdAt: string;
  attachments?: readonly LightboxItem[];
  replyTo?: { id: string; authorName: string; text: string } | null;
  delivery?: 'sent' | 'sending' | 'failed';
  /** A message to the agent, once sent: on its way, waiting (queued in its step, held behind its question), or the
   *  agent has it (delivered; handled by the app). Drawn as ticks after the time. */
  toAgent?: AgentDelivery;
  /** What the server resolved: a mention of the viewer is amber on the rail. */
  mentions?: readonly RailMention[];
  /** The annotations this message carried when it was sent: a card over its text, each going to its passage. */
  quotes?: readonly SentQuote[];
  /** Drawn in place of the text: an agent's question card. */
  card?: React.ReactNode;
  /** A message between two projects' agents: the id both chats' copies share, so each can find its other half. */
  peerLink?: string;
}

/** How long apart two messages of one author can be and still run together. */
export const RUN_GAP_MS = 5 * 60_000;

/** Whether `m` continues the run of `prev`: same author, same kind, same day, close in time. */
export function continuesRun(prev: ChatMessage | undefined, m: ChatMessage): boolean {
  if (!prev || prev.kind === 'status' || m.kind === 'status' || prev.kind !== m.kind) return false;
  if (String(prev.authorId) !== String(m.authorId) || prev.authorName !== m.authorName) return false;
  // A message between agents always has its header: its name is the other workspace.
  if (AGENT_LINE.test(prev.text) || AGENT_LINE.test(m.text)) return false;
  const a = Date.parse(prev.createdAt), b = Date.parse(m.createdAt);
  return sameDay(a, b) && b - a < RUN_GAP_MS && !m.replyTo;
}

const AGENT_LINE = /^📨 \*\*(To|From) the agent of /u;
const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();

/** CSS.escape where there is one (a test's DOM has none): ids here are plain, so quoting is enough. */
const esc = (s: string) => (globalThis.CSS?.escape ? globalThis.CSS.escape(s) : s.replace(/(["\\#.:\[\]])/g, '\\$1'));

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';

export interface MessageRowProps {
  message: ChatMessage;
  /** The agent's name, in the ticks' words ("Read by Claude"). */
  agentName?: string;
  /** false: a continuation, with no avatar or name. */
  head?: boolean;
  actions?: React.ReactNode;
  /** The mark drawn for a bot's avatar (the agent's). */
  botMark?: React.ReactNode;
  onRetry?(): void;
  onDiscard?(): void;
  onOpenReply?(id: string): void;
  highlighted?: boolean;
  /** The numbered pins of annotations on this message, each beside the line its passage starts on (`top`, px from the row's top). */
  pins?: readonly { key: string; number: number; top: number; lit: boolean; onPress(): void }[];
  /** A sent annotation pressed: go to its passage. */
  onJumpToQuote?(sourceId: string, quote: SentQuote): void;
  /** A status line straight after another row (no day or New messages line between): a rule above it. */
  ruled?: boolean;
  /** Wraps the body (an annotation layer that watches selections in it). */
  bodyRef?: React.Ref<HTMLDivElement>;
  /** A message between agents: what its chip and its icon's menu do (show its other half, open the other workspace, …). */
  peerActions?: AgentMessageActions;
  /** A secret's name in its text, as a chip (Markdown's renderSecret). */
  renderSecret?(name: string, marked: boolean): React.ReactNode | null;
}

export type AgentDelivery = 'pending' | 'queued' | 'held' | 'delivered' | 'handled';

/** The app's ticks for a message to the agent: one grey on its way, two grey while it waits, two green once the agent has it. */
export function agentTicks(state: AgentDelivery, agentName = 'the agent'): { count: 1 | 2; read: boolean; label: string } {
  switch (state) {
    case 'pending': return { count: 1, read: false, label: `Sending to ${agentName}` };
    case 'queued': return { count: 2, read: false, label: `Queued for ${agentName}` };
    case 'held': return { count: 2, read: false, label: `Held for ${agentName}` };
    case 'delivered': return { count: 2, read: true, label: `Read by ${agentName}` };
    case 'handled': return { count: 2, read: true, label: 'Handled by the app' };
  }
}

function Ticks({ state, agentName }: { state: AgentDelivery; agentName?: string }) {
  const t = agentTicks(state, agentName);
  const Icon = t.count === 2 ? CheckCheck : Check;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span role="img" tabIndex={0} aria-label={t.label} data-ticks={t.read ? 'read' : t.count} className={cn('inline-grid shrink-0 place-items-center self-center rounded-sm outline-none ui-focus', t.read ? 'text-ok' : 'text-muted-foreground')}>
          <Icon aria-hidden className="size-4" strokeWidth={2.25} />
        </span>
      </TooltipTrigger>
      <TooltipContent>{t.label}</TooltipContent>
    </Tooltip>
  );
}

/** Where a message's delivery shows: in its avatar's place, so the row is as tall in every state. Full size on a
 *  row that starts an author's run, minified to the first line of text on a continued row. */
function DeliveryMark({ m, small, onRetry, onDiscard }: { m: ChatMessage; small: boolean; onRetry?(): void; onDiscard?(): void }) {
  const box = small ? 'mt-0.5 size-5' : 'size-9';
  if (m.delivery === 'sending') {
    return <span role="status" aria-label="Sending" className={cn('grid shrink-0 place-items-center rounded-full bg-muted text-muted-foreground', box)}><Spinner size={small ? 11 : 16} /></span>;
  }
  return <FailedMark className={cn('rounded-full', box)} iconClassName={small ? 'size-3.5' : 'size-5'} onRetry={onRetry} onDiscard={onDiscard} />;
}

function MessageRow({ message: m, agentName, head = true, actions, botMark, onRetry, onDiscard, onOpenReply, highlighted = false, pins, onJumpToQuote, bodyRef, ruled = false, peerActions, renderSecret }: MessageRowProps) {
  if (m.kind === 'status') {
    return (
      <div data-slot="message-row" data-kind="status" id={`message-${m.id}`}
        className={cn('grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3 text-xs text-muted-foreground', ruled && 'border-t')}>
        <Info aria-hidden className="size-3.5 justify-self-center" />
        <span className="min-w-0 [&_p]:inline"><Markdown source={m.text} className="text-xs" /></span>
        <Timestamp value={m.createdAt} format="time" className="whitespace-nowrap tabular-nums" />
      </div>
    );
  }
  const bot = m.kind === 'agent' || m.kind === 'system';
  // A message between two projects' agents, as the app posts it: the other workspace is its name, and a thin rule sets its body apart.
  const peer = m.card ? null : readAgentMessage(m.text, bot);
  return (
    <article data-slot="message-row" data-row-press data-kind={m.kind} data-delivery={m.delivery ?? 'sent'} id={`message-${m.id}`} aria-label={peer ? `${m.authorName}, ${peer.direction === 'sent' ? 'to' : 'from'} ${peer.peer}` : m.authorName} tabIndex={-1}
      data-peer={peer?.direction} data-peer-link={peer ? m.peerLink : undefined}
      // No rule between authors: it made the room above and below a row look uneven (30 Nov 2026); a new author's rows have more room. A
      // highlight is a soft wash with a bar at its edge.
      // As much room under a row's text as over it, so a lit row's text sits in the middle of its wash (30 Nov 2026).
      className={cn('ui-row-focus group/row relative grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 px-4 outline-none', head ? 'py-3' : 'py-1.5',
        highlighted && 'bg-info-soft shadow-[inset_3px_0_0_var(--info)]',
        // A message that did not go is lit the same way in red, so it is found at a glance among the sent ones.
        m.delivery === 'failed' && 'bg-bad-soft shadow-[inset_3px_0_0_var(--bad)]')}>
      <div className="flex flex-col items-center gap-1.5">
        {(m.delivery === 'sending' || m.delivery === 'failed') ? <DeliveryMark m={m} small={!head} onRetry={onRetry} onDiscard={onDiscard} />
          // No header to carry them: the ticks stand where the avatar would, beside the first line (as the app has them).
          : !head && m.toAgent ? <span className="mt-0.5"><Ticks state={m.toAgent} agentName={agentName} /></span>
          : head && peer ? <AgentMessageMark peer={peer} actions={peerActions} />
          : head && (
          <Avatar className="size-9">
            {m.avatarUrl && <AvatarImage src={m.avatarUrl} alt="" />}
            <AvatarFallback className={cn(bot && 'bg-muted text-muted-foreground')}>{bot && botMark ? botMark : initials(m.authorName)}</AvatarFallback>
          </Avatar>
        )}
      </div>
      {pins?.map((p) => (
        <span key={p.key} className="absolute left-[1.375rem]" style={{ top: p.top }}><AnnotationPin number={p.number} lit={p.lit} onPress={p.onPress} /></span>
      ))}
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-1.5">
        {head && (
          <header className={cn('flex gap-2', peer ? 'items-center' : 'items-baseline')}>
            {peer ? <AgentMessageHead peer={peer} onShow={peerActions?.onShow} onOpen={peerActions?.onOpen} /> : <span className="text-sm font-semibold text-foreground">{m.authorName}</span>}
            <Timestamp value={m.createdAt} format="time" className="text-xs whitespace-nowrap text-muted-foreground tabular-nums" />
            {/* The mark in the avatar's place says it; this is for a screen reader. */}
            {m.delivery === 'failed' && <span role="alert" className="sr-only">Not delivered</span>}
            {m.toAgent && m.delivery !== 'sending' && m.delivery !== 'failed' && <Ticks state={m.toAgent} agentName={agentName} />}
          </header>
        )}
        {m.replyTo && (
          <button type="button" onClick={() => onOpenReply?.(m.replyTo!.id)} className="flex w-fit max-w-full items-center gap-1.5 rounded-md border-s-2 bg-muted px-2 py-1 text-start text-xs text-muted-foreground outline-none ui-focus hover:text-foreground">
            <CornerUpLeft aria-hidden className="size-3 shrink-0" /><span className="shrink-0 font-medium">{m.replyTo.authorName}</span><span className="min-w-0 truncate">{m.replyTo.text}</span>
          </button>
        )}
        {m.quotes && m.quotes.length > 0 && <MessageQuote quotes={m.quotes} onJumpToSource={(id, q) => onJumpToQuote?.(id, q)} />}
        {m.card ?? ((peer ? peer.body : m.text) && <div ref={bodyRef} data-message-body={m.id} className={cn('max-w-3xl', peer && AGENT_MESSAGE_RULE, m.delivery === 'sending' && 'text-muted-foreground')}><Markdown source={peer ? peer.body : m.text} renderSecret={renderSecret} className="text-[15px]" /></div>)}
        {m.attachments && m.attachments.length > 0 && <AttachmentGallery items={m.attachments} className="w-[min(28rem,100%)]" />}
      </div>
      {actions && (
        <div className={cn('absolute right-4 opacity-0 transition-opacity group-hover/row:opacity-100 group-focus-within/row:opacity-100 pointer-coarse:hidden', head ? 'top-2' : '-top-3')}>{actions}</div>
      )}
    </article>
  );
}

function DayDivider({ at }: { at: string }) {
  const d = new Date(at);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86_400_000);
  const label = sameDay(+d, +today) ? 'Today' : sameDay(+d, +yesterday) ? 'Yesterday'
    : d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() !== today.getFullYear() ? { year: 'numeric' } : {}) });
  // In the flow, not stuck to the top: several days stuck there piled up over one another.
  return (
    <div role="separator" aria-label={label} className="flex items-center gap-3 px-4 pt-4 pb-1">
      <span aria-hidden className="h-px flex-1 bg-border" />
      <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
      <span aria-hidden className="h-px flex-1 bg-border" />
    </div>
  );
}

/** The "New messages" line, over the first message the viewer has not seen: a place in the thread, so it scrolls with it. */
function UnreadDivider() {
  return (
    <div role="separator" aria-label="New messages" data-slot="unread-divider" className="flex items-center gap-3 px-4 pt-3 pb-1">
      <span aria-hidden className="h-px flex-1 bg-warn" />
      <span className="text-[11px] font-semibold text-warn">New messages</span>
      <span aria-hidden className="h-px flex-1 bg-warn" />
    </div>
  );
}

export interface JumpToLatestProps { unseen: number; onJump(): void; className?: string }

function JumpToLatest({ unseen, onJump, className }: JumpToLatestProps) {
  return (
    <Button size="sm" variant="secondary" onClick={onJump} className={cn('rounded-full shadow-md', className)}>
      <ArrowDown />{unseen > 0 ? `${unseen} new message${unseen === 1 ? '' : 's'}` : 'Jump to latest'}
    </Button>
  );
}

type Store<T> = { get(): T; set(v: T): void; subscribe(f: () => void): () => void };
/** A value some parts read (useSyncExternalStore) without the list re-rendering when it changes. */
function store<T>(first: T): Store<T> {
  let v = first;
  const subs = new Set<() => void>();
  return { get: () => v, set: (n) => { if (Object.is(n, v)) return; v = n; subs.forEach((f) => f()); }, subscribe: (f) => { subs.add(f); return () => { subs.delete(f); }; } };
}

/** The rail, reading where the thread is scrolled from the store: only it re-renders as the thread moves. */
// Memoised: the list re-renders as its window moves, and the rail (a tick per message) need not with it.
const ListRail = React.memo(function ListRail({ store: where, hovered, ids, ...rail }: { store: Store<RailViewport | null>; hovered: Store<string | null>; ids: readonly string[] } & Omit<MessageRailProps, 'viewport' | 'centerId' | 'hoveredId'>) {
  const viewport = React.useSyncExternalStore(where.subscribe, where.get, where.get);
  const hoveredId = React.useSyncExternalStore(hovered.subscribe, hovered.get, hovered.get);
  const span = viewport && viewport.tops.length === ids.length ? railSpan(viewport) : null;
  const centerId = span ? ids[Math.min(ids.length - 1, Math.floor(span.middle))] ?? null : null;
  return <MessageRail {...rail} viewport={viewport} centerId={centerId} hoveredId={hoveredId} />;
});

const prefersReducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface MessageListHandle {
  jumpTo(id: string): void; scrollToLatest(): void; /** To the message between agents with this link (its other half was asked for), lit. */ showPeer(link: string): void; /** To an annotation's passage, lit for a moment. */ showQuote(localId: string): void;
  /** Something under the thread is about to grow by `px` (a question unfolding): at its end, the thread moves up now, quickly, on its own,
   *  and the room it left is given back as that thing grows. */
  lead(px: number): void;
}

export interface MessageListProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  messages: readonly ChatMessage[];
  label: string;
  /** The viewer: their messages are teal on the rail, and mentions of `myHandle` amber. */
  me?: string | number | null;
  myHandle?: string | null;
  renderActions?(m: ChatMessage): React.ReactNode;
  botMark?: React.ReactNode;
  onRetry?(m: ChatMessage): void;
  onDiscard?(m: ChatMessage): void;
  /** Drawn when there are no messages. */
  empty?: React.ReactNode;
  /** The map down the end edge; on by default (it shows from eight messages). */
  rail?: boolean;
  /** The annotations the next message will carry. With `onQuotesChange`, a selection in a message offers "Add to chat". */
  quotes?: readonly PendingQuote[];
  onQuotesChange?(quotes: PendingQuote[]): void;
  /** The annotation to light (its row pointed at in the composer's card). */
  litQuote?: string | null;
  /** The first message the viewer has not seen: the "New messages" line goes over it. */
  unreadFrom?: string | null;
  /** From this many messages the thread is a virtual list: only the rows on screen and a screen or so either side are drawn,
   *  the rest held by their measured (or guessed) height, so a long thread scrolls as lightly as a short one. */
  virtualFrom?: number;
  /** Messages between agents (1 Dec 2026): the link of the one whose other half the pointer is on, in the other workspace's chat. Its
   *  copy here is lit, and when it is off screen a hint at that edge says which way it is; nothing else in this chat changes. */
  peerLit?: string | null;
  /** The pointer came onto a message between agents here (its link), or left it (null). It is not lit here: its other half is. */
  onPeerHover?(link: string | null): void;
  /** What a message between agents offers (its chip, its icon's menu): showing its other half, opening the other workspace, … */
  peerActions?(m: ChatMessage, peer: AgentMessage): AgentMessageActions;
  /** A secret's name in a message, as a chip. */
  renderSecret?(name: string, marked: boolean): React.ReactNode | null;
}

/** How far past the screen rows are drawn, each way, and a row's height before it has been measured. */
const OVERSCAN_PX = 1200;
const GUESS_PX = 120;

interface ItemCtx {
  renderActions?(m: ChatMessage): React.ReactNode;
  botMark?: React.ReactNode;
  onRetry?(m: ChatMessage): void;
  onDiscard?(m: ChatMessage): void;
  jumpTo(id: string): void;
  showPassage(sourceId: string, text: string): void;
  peerActions?(m: ChatMessage, peer: AgentMessage): AgentMessageActions;
  renderSecret?(name: string, marked: boolean): React.ReactNode | null;
}

interface MessageItemProps {
  m: ChatMessage; head: boolean; day: boolean; unread: boolean; ruled: boolean; lit: boolean;
  pins: MessageRowProps['pins']; pinsKey: string; measure?: (el: HTMLDivElement | null) => void; ctx: React.RefObject<ItemCtx>;
}

/** One message in the list, with the day's or New messages line over it: memoised, so a thread re-renders only the rows that changed. */
const MessageItem = React.memo(function MessageItem({ m, head, day, unread, ruled, lit, pins, measure, ctx }: MessageItemProps) {
  const c = ctx.current;
  return (
    <div ref={measure} data-slot="message-item" data-id={m.id}>
      {day && <DayDivider at={m.createdAt} />}
      {unread && <UnreadDivider />}
      <MessageRow message={m} head={head} actions={c.renderActions?.(m)} botMark={c.botMark} highlighted={lit} onOpenReply={(id) => ctx.current.jumpTo(id)} ruled={ruled}
        onRetry={c.onRetry && (() => ctx.current.onRetry?.(m))} onDiscard={c.onDiscard && (() => ctx.current.onDiscard?.(m))} pins={pins}
        onJumpToQuote={(id, q) => ctx.current.showPassage(id, q.quotedText)} renderSecret={c.renderSecret}
        peerActions={(() => { const p = c.peerActions && readAgentMessage(m.text, m.kind === 'agent' || m.kind === 'system'); return p ? c.peerActions!(m, p) : undefined; })()} />
    </div>
  );
}, (a, b) => a.m === b.m && a.head === b.head && a.day === b.day && a.unread === b.unread && a.ruled === b.ruled && a.lit === b.lit && a.pinsKey === b.pinsKey && a.measure === b.measure);

const MessageList = React.forwardRef<MessageListHandle, MessageListProps>(function MessageList({ messages, label, me, myHandle = null, renderActions, botMark, onRetry, onDiscard, empty, rail = true, quotes = [], onQuotesChange, litQuote = null, unreadFrom = null, virtualFrom = 60, peerLit = null, onPeerHover, peerActions, renderSecret, className, ...props }, ref) {
  const box = React.useRef<HTMLDivElement>(null);
  const content = React.useRef<HTMLDivElement>(null);
  const [atEnd, setAtEnd] = React.useState(true);
  const [unseen, setUnseen] = React.useState(0);
  const [lit, setLit] = React.useState<string | null>(null);
  // The row under the pointer, for the rail only: kept out of the list's state, or rows sliding under a still
  // pointer (a question folding) re-rendered the whole thread for each one.
  const hovered = React.useMemo(() => store<string | null>(null), []);
  // Where the thread is scrolled, for the rail, kept out of React state here: a scroll (or the thread
  // resizing as a question unfolds) re-renders only the rail, never every row and its Markdown (it lagged).
  const viewport = React.useMemo(() => store<RailViewport | null>(null), []);
  const count = React.useRef(messages.length);
  const railOn = rail && messages.length >= MIN_MESSAGES_FOR_RAIL;
  // ---- The virtual list (30 Nov 2026: "only messages that should be shown, so long lists do not lag"). Each message (with the
  // day or New messages line over it) is one item; items are measured as they are drawn, and those not drawn are spacers of their height.
  const virtual = messages.length >= virtualFrom;
  const heights = React.useRef(new Map<string, number>());
  const rowOffsets = React.useRef(new Map<string, number>());
  const [measured, setMeasured] = React.useState(0);
  // The height held for an item not yet measured: the first ones' average, then fixed, so measuring one item never moves all the others.
  const guessed = React.useRef<number | null>(null);
  const offsets = React.useMemo(() => {
    if (guessed.current === null && heights.current.size >= 8) {
      let sum = 0;
      for (const h of heights.current.values()) sum += h;
      guessed.current = sum / heights.current.size;
    }
    const guess = guessed.current ?? GUESS_PX;
    const tops: number[] = [];
    let y = 0;
    for (const m of messages) { tops.push(y); y += heights.current.get(m.id) ?? guess; }
    return { tops, total: y, guess };
    // `measured` is the heights' version: they live in a ref so measuring does not re-render on its own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, measured]);
  const offsetsRef = React.useRef(offsets);
  offsetsRef.current = offsets;
  const indexOf = React.useRef(new Map<string, number>());
  indexOf.current = React.useMemo(() => new Map(messages.map((m, i) => [m.id, i])), [messages]);
  // The items drawn, [start, end): at first the last screenful, where a thread opens.
  const [win, setWin] = React.useState<readonly [number, number]>(() => [Math.max(0, messages.length - 20), messages.length]);
  const winRef = React.useRef(win);
  winRef.current = win;
  const windowAt = React.useCallback((top: number, height: number, over = OVERSCAN_PX): [number, number] => {
    const { tops } = offsetsRef.current;
    const n = tops.length;
    const from = top - over, to = top + height + over;
    let lo = 0, hi = n;
    while (lo < hi) { const mid = (lo + hi) >> 1; if ((tops[mid + 1] ?? offsetsRef.current.total) <= from) lo = mid + 1; else hi = mid; }
    let end = lo;
    while (end < n && tops[end] < to) end++;
    return [lo, Math.max(end, Math.min(n, lo + 1))];
  }, []);
  const place = React.useCallback(() => {
    const el = box.current;
    if (!el) return;
    // The window moves only when what must be drawn (the screen and a little either side) reaches its edge, and then by a screen or so:
    // not on every scroll step, so scrolling mostly re-renders nothing.
    const [x, y] = winRef.current;
    const [need0, need1] = windowAt(el.scrollTop, el.clientHeight, OVERSCAN_PX / 3);
    if (need0 >= x && need1 <= y && y - x <= 3 * (need1 - need0) + 40) return;
    const [a, b] = windowAt(el.scrollTop, el.clientHeight);
    if (a !== x || b !== y) setWin([a, b]);
  }, [windowAt]);
  /** Draws the items around message `i` whatever the scroll says (to go to it), then `then` once they are in the page. */
  const bring = React.useCallback((i: number, then: () => void) => {
    const [x, y] = winRef.current;
    if (i >= x && i < y) { then(); return; }
    setWin([Math.max(0, i - 8), Math.min(indexOf.current.size, i + 9)]);
    requestAnimationFrame(() => requestAnimationFrame(then));
  }, []);
  React.useLayoutEffect(() => { if (virtual) place(); }, [virtual, place, offsets]);
  // Items measured as they are drawn. One above what is on screen that turns out taller or shorter than it was held moves the scroll by as
  // much, before the frame is painted, so what is on screen stays put; at the end, the thread stays at its end.
  const observe = React.useMemo(() => {
    if (typeof ResizeObserver === 'undefined') return null;
    const ro = new ResizeObserver((entries) => {
      const el = box.current;
      const { tops, guess } = offsetsRef.current;
      let above = 0, changed = false;
      for (const e of entries) {
        const item = e.target as HTMLElement;
        const id = item.dataset.id;
        if (!id || !item.isConnected) continue;
        const h = e.borderBoxSize?.[0]?.blockSize ?? item.offsetHeight;
        const row = item.querySelector<HTMLElement>('[data-slot=message-row]');
        if (row) rowOffsets.current.set(id, row.offsetTop - item.offsetTop);
        const was = heights.current.get(id) ?? guess;
        if (Math.abs(h - was) < 0.5 && heights.current.has(id)) continue;
        heights.current.set(id, h);
        changed = true;
        const i = indexOf.current.get(id) ?? -1;
        // Wholly above the screen's top: what is on screen would move by its change.
        if (i >= 0 && el && (tops[i] ?? 0) + was <= el.scrollTop) above += h - was;
      }
      if (!changed || !el) return;
      if (atEndNow.current && !leading.current) el.scrollTop = el.scrollHeight;
      else if (above) el.scrollTop += above;
      setMeasured((v) => v + 1);
    });
    return ro;
  }, []);
  React.useEffect(() => () => observe?.disconnect(), [observe]);
  const itemRef = React.useCallback((el: HTMLDivElement | null) => { if (el && observe) observe.observe(el); }, [observe]);
  const toEnd = React.useCallback(() => { const el = box.current; if (el) el.scrollTop = el.scrollHeight; setUnseen(0); setAtEnd(true); }, []);
  const jumpTo = React.useCallback((id: string) => {
    const i = indexOf.current.get(id);
    if (i === undefined) return;
    // In a virtual list the message may not be drawn: draw the items around it first.
    bring(i, () => {
      const el = box.current?.querySelector<HTMLElement>(`#message-${esc(id)}`);
      if (!el) return;
      setLit(null);
      requestAnimationFrame(() => { setLit(id); el.scrollIntoView?.({ block: 'center' }); el.focus({ preventScroll: true }); });
    });
  }, [bring]);
  // ---- Annotations: a selection inside one message's body offers "Add to chat"; each one added is painted, pinned and commented.
  const [pick, setPick] = React.useState<{ messageId: string; author: string; range: QuoteRange; at: { top: number; left: number } } | null>(null);
  const [editing, setEditing] = React.useState<{ localId: string; at: { top: number; left: number } } | null>(null);
  const [pinned, setPinned] = React.useState<string | null>(null);
  const annotating = onQuotesChange !== undefined;
  React.useEffect(() => {
    if (!annotating) return;
    const read = () => {
      const sel = document.getSelection();
      const r = sel && sel.rangeCount > 0 && !sel.isCollapsed ? sel.getRangeAt(0) : null;
      const start = r && (r.startContainer instanceof Element ? r.startContainer : r.startContainer.parentElement)?.closest<HTMLElement>('[data-message-body]');
      const end = r && (r.endContainer instanceof Element ? r.endContainer : r.endContainer.parentElement)?.closest<HTMLElement>('[data-message-body]');
      if (!r || !start || start !== end || !box.current?.contains(start)) { setPick(null); return; }
      const range = rangeIn(start, r);
      const id = start.dataset.messageBody!;
      const m = messages.find((x) => x.id === id);
      if (!range || !m) { setPick(null); return; }
      const rect = r.getBoundingClientRect();
      setPick({ messageId: id, author: m.authorName, range, at: { top: rect.top - 40, left: rect.left } });
    };
    document.addEventListener('selectionchange', read);
    return () => document.removeEventListener('selectionchange', read);
  }, [annotating, messages]);
  const bodyOf = (id: string | null) => (id ? box.current?.querySelector<HTMLElement>(`[data-message-body="${esc(id)}"]`) ?? null : null);
  const passageFor = (q: PendingQuote) => {
    const body = bodyOf(q.sourceMessageId);
    return body ? (q.range && passageAt(body, q.range)) || passageOf(body, q.quotedText) : null;
  };
  const addQuote = () => {
    if (!pick || !onQuotesChange) return;
    const localId = `q${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    onQuotesChange([...quotes, { localId, quotedText: pick.range.text, sourceMessageId: pick.messageId, sourceAuthor: pick.author, range: pick.range, note: '' }]);
    setEditing({ localId, at: { top: pick.at.top, left: pick.at.left } });
    document.getSelection()?.removeAllRanges();
    setPick(null);
  };
  // Every annotation's passage painted, the pointed or pressed one stronger. Again when the thread changes under them.
  // A sent annotation pressed: its passage, lit for a moment.
  const [flash, setFlash] = React.useState<{ sourceId: string; text: string } | null>(null);
  const [pinTops, setPinTops] = React.useState<Record<string, number>>({});
  React.useLayoutEffect(() => {
    const lit = litQuote ?? pinned ?? editing?.localId ?? null;
    const painted = quotes.flatMap((q) => { const p = passageFor(q); return p ? [{ parts: p.parts, lit: q.localId === lit }] : []; });
    const shown = flash && bodyOf(flash.sourceId) ? passageOf(bodyOf(flash.sourceId)!, flash.text) : null;
    if (shown) painted.push({ parts: shown.parts, lit: true });
    // Each pin beside the first line of its passage, centred on it; pins that would overlap go one under the other.
    const tops: Record<string, number> = {};
    const lastIn = new Map<string, number>();
    for (const q of quotes) {
      const p = passageFor(q);
      const row = q.sourceMessageId ? box.current?.querySelector<HTMLElement>(`#message-${esc(q.sourceMessageId)}`) : null;
      if (!p || !row) continue;
      const line = p.parts[0].getBoundingClientRect?.();
      const at = line ? line.top - row.getBoundingClientRect().top + line.height / 2 - 12 : 0;
      const top = Math.max(at, (lastIn.get(q.sourceMessageId!) ?? -Infinity) + 26);
      tops[q.localId] = Math.round(top);
      lastIn.set(q.sourceMessageId!, top);
    }
    setPinTops((was) => (JSON.stringify(was) === JSON.stringify(tops) ? was : tops));
    return painted.length ? paintPassages(painted) : undefined;
  });
  const showPassage = React.useCallback((sourceId: string, text: string) => {
    const i = indexOf.current.get(sourceId);
    if (i !== undefined && !bodyOf(sourceId)) { bring(i, () => showPassage(sourceId, text)); return; }
    const body = bodyOf(sourceId);
    const p = body && passageOf(body, text);
    (p ? p.parts[0].startContainer.parentElement : body)?.scrollIntoView?.({ block: 'center' });
    setFlash({ sourceId, text });
    setTimeout(() => setFlash((f) => (f?.sourceId === sourceId && f.text === text ? null : f)), 2000);
  }, [bring]);
  const showQuote = React.useCallback((localId: string) => {
    const q = quotes.find((x) => x.localId === localId);
    const i = q?.sourceMessageId ? indexOf.current.get(q.sourceMessageId) : undefined;
    if (q && i !== undefined && !bodyOf(q.sourceMessageId)) { bring(i, () => showQuote(localId)); return; }
    const p = q && passageFor(q);
    if (!q || !p) return;
    (p.parts[0].startContainer.parentElement)?.scrollIntoView?.({ block: 'center' });
    setPinned(localId);
    setTimeout(() => setPinned((x) => (x === localId ? null : x)), 2000);
  }, [quotes, bring]);
  // ---- Messages between agents: the other half of the one the pointer is on in the other workspace's chat is lit here, and when it is off
  // screen a hint at that edge says which way it is. The hint stays a moment after the pointer leaves, so it can be pressed.
  const peerId = React.useMemo(() => (peerLit ? messages.find((m) => m.peerLink === peerLit)?.id ?? null : null), [messages, peerLit]);
  const [peerHint, setPeerHint] = React.useState<{ id: string; side: 'above' | 'below' } | null>(null);
  const hintHeld = React.useRef(false);
  const sideOf = React.useCallback((id: string): 'above' | 'below' | null => {
    const el = box.current;
    if (!el) return null;
    const row = el.querySelector<HTMLElement>(`#message-${esc(id)}`);
    if (!row) {
      const i = indexOf.current.get(id) ?? 0;
      return i < (virtual ? win[0] : 0) ? 'above' : 'below';
    }
    const r = row.getBoundingClientRect(), b = el.getBoundingClientRect();
    if (r.bottom <= b.top + 24) return 'above';
    if (r.top >= b.bottom - 24) return 'below';
    return null;
  }, [virtual, win]);
  React.useEffect(() => {
    if (peerId) {
      const side = sideOf(peerId);
      setPeerHint(side ? { id: peerId, side } : null);
      return;
    }
    const t = setTimeout(() => { if (!hintHeld.current) setPeerHint(null); }, 1200);
    return () => clearTimeout(t);
  }, [peerId, sideOf]);
  const showPeer = React.useCallback((link: string) => {
    const m = messages.find((x) => x.peerLink === link);
    if (m) jumpTo(m.id);
  }, [messages, jumpTo]);
  const hoverPeer = React.useRef<string | null>(null);
  const peerHover = (link: string | null) => { if (hoverPeer.current === link) return; hoverPeer.current = link; onPeerHover?.(link); };
  React.useImperativeHandle(ref, () => ({ jumpTo, scrollToLatest: toEnd, showQuote, showPeer, lead: (px: number) => leadRef.current(px) }), [jumpTo, toEnd, showQuote, showPeer]);
  const leadRef = React.useRef<(px: number) => void>(() => undefined);
  const editingQuote = editing ? quotes.find((q) => q.localId === editing.localId) : undefined;
  const shownEdit = useHeld(editing && editingQuote ? { at: editing.at, quote: editingQuote, number: quotes.indexOf(editingQuote) + 1 } : null);
  // The point it opens from, the passage's top (no element: the popover's anchor is read from here).
  const editPoint = React.useMemo(() => {
    const at = shownEdit?.at ?? { top: 0, left: 0 };
    const top = Math.max(8, at.top), left = at.left;
    return { current: { getBoundingClientRect: () => ({ x: left, y: top, top, left, right: left, bottom: top, width: 0, height: 0, toJSON: () => ({}) }) as DOMRect } };
  }, [shownEdit?.at]);
  // The comment field closes, keeping what was typed, on a press anywhere outside it.
  const editorBox = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!editing) return;
    const down = (e: PointerEvent) => { if (!(e.target instanceof Node && editorBox.current?.contains(e.target))) setEditing(null); };
    document.addEventListener('pointerdown', down, true);
    return () => document.removeEventListener('pointerdown', down, true);
  }, [editing]);
  const pinsOf = (m: ChatMessage) => {
    const mine = quotes.map((q, i) => ({ q, n: i + 1 })).filter(({ q }) => q.sourceMessageId === m.id && pinTops[q.localId] !== undefined);
    return mine.length === 0 ? undefined : mine.map(({ q, n }) => ({
      key: q.localId, number: n, top: pinTops[q.localId], lit: pinned === q.localId || litQuote === q.localId,
      onPress: () => setPinned(pinned === q.localId ? null : q.localId),
    }));
  };
  // Where the thread is scrolled, for the rail: every message's top in the content, read once a frame at most.
  const frame = React.useRef(0);
  const measure = React.useCallback(() => {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const el = box.current, inner = content.current;
      if (!el || !inner) return;
      // A virtual list's rows are not all in the page: their tops come from the held heights (and where the row sits in its item).
      const tops = virtual
        ? messages.map((m, i) => offsetsRef.current.tops[i] + (rowOffsets.current.get(m.id) ?? 0))
        : messages.map((m) => (inner.querySelector<HTMLElement>(`#message-${esc(m.id)}`)?.offsetTop ?? 0));
      viewport.set({ tops, end: inner.offsetHeight, y: el.scrollTop, height: el.clientHeight });
    });
  }, [messages, viewport, virtual]);
  // Cleared as well as cancelled: under StrictMode the effect runs twice, and a stale handle would block every later measure.
  React.useEffect(() => () => { cancelAnimationFrame(frame.current); frame.current = 0; }, []);
  React.useLayoutEffect(() => {
    const added = messages.length - count.current;
    count.current = messages.length;
    if (atEnd) toEnd(); else if (added > 0) setUnseen((n) => n + added);
    if (virtual) place();
    if (railOn) measure();
  }, [messages.length, atEnd, toEnd, railOn, measure, virtual, place]);
  React.useEffect(() => { if (railOn && virtual) measure(); }, [measured, railOn, virtual, measure]);
  // At the end, the thread stays at its end while it resizes; room lent by lead() is given back as it shrinks.
  const atEndNow = React.useRef(true);
  atEndNow.current = atEnd;
  const spare = React.useRef<HTMLDivElement>(null);
  const owed = React.useRef(0);
  const leading = React.useRef(false);
  React.useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let last = el.clientHeight;
    const ro = new ResizeObserver(() => {
      const shrunk = last - el.clientHeight;
      last = el.clientHeight;
      if (owed.current > 0 && shrunk > 0) { owed.current = Math.max(0, owed.current - shrunk); if (spare.current) spare.current.style.height = `${owed.current}px`; }
      if (atEndNow.current && !leading.current) el.scrollTop = el.scrollHeight;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const leadRun = React.useRef(0);
  const lead = React.useCallback((px: number) => {
    const el = box.current;
    if (!el || !atEndNow.current) return;
    const end = () => el.scrollHeight - el.clientHeight;
    const setSpare = (h: number) => { if (spare.current) spare.current.style.height = `${Math.max(0, h)}px`; };
    if (prefersReducedMotion()) { owed.current = 0; setSpare(0); el.scrollTop = end(); return; }
    const run = ++leadRun.current;
    const ease = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
    const tween = (ms: number, draw: (k: number) => void, done?: () => void) => {
      const t0 = performance.now();
      const step = (t: number) => {
        if (run !== leadRun.current) return;
        const k = Math.min(1, (t - t0) / ms);
        draw(ease(k));
        if (k < 1) requestAnimationFrame(step); else done?.();
      };
      requestAnimationFrame(step);
    };
    // The messages move on their own glide, quicker than the card's spring and smooth both ways (30 Nov 2026),
    // and are not pinned to the end meanwhile: while one card folds and another opens the box can grow and shrink
    // for a moment, and following that made them jump.
    leading.current = true;
    if (px > 0) {
      // Growing under it: lend the room at once and glide up into it; the room is taken back as the card grows.
      owed.current = px;
      setSpare(px);
      const from = el.scrollTop;
      tween(240, (k) => { el.scrollTop = from + (end() - from) * k; });
    } else {
      // Folding under it: room under them keeps the end from pulling them down with the card; they glide down by
      // what it gives back, on their own, from the first frame.
      owed.current = 0;
      const drop = -px;
      setSpare(drop);
      const from = el.scrollTop;
      tween(240, (k) => { el.scrollTop = from - drop * k; });
    }
    // Once the springs have settled, ease the last few pixels to the end and follow it again.
    setTimeout(() => {
      if (run !== leadRun.current) return;
      owed.current = 0; setSpare(0);
      const from = el.scrollTop;
      tween(160, (k) => { el.scrollTop = from + (end() - from) * k; }, () => { leading.current = false; });
    }, 420);
  }, []);
  leadRef.current = lead;
  // Each message is an item: the day's line or New messages over it when they fall there, then its row. A virtual list draws the items in
  // its window, with spacers of the others' height either side.
  const [start, end] = virtual ? [Math.min(win[0], messages.length), Math.min(win[1], messages.length)] : [0, messages.length];
  // What every item reads but that should not re-render them all when it changes identity (an inline renderActions, a new onRetry):
  // kept in a ref each item reads as it renders. An item re-renders when its message, its place or what is lit on it changes.
  const itemCtx = React.useRef<ItemCtx>(null!);
  itemCtx.current = { renderActions, botMark, onRetry, onDiscard, jumpTo, showPassage, peerActions, renderSecret };
  const rows: React.ReactNode[] = [];
  for (let i = start; i < end; i++) {
    const m = messages[i];
    const prev = messages[i - 1];
    const day = !prev || !sameDay(Date.parse(prev.createdAt), Date.parse(m.createdAt));
    const unread = m.id === unreadFrom;
    const pins = pinsOf(m);
    rows.push(
      <MessageItem key={m.id} m={m} head={!continuesRun(prev, m)} day={day} unread={unread} ruled={!!prev && !day && !unread} lit={lit === m.id || peerId === m.id}
        pins={pins} pinsKey={pins ? JSON.stringify(pins.map((p) => [p.key, p.number, p.top, p.lit])) : ''} measure={virtual ? itemRef : undefined} ctx={itemCtx} />,
    );
  }
  const before = virtual ? offsets.tops[start] ?? 0 : 0;
  const after = virtual ? Math.max(0, offsets.total - (offsets.tops[end] ?? offsets.total)) : 0;
  const railIds = React.useMemo(() => messages.map((m) => m.id), [messages]);
  const railWheel = React.useCallback((dy: number) => { if (box.current) box.current.scrollTop += dy; }, []);
  const railMessages = React.useMemo(() => messages.map((m) => ({ id: m.id, author: m.authorName, authorId: m.authorId, text: m.text, kind: m.kind, createdAt: m.createdAt, attachments: m.attachments?.map((a) => ({ kind: a.kind ?? 'file' })), mentions: m.mentions, peer: m.card ? null : readAgentMessage(m.text, m.kind === 'agent' || m.kind === 'system') })), [messages]);
  return (
    <div data-slot="message-list" className={cn('relative flex min-h-0 min-w-0 flex-col', className)} {...props}>
      <div ref={box} role="log" aria-label={label} aria-live="polite" aria-relevant="additions" tabIndex={0}
        onScroll={() => { if (virtual) place(); if (leading.current) { if (railOn) measure(); return; } const el = box.current!; const end = el.scrollHeight - el.scrollTop - el.clientHeight < 48; setAtEnd(end); if (end) setUnseen(0); if (railOn) measure(); }}
        onPointerOver={(e) => {
          const row = (e.target as HTMLElement).closest<HTMLElement>('[data-slot=message-row]');
          hovered.set(row?.id.replace(/^message-/, '') ?? null);
          peerHover(row?.dataset.peerLink ?? null);
        }}
        onPointerLeave={() => { hovered.set(null); peerHover(null); }}
        // With the rail, it is the thread's scroll indicator: the scrollbar would sit under it.
        className={cn('min-h-0 flex-1 overflow-y-auto pb-3 outline-none ui-focus-inset [overflow-anchor:none]', railOn && '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden')}>
        <div ref={content} data-virtual={virtual || undefined} className={cn('relative', railOn && 'pe-8')}>
          {messages.length === 0 ? (empty ?? <p className="grid h-full place-items-center p-8 text-sm text-muted-foreground">No messages yet.</p>) : (
            <>
              {before > 0 && <div aria-hidden data-slot="message-list-before" style={{ height: before }} />}
              {rows}
              {after > 0 && <div aria-hidden data-slot="message-list-after" style={{ height: after }} />}
            </>
          )}
        </div>
        <div ref={spare} aria-hidden data-slot="message-list-spare" />
      </div>
      {railOn && (
        <ListRail store={viewport} ids={railIds} messages={railMessages} activeId={lit} hovered={hovered} currentUserId={me ?? null} currentUsername={myHandle}
          onJump={jumpTo} onWheel={railWheel} />
      )}
      {annotating && !editing && <AddToChatButton position={pick?.at ?? null} onAdd={addQuote} />}
      {/* The comment field: the base Popover at the passage, so it grows in and goes on its spring (3 Dec 2026: it was a
          portal of its own, there and gone at once). Kept mounted, and held while it closes. */}
      <Popover open={!!editing && !!editingQuote} onOpenChange={(o) => { if (!o) setEditing(null); }}>
        <PopoverAnchor virtualRef={editPoint} />
        {shownEdit && (
          <PopoverContent side="bottom" align="start" sideOffset={0} onOpenAutoFocus={(e) => e.preventDefault()} onCloseAutoFocus={(e) => e.preventDefault()}
            className="w-[min(26rem,calc(100vw-1rem))] border-0 bg-transparent p-0 shadow-none">
            <div ref={editorBox}>
              <AnnotationEditor number={shownEdit.number} note={shownEdit.quote.note ?? ''}
                onChange={(note) => onQuotesChange?.(quotes.map((q) => (q.localId === shownEdit.quote.localId ? { ...q, note } : q)))}
                onDone={() => setEditing(null)} onRemove={() => { onQuotesChange?.(quotes.filter((q) => q.localId !== shownEdit.quote.localId)); setEditing(null); }} />
            </div>
          </PopoverContent>
        )}
      </Popover>
      {peerHint && (
        // Laid over the thread's edge, so nothing in it moves.
        <Button type="button" variant="outline" tone="info" size="xs" data-message-list-peer-hint data-side={peerHint.side}
          onPointerEnter={() => { hintHeld.current = true; }} onPointerLeave={() => { hintHeld.current = false; if (!peerId) setPeerHint(null); }}
          onClick={() => { jumpTo(peerHint.id); hintHeld.current = false; setPeerHint(null); }}
          // In the colour of what it points to (the other half is lit in info): "should be colored" (1 Dec 2026).
          className={cn('absolute left-1/2 z-10 -translate-x-1/2 gap-1.5 rounded-full border-info-line bg-info-soft px-3 shadow-[var(--float)] hover:bg-info-soft-hover dark:border-info-line dark:bg-info-soft dark:hover:bg-info-soft-hover',
            peerHint.side === 'above' ? 'top-2' : 'bottom-3')}>
          {peerHint.side === 'above' ? <ArrowUp aria-hidden className="size-3.5" /> : <ArrowDown aria-hidden className="size-3.5" />}
          {peerHint.side === 'above' ? 'Scroll up to see it' : 'Scroll down to see it'}
        </Button>
      )}
      {!atEnd && <JumpToLatest unseen={unseen} onJump={toEnd} className="absolute bottom-3 left-1/2 -translate-x-1/2" />}
    </div>
  );
});

export { MessageRow, MessageList, JumpToLatest };
