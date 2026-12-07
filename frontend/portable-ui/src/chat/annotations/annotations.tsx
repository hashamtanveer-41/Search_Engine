// Annotations (The app's, carried over in purpose and look): a reader selects a passage in a message and
// presses "Add to chat"; the annotation is added at once and a one-line "Add an optional comment…" field
// opens over the passage. The passage stays highlighted, and the message gets a numbered pin in its avatar
// column. The composer carries one chip, "2 annotations", with a × that removes them all; pointing at it
// opens a card over the thread with every annotation, its passage (press to see it in the thread) and its
// comment, each to edit or remove. Passages are found and painted by passage.ts and highlights.ts, which
// are the app's own.
import * as React from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight, Check, ChevronsDownUp, ChevronsUpDown, Pencil, TextQuote, Trash2, X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Button } from '../../base/button';
import { Popover, PopoverAnchor, PopoverContent } from '../../base/popover';
import type { QuoteRange } from './passage';

export interface PendingQuote {
  localId: string;
  quotedText: string;
  sourceMessageId: string | null;
  sourceAuthor: string;
  note?: string;
  range?: QuoteRange;
}

/** The server's limit on an annotation's comment. */
export const ANNOTATION_NOTE_MAX = 1000;
/** The count is told only near the limit: a short remark does not need a meter under it. */
const COUNT_FROM = ANNOTATION_NOTE_MAX - 100;

/** A quote as one readable line: runs of whitespace, newlines included, become one space. */
export const quoteOneLine = (text: string) => text.replace(/\s+/g, ' ').trim();
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export interface AnnotationEditorProps {
  number: number;
  note: string;
  /** Every keystroke: the annotation always holds what was typed. */
  onChange(note: string): void;
  /** "saved": Enter or the tick. "cancelled": Escape, after the comment it opened with was put back. */
  onDone(how: 'saved' | 'cancelled'): void;
  onRemove?(): void;
  className?: string;
}

/** The one-line comment field of one annotation: over the passage, and in the composer's card. Enter or the tick is done, Shift+Enter a new line, Escape puts back what it opened with. */
function AnnotationEditor({ number, note, onChange, onDone, onRemove, className }: AnnotationEditorProps) {
  const before = React.useRef(note).current;
  const field = React.useRef<HTMLTextAreaElement>(null);
  React.useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 5 * 20 + 8)}px`;
  }, [note]);
  const done = () => { const t = note.trim(); if (t !== note) onChange(t); onDone('saved'); };
  return (
    <div data-slot="annotation-editor" className={cn('flex items-center gap-1 rounded-full border bg-popover py-1 ps-3.5 pe-1 shadow-md', className)}>
      <textarea ref={field} autoFocus rows={1} value={note} maxLength={ANNOTATION_NOTE_MAX} aria-label={`Comment on annotation ${number}`} placeholder="Add an optional comment…" enterKeyHint="done"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); done(); }
          else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (note !== before) onChange(before); onDone('cancelled'); }
        }}
        className="min-w-0 flex-1 resize-none bg-transparent py-1 text-sm leading-5 outline-none placeholder:text-muted-foreground" />
      {note.length >= COUNT_FROM && <span className="text-xs text-muted-foreground tabular-nums">{ANNOTATION_NOTE_MAX - note.length}</span>}
      {onRemove && <Button variant="ghost" size="icon-xs" aria-label={`Remove annotation ${number}`} title="Remove" onClick={onRemove}><Trash2 /></Button>}
      <Button variant="secondary" size="icon-sm" className="rounded-full" aria-label="Save comment" title="Save (Enter)" onClick={done}><Check /></Button>
    </div>
  );
}

/** The floating "Add to chat" a selection raises, at the selection's top. It acts on press start: a click would collapse the selection, which is the payload. */
function AddToChatButton({ position, onAdd }: { position: { top: number; left: number } | null; onAdd(): void }) {
  const pointerAt = React.useRef(-Infinity);
  if (!position || typeof document === 'undefined') return null;
  const left = Math.max(8, Math.min(position.left, window.innerWidth - 132));
  return createPortal(
    // The kit's Button, floating at the selection.
    <Button variant="outline" size="sm" data-add-to-chat style={{ top: Math.max(8, position.top), left }}
      onPointerDown={(e) => { e.preventDefault(); pointerAt.current = Date.now(); onAdd(); }}
      onClick={() => { if (Date.now() - pointerAt.current < 1000) return; onAdd(); }}
      className="fixed z-50 rounded-full bg-popover text-xs shadow-md">
      <TextQuote aria-hidden className="size-3.5" />Add to chat
    </Button>,
    document.body,
  );
}

/** A numbered pin in a message's avatar column, one an annotation on it: pressing it lights its passage. */
function AnnotationPin({ number, lit, onPress }: { number: number; lit?: boolean; onPress?(): void }) {
  return (
    <button type="button" data-quote-pin="" aria-label={`Annotation ${number}`} onClick={onPress}
      className={cn('grid size-6 place-items-center rounded-full border-2 border-background bg-info text-[11px] font-semibold text-on-tone shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50', lit && 'ring-2 ring-info/40')}>
      {number}
    </button>
  );
}

export interface QuoteTrayProps {
  quotes: readonly PendingQuote[];
  onRemove(localId: string): void;
  onClear(): void;
  onEdit?(localId: string, note: string): void;
  /** The annotation whose passage the thread lights while its row is pointed at, or null. */
  onPoint?(localId: string | null): void;
  /** Take the reader to the passage in the thread. */
  onShow?(localId: string): void;
}

/** Long enough that a pointer crossing the composer does not raise the card; short enough to feel like the chip answering. */
const OPEN_MS = 120;
/** The time to travel from the chip to the card over the gap between them. */
const CLOSE_MS = 220;

/** The composer's one chip for the annotations it carries, with a × that removes them all; pointed at or pressed, a card with each of them. */
function QuoteTray({ quotes, onRemove, onClear, onEdit, onPoint, onShow }: QuoteTrayProps) {
  const [open, setOpen] = React.useState<'no' | 'peek' | 'pinned'>('no');
  const [editing, setEditing] = React.useState<string | null>(null);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const stay = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; };
  const after = (ms: number, run: () => void) => { stay(); timer.current = setTimeout(() => { timer.current = null; run(); }, ms); };
  const close = () => { stay(); setOpen('no'); setEditing(null); onPoint?.(null); };
  const none = quotes.length === 0;
  React.useEffect(() => { if (none) { stay(); setOpen('no'); setEditing(null); } }, [none]);
  React.useEffect(() => stay, []);
  if (none) return null;
  const count = plural(quotes.length, 'annotation');
  const leave = () => { if (open === 'peek') after(CLOSE_MS, close); };
  return (
    // One pill in two parts: the annotations (their numbers stacked, the count, and for one, its passage), which opens
    // the list, and × at its end, which drops them all.
    <div data-slot="quote-tray" className="inline-flex h-7 max-w-full items-stretch overflow-hidden rounded-full border border-info-line bg-info-soft text-xs">
      <Popover open={open !== 'no'} onOpenChange={(o) => { if (!o) close(); }}>
        <PopoverAnchor asChild>
          <button type="button" aria-expanded={open !== 'no'} aria-label={`${count} to send: show them`} onClick={() => { stay(); setOpen(open === 'pinned' ? 'no' : 'pinned'); }}
            onPointerEnter={(e) => { if (e.pointerType === 'touch') return; if (open === 'no') after(OPEN_MS, () => setOpen((o) => (o === 'no' ? 'peek' : o))); else stay(); }}
            onPointerLeave={(e) => { if (e.pointerType === 'touch') return; if (open === 'no') stay(); else leave(); }}
            className="flex min-w-0 items-center gap-2 ps-1 pe-2.5 font-medium outline-none hover:bg-info-soft focus-visible:bg-info-soft">
            <span aria-hidden className="flex -space-x-1.5">
              {quotes.slice(0, 3).map((q, i) => <span key={q.localId} className="grid size-5 place-items-center rounded-full bg-info text-[10px] font-semibold text-on-tone ring-2 ring-info-soft">{i + 1}</span>)}
              {quotes.length > 3 && <span className="grid size-5 place-items-center rounded-full bg-muted text-[10px] font-semibold ring-2 ring-info-soft">+{quotes.length - 3}</span>}
            </span>
            <span className="shrink-0">{count}</span>
            {quotes.length === 1 && <span className="min-w-0 max-w-48 truncate font-normal text-muted-foreground">“{quoteOneLine(quotes[0].quotedText)}”</span>}
          </button>
        </PopoverAnchor>
        <PopoverContent side="top" align="start" aria-label={count} className="max-h-96 w-88 overflow-y-auto p-0"
          onOpenAutoFocus={(e) => { if (open === 'peek') e.preventDefault(); }}
          onPointerEnter={stay} onPointerLeave={leave}>
          <header className="flex items-center gap-1.5 border-b bg-muted px-3 py-1.5">
            <TextQuote aria-hidden className="size-3.5 text-info" /><span className="text-xs font-medium">{count} to send</span>
          </header>
          <ol className="grid gap-3 p-3">
            {quotes.map((q, i) => (
              <li key={q.localId} onPointerEnter={() => onPoint?.(q.localId)} onPointerLeave={() => onPoint?.(null)} className="group/item grid grid-cols-[1.25rem_minmax(0,1fr)_auto] gap-x-2.5">
                <span className="pt-1.5"><span className="grid size-5 place-items-center rounded-full bg-info text-[11px] font-semibold text-on-tone">{i + 1}</span></span>
                <div className="grid min-w-0 gap-1.5">
                  {onShow && q.sourceMessageId ? (
                    <button type="button" title="Show it in the chat" onClick={() => { close(); onShow(q.localId); }}
                      className="grid gap-0.5 rounded-md border-s-2 border-info bg-muted px-2.5 py-1.5 text-start outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50">
                      <span className="text-xs text-muted-foreground">{q.sourceAuthor || 'Quoted'}</span>
                      <span className="line-clamp-2 text-sm text-muted-foreground">{quoteOneLine(q.quotedText)}</span>
                    </button>
                  ) : (
                    <div className="grid gap-0.5 rounded-md border-s-2 border-info bg-muted px-2.5 py-1.5">
                      <span className="text-xs text-muted-foreground">{q.sourceAuthor || 'Quoted'}</span>
                      <span className="line-clamp-2 text-sm text-muted-foreground">{quoteOneLine(q.quotedText)}</span>
                    </div>
                  )}
                  {editing === q.localId && onEdit
                    ? <AnnotationEditor number={i + 1} note={q.note ?? ''} onChange={(n) => onEdit(q.localId, n)} onDone={() => setEditing(null)} className="rounded-lg shadow-none" />
                    : q.note ? <p className="text-sm whitespace-pre-wrap">{q.note}</p>
                    : onEdit ? <Button type="button" variant="link" size="xs" onClick={() => { stay(); setOpen('pinned'); setEditing(q.localId); }} className="h-auto w-fit p-0 font-normal text-muted-foreground hover:text-foreground">Add a comment</Button> : null}
                </div>
                {editing !== q.localId && (
                  <div className="flex shrink-0 items-start pt-1 opacity-60 group-hover/item:opacity-100 group-focus-within/item:opacity-100">
                    {onEdit && q.note && <Button variant="ghost" size="icon-xs" aria-label={`Edit annotation ${i + 1}`} title="Edit the comment" onClick={() => { stay(); setOpen('pinned'); setEditing(q.localId); }}><Pencil /></Button>}
                    <Button variant="ghost" size="icon-xs" aria-label={`Remove annotation ${i + 1}`} title="Remove" onClick={() => onRemove(q.localId)}><Trash2 /></Button>
                  </div>
                )}
              </li>
            ))}
          </ol>
        </PopoverContent>
      </Popover>
      <button type="button" aria-label={quotes.length === 1 ? 'Remove the annotation' : 'Remove all annotations'} title="Remove" onClick={() => { close(); onClear(); }}
        className="grid w-7 shrink-0 place-items-center border-s border-info-line text-muted-foreground outline-none hover:bg-info-soft hover:text-foreground focus-visible:bg-info-soft"><X className="size-3.5" /></button>
    </div>
  );
}

/** An annotation a sent message carried. */
export interface SentQuote { id: string; quotedText: string; sourceMessageId: string | null; sourceAuthor: string; note?: string }

export interface MessageQuoteProps {
  quotes: readonly SentQuote[];
  /** To the passage in the thread: the message it is in, the annotation, and its number on this message. */
  onJumpToSource(messageId: string, quote: SentQuote, number: number): void;
  /** The count was pressed: mark every annotation in the thread for a moment. */
  onShowAll?(): void;
  /** One line each, the passage without its comment. */
  compact?: boolean;
  onCompactChange?(compact: boolean): void;
  className?: string;
}

/** The annotations a sent message carried, in the order they were added, as one card: a head (the count, Show in chat,
 *  the compact switch), then each annotation as a quote and a comment, the way a review reads. The quote names who wrote
 *  the passage and goes to it in the thread when pressed; one whose message was deleted still reads, marked as gone.
 *  Compact puts each on one line: the passage, then the comment after it. */
function MessageQuote({ quotes, onJumpToSource, onShowAll, compact = false, onCompactChange, className }: MessageQuoteProps) {
  if (quotes.length === 0) return null;
  const count = plural(quotes.length, 'annotation');
  const them = quotes.length === 1 ? 'it' : 'them all';
  const anyThere = quotes.some((q) => q.sourceMessageId != null);
  // One list for both views, each piece with its own motion when the view changes: the number stays where it is;
  // the comment stays and rises as the quote above it folds away; on a row with no comment only the author line folds,
  // the passage stays and sheds its box, and "No comment" folds; the rows' padding and the gaps between them ease
  // tighter. Every one of these is a CSS transition on the same duration and curve, so they move as one.
  const ease = '[transition-duration:var(--dur-move)] [transition-timing-function:var(--ease-settle)]';
  // A piece that folds away: its row of the grid goes to nothing and it fades; folded, it is inert.
  const fold = (open: boolean) => ({
    'data-fold': '', 'data-open': open || undefined, inert: !open,
    className: cn('grid transition-[grid-template-rows,opacity] [&>*]:min-h-0 [&>*]:overflow-hidden', open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0', ease),
  });
  const row = (q: SentQuote, i: number) => {
    const n = i + 1;
    const passage = quoteOneLine(q.quotedText);
    const there = q.sourceMessageId != null;
    const quoteStays = !compact || !q.note;
    return (
      <li key={q.id} className="min-w-0">
        <button type="button" disabled={!there} data-compact={compact || undefined} onClick={there ? () => onJumpToSource(q.sourceMessageId!, q, n) : undefined}
          title={there ? 'Show it in the chat' : undefined} aria-label={`Annotation ${n}: ${(q.note || passage).slice(0, 120)}${there ? ', show it in the chat' : ''}`}
          className={cn('group/row grid w-full min-w-0 grid-cols-[1.25rem_minmax(0,1fr)] gap-x-2.5 rounded-md text-start outline-none transition-[padding,background-color] focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-default data-[compact]:px-1.5 data-[compact]:py-1 data-[compact]:hover:bg-accent data-[compact]:disabled:hover:bg-transparent', ease)}>
          <span aria-hidden className={cn('mt-1.5 grid size-5 place-items-center rounded-full bg-info text-[11px] font-semibold text-on-tone transition-[margin,opacity] group-data-[compact]/row:mt-0', !there && 'opacity-60', ease)}>{n}</span>
          <span className="grid min-w-0">
            <span {...fold(quoteStays)}>
              <span>
                <span className={cn('grid rounded-md border-s-2 px-2.5 py-1.5 transition-[padding,background-color,border-color]', there ? 'border-info bg-muted group-hover/row:bg-muted' : 'border-dashed border-input bg-muted',
                  'group-data-[compact]/row:border-transparent group-data-[compact]/row:bg-transparent group-data-[compact]/row:px-0 group-data-[compact]/row:py-0 group-data-[compact]/row:group-hover/row:bg-transparent', ease)}>
                  <span {...fold(!compact)}>
                    <span><span className="flex items-center gap-1 pb-0.5 text-xs text-muted-foreground">{q.sourceAuthor || 'Quoted'}{!there && ' · message deleted'}{there && <ArrowUpRight aria-hidden className="size-3 opacity-0 transition-opacity group-hover/row:opacity-100" />}</span></span>
                  </span>
                  {/* The same words in both views, so nothing in them jumps while the box around them goes. */}
                  <span className={cn('text-muted-foreground', compact ? 'truncate' : 'line-clamp-3')}>{passage}</span>
                </span>
              </span>
            </span>
            {q.note ? (
              <span className={cn('pt-1.5 transition-[padding] group-data-[compact]/row:pt-0', compact ? 'truncate' : 'whitespace-pre-wrap', !there && 'text-muted-foreground', ease)}>{q.note}</span>
            ) : (
              <span {...fold(!compact)}>
                <span><span className="block pt-1.5 text-xs text-muted-foreground">No comment</span></span>
              </span>
            )}
          </span>
        </button>
      </li>
    );
  };
  return (
    <section data-slot="message-quote" data-compact={compact || undefined} aria-label={count} className={cn('grid min-w-0 max-w-160 grid-cols-[minmax(0,1fr)] overflow-hidden rounded-lg border bg-card text-sm', className)}>
      <header className="flex min-w-0 items-center gap-1.5 border-b bg-muted py-1 ps-3 pe-1">
        <TextQuote aria-hidden className="size-3.5 text-info" />
        <span className="text-xs font-medium">{count}</span>
        <div className="ms-auto flex shrink-0 items-center">
          {onShowAll && anyThere && (
            <Button variant="ghost" size="xs" className="text-muted-foreground" title={`Highlight ${them} in the chat`} onClick={onShowAll}>Show in chat</Button>
          )}
          {onCompactChange && (
            <Button variant="ghost" size="icon-xs" className="text-muted-foreground" aria-label={compact ? `Show ${count} in full` : `Show ${count} on one line each`} title={compact ? 'Show in full' : 'One line each'} onClick={() => onCompactChange(!compact)}>
              {compact ? <ChevronsUpDown /> : <ChevronsDownUp />}
            </Button>
          )}
        </div>
      </header>
      <ol data-compact={compact || undefined} className={cn('grid grid-cols-[minmax(0,1fr)] gap-3 p-3 transition-[gap,padding] data-[compact]:gap-0 data-[compact]:p-1.5', ease)}>
        {quotes.map(row)}
      </ol>
    </section>
  );
}

export { AnnotationEditor, AddToChatButton, AnnotationPin, QuoteTray, MessageQuote };
