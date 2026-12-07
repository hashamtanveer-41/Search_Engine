// Composer: where a chat message is written. The field grows with what is typed (to a cap, then
// scrolls); Enter sends and Shift+Enter starts a line; Send is off while there is nothing to send.
// Files added (the clip, a paste or a drop) wait above the field as tiles (AttachmentTile): a picture
// can take a caption and be marked up in the image editor before it goes; any file can be taken off. With
// `later`, a chevron beside Send offers "Send when the agent is free" (also Mod+Enter), the app's
// times to schedule it, and with `onSchedule` a date and time of the person's choosing. `top` holds what
// sits inside the box above the field (a question card, the message being replied to). Disabled, it says why in the field.
//
//   <Composer value={draft} onValueChange={setDraft} onSend={send} placeholder="Message the agent" />
import * as React from 'react';
import { Keys } from '../keys';
import { ArrowUp, CalendarClock, ChevronDown, Clock, CornerDownLeft, Flag, Paperclip } from 'lucide-react';
import { cn } from '../lib/utils';
import { useHeld } from '../lib/use-held';
import { Button } from '../base/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, DropdownMenuShortcut } from '../base/dropdown-menu';
import { Kbd } from '../base/kbd';
import { Popover, PopoverAnchor, PopoverContent } from '../base/popover';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../base/tooltip';
import { Spinner } from '../derived/spinner';
import { DatePicker } from '../derived/date-picker';
import { acceptSuggestion, detectQuery, rankSuggestions, SuggestList, type ComposerSuggest, type SuggestItem } from './composer-suggest';
import { FinishLineStrip, type ComposerFinishLine } from './finish-line';
import { TimePicker } from '../derived/time-picker';
import { AttachmentTile, type AttachmentUpload } from './attachment-tile';
import { ImageEditor } from './image-editor/image-editor';
import { canHoldLayers, type ImageLayer } from './image-editor/image-layers';

export interface ComposerLater {
  onQueue(): void;
  picks?: readonly { label: string; onPick(): void }[];
  /** A time of the person's own choosing: with it the menu offers "Pick a date and time…". */
  onSchedule?(at: Date): void;
}

const pad = (n: number) => String(n).padStart(2, '0');
const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** The date and time picked, as a Date in the person's own time zone, or null while either is missing. */
export function scheduledAt(day: string, time: string): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day), t = /^(\d{2}):(\d{2})$/.exec(time);
  return d && t ? new Date(+d[1], +d[2] - 1, +d[3], +t[1], +t[2]) : null;
}

/** Send later at a date and time picked here: today and the next whole hour to start with; a time already past is refused. */
function ScheduleCard({ onSchedule, onDone }: { onSchedule(at: Date): void; onDone(): void }) {
  const start = React.useMemo(() => { const d = new Date(); d.setMinutes(0, 0, 0); d.setHours(d.getHours() + 1); return d; }, []);
  const [day, setDay] = React.useState(isoDay(start));
  const [time, setTime] = React.useState(`${pad(start.getHours())}:00`);
  const at = scheduledAt(day, time);
  const past = at !== null && at.getTime() <= Date.now();
  const when = at && !past ? at.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : null;
  return (
    <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (at && !past) { onSchedule(at); onDone(); } }}>
      <p className="flex items-center gap-1.5 text-sm font-medium"><CalendarClock aria-hidden className="size-4 text-muted-foreground" />Schedule the message</p>
      <div className="grid grid-cols-[minmax(0,1fr)_7.5rem] gap-2">
        <DatePicker aria-label="Day" value={day} onValueChange={setDay} min={isoDay(new Date())} />
        <TimePicker aria-label="Time" value={time} onValueChange={setTime} />
      </div>
      <p role={past ? 'alert' : undefined} className={cn('text-xs', past ? 'text-bad' : 'text-muted-foreground')}>
        {past ? 'That time has passed: pick a later one.' : when ? `Sends ${when}` : 'Pick a day and a time.'}
      </p>
      <div className="flex justify-end gap-2">
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>Cancel</Button>
        <Button type="submit" size="sm" disabled={!at || past}>Schedule</Button>
      </div>
    </form>
  );
}

/** A file waiting to go with the message, with what was added to it here. */
export interface ComposerAttachment {
  id: string;
  file: File;
  /** A picture's caption. */
  caption?: string;
  /** Marks drawn over a picture, kept beside it, and the natural size they are placed against. */
  layers?: readonly ImageLayer[];
  natural?: { width: number; height: number };
  upload?: AttachmentUpload;
}

let made = 0;
/** A file just added, as an attachment. */
export const attachmentOf = (file: File): ComposerAttachment => ({ id: `att-${Date.now().toString(36)}-${(made += 1)}`, file });

const isPicture = (f: File) => f.type.startsWith('image/') || /\.(png|jpe?g|gif|webp|avif|svg)$/i.test(f.name);

/** A local preview for each picture, made once and let go when it leaves. */
function usePreviews(attachments: readonly ComposerAttachment[]): ReadonlyMap<string, string> {
  const urls = React.useRef(new Map<string, string>());
  const now = new Map<string, string>();
  for (const a of attachments) {
    if (!isPicture(a.file) || typeof URL.createObjectURL !== 'function') continue;
    now.set(a.id, urls.current.get(a.id) ?? URL.createObjectURL(a.file));
  }
  React.useEffect(() => {
    for (const [id, url] of urls.current) if (!now.has(id)) URL.revokeObjectURL(url);
    urls.current = now;
  });
  React.useEffect(() => () => { for (const url of urls.current.values()) URL.revokeObjectURL(url); }, []);
  return now;
}

export interface ComposerProps extends Omit<React.ComponentProps<'div'>, 'onChange'> {
  value: string;
  onValueChange(value: string): void;
  onSend(): void;
  placeholder?: string;
  attachments?: readonly ComposerAttachment[];
  onAttachmentsChange?(attachments: ComposerAttachment[]): void;
  /** A failed upload's Retry. */
  onRetryAttachment?(id: string): void;
  /** Accepted file types, as an input's `accept`. */
  accept?: string;
  sending?: boolean;
  /** Why nothing can be written now: shown in the field, which is off. */
  disabledReason?: string;
  later?: ComposerLater;
  /** Over everything else in the box, with a line under it: an agent's question waiting for an answer (ChatQuestion `attached`). */
  top?: React.ReactNode;
  /** A row over the field, inside the box. */
  toolbar?: React.ReactNode;
  /** What waits to go with the message, between the toolbar and the field (the annotations' chip). */
  tray?: React.ReactNode;
  /** Drawn in the field's place. */
  instead?: React.ReactNode;
  /** Drawn under the field, letter for letter, scrolled with it (MarkdownComposer's drawn Markdown): the field's own letters go
   *  clear, its caret and selection stay. What is drawn must keep each letter's width, or the caret leaves its letter. */
  backdrop?: React.ReactNode;
  /** Laid out as the backdrop is, but over the field, scrolled with it, and not pressed through except where it says so
   *  (`pointer-events-auto`): buttons that belong to a place in the text (a table's own Markdown button). */
  overlay?: React.ReactNode;
  fieldRef?: React.Ref<HTMLTextAreaElement>;
  /** Keys in the field before the composer's own (Enter sends): call preventDefault to take one. */
  onFieldKeyDown?(e: React.KeyboardEvent<HTMLTextAreaElement>): void;
  /** The tallest the field grows, in lines. */
  maxLines?: number;
  /** More tools that put something in the message, beside Add files (ComposerTool buttons): given `insert`, which puts text at the caret. */
  tools?(insert: (text: string) => void): React.ReactNode;
  /** Groups of their own on the send row, after the ones that put something in (ComposerToolGroup each): what the workspace holds, how the
   *  message is shown. Each is set apart from the next by a line, the finish line last. */
  toolGroups?(insert: (text: string) => void): React.ReactNode;
  /** Who can be mentioned after `@`, and the commands after `/` at a line's start: a list opens as they are typed. */
  suggest?: ComposerSuggest;
  /** The finish line: a flag on the send row, and a strip at the top while one is set or being written. */
  finishLine?: ComposerFinishLine;
}

/** A group of tools on the composer's send row, named for a screen reader and set apart from the one before it by a short line (*  2 Dec 2026: "separate them into proper idiomatic sections"). */
export function ComposerToolGroup({ label, className, children, ...props }: React.ComponentProps<'div'> & { label: string }) {
  return (
    <div role="group" aria-label={label} data-slot="composer-tool-group"
      className={cn('flex items-center gap-0.5 [&+&]:ms-1.5 [&+&]:border-s [&+&]:ps-1.5', className)} {...props}>{children}</div>
  );
}

/** A tool on the composer's send row: an icon button with its name (and key) in a tooltip. */
export function ComposerTool({ label, shortcut, children, ...props }: React.ComponentProps<typeof Button> & { label: string; shortcut?: string }) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button type="button" variant="ghost" size="icon-sm" aria-label={label} className="text-muted-foreground hover:text-foreground" onMouseDown={(e) => e.preventDefault()} {...props}>{children}</Button>
        </TooltipTrigger>
        <TooltipContent>{label}{shortcut && <Kbd className="ms-2">{shortcut}</Kbd>}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/** Mod+Enter on a Mac is ⌘, elsewhere Ctrl. */
const isMod = (e: React.KeyboardEvent) => e.metaKey || e.ctrlKey;

function Composer({ value, onValueChange, onSend, placeholder = 'Write a message', attachments = [], onAttachmentsChange, onRetryAttachment, accept, sending = false, disabledReason, later, top, toolbar, tray, instead, backdrop, overlay, fieldRef, onFieldKeyDown, maxLines = 10, tools, toolGroups, suggest, finishLine, className, ...props }: ComposerProps) {
  const field = React.useRef<HTMLTextAreaElement>(null);
  const under = React.useRef<HTMLDivElement>(null);
  const above = React.useRef<HTMLDivElement>(null);
  React.useImperativeHandle(fieldRef, () => field.current!, []);
  const picker = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  const off = disabledReason !== undefined;
  const ready = !off && !sending && (value.trim() !== '' || attachments.length > 0) && !attachments.some((a) => a.upload?.status === 'uploading');
  const [scheduling, setScheduling] = React.useState(false);
  const [settingLine, setSettingLine] = React.useState(false);
  // The autocomplete: the caret as the field last reported it, what is typed there, and the option with the cursor.
  const [caret, setCaret] = React.useState<number | null>(null);
  const [active, setActive] = React.useState(0);
  const [dismissed, setDismissed] = React.useState<number | null>(null);
  const listId = React.useId();
  const query = suggest && caret !== null && !off ? detectQuery(value, caret, { mentions: !!suggest.mentions?.length, commands: !!suggest.commands?.length }) : null;
  const options = query && query.start !== dismissed ? rankSuggestions((query.char === '@' ? suggest?.mentions : suggest?.commands) ?? [], query.query).slice(0, 8) : [];
  const listOpen = options.length > 0;
  // The list, held while it closes (the base Popover keeps drawing it, so it goes on its spring and not blank).
  const shownList = useHeld(listOpen && query ? { query, options, at: Math.min(active, options.length - 1) } : null);
  const box = React.useRef<HTMLDivElement>(null);
  const at = Math.min(active, Math.max(0, options.length - 1));
  React.useEffect(() => { setActive(0); }, [query?.start, query?.query]);
  React.useEffect(() => { if (query?.start !== dismissed) setDismissed(null); }, [query?.start]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (item: SuggestItem) => {
    if (!query) return;
    const next = acceptSuggestion(value, query, item.value);
    onValueChange(next.text);
    setCaret(next.caret);
    requestAnimationFrame(() => { field.current?.focus(); field.current?.setSelectionRange(next.caret, next.caret); });
  };
  const suggestKey = (e: React.KeyboardEvent) => {
    if (!listOpen) return false;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setActive((at + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length); return true; }
    if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') { e.preventDefault(); pick(options[at]); return true; }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setDismissed(query!.start); return true; }
    return false;
  };
  /** Puts text at the caret (a tool's @ or /), and the caret after it. */
  const insert = (text: string) => {
    const el = field.current;
    const at = el ? el.selectionStart : value.length, to = el ? el.selectionEnd : value.length;
    onValueChange(value.slice(0, at) + text + value.slice(to));
    setCaret(at + text.length);
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(at + text.length, at + text.length); });
  };
  const previews = usePreviews(attachments);
  const [drawing, setDrawing] = React.useState<string | null>(null);
  const drawn = drawing ? attachments.find((a) => a.id === drawing) : undefined;
  // The picture being marked up, held while its editor closes. The editor stays mounted, opened and closed by `open`, so it rises in
  // and fades out (3 Dec 2026: mounted already open and dropped on close, it had neither).
  const drawnSrc = drawn ? previews.get(drawn.id) : undefined;
  const marking = useHeld(drawn && drawnSrc ? { drawn, src: drawnSrc } : null);
  const change = (id: string, patch: Partial<ComposerAttachment>) => onAttachmentsChange?.(attachments.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  React.useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = 'auto';
    const line = parseFloat(getComputedStyle(el).lineHeight) || 20;
    el.style.height = `${Math.min(el.scrollHeight, line * maxLines + 16)}px`;
  }, [value, maxLines]);
  const add = (list: FileList | File[] | null) => { if (list && list.length && onAttachmentsChange) onAttachmentsChange([...attachments, ...Array.from(list).map(attachmentOf)]); };
  return (
    <div ref={box} data-slot="composer" data-dragging={dragging || undefined}
      onDragOver={(e) => { if (onAttachmentsChange && e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDragging(true); } }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { if (!onAttachmentsChange) return; e.preventDefault(); setDragging(false); add(e.dataTransfer.files); }}
      className={cn('@container/composer relative grid rounded-xl border bg-card shadow-xs transition-colors focus-within:border-input data-[dragging]:border-info data-[dragging]:bg-info-soft', off && 'bg-muted', className)} {...props}>
      {/* The @ and / suggestions: the base Popover, persistent (it stays open while the field or the page scrolls) and anchored over the
          field, so it opens and closes on the kit's spring (3 Dec 2026). The focus stays in the field: a press there,
          or a key typed, is not outside it; Escape or a press elsewhere sets this query aside, as Escape in the field does. */}
      <Popover open={listOpen} onOpenChange={(o) => { if (!o && query) setDismissed(query.start); }}>
        <PopoverAnchor asChild><span aria-hidden data-slot="composer-suggest-anchor" className="pointer-events-none absolute inset-x-2 top-0 h-0" /></PopoverAnchor>
        {shownList && (
          <PopoverContent persistent side="top" align="start" sideOffset={8} onOpenAutoFocus={(e) => e.preventDefault()} onCloseAutoFocus={(e) => e.preventDefault()}
            onInteractOutside={(e) => { if (e.target instanceof Node && box.current?.contains(e.target)) e.preventDefault(); }}
            className="w-(--radix-popover-trigger-width) rounded-lg p-0">
            <SuggestList id={listId} query={shownList.query} items={shownList.options} active={shownList.at} onActive={setActive} onPick={pick} />
          </PopoverContent>
        )}
      </Popover>
      {top && <div className="border-b">{top}</div>}
      {finishLine && <FinishLineStrip line={finishLine} editing={settingLine} onEditingChange={(v) => { setSettingLine(v); if (!v) requestAnimationFrame(() => field.current?.focus()); }} />}
      {toolbar}
      {tray && <div className="px-3 pt-2">{tray}</div>}
      {attachments.length > 0 && (
        <ul aria-label="Files to send" className="flex flex-wrap items-start gap-4 px-3.5 pt-4 pb-1">
          {attachments.map((a) => {
            const preview = previews.get(a.id);
            const markable = preview !== undefined && canHoldLayers(a.file.name);
            return (
              <AttachmentTile key={a.id} name={a.file.name} size={a.file.size} previewUrl={preview} caption={a.caption} upload={a.upload}
                layers={a.layers} natural={a.natural}
                onCaptionChange={preview !== undefined ? (caption) => change(a.id, { caption }) : undefined}
                onDraw={markable ? () => setDrawing(a.id) : undefined}
                onRetry={onRetryAttachment && (() => onRetryAttachment(a.id))}
                onRemove={() => onAttachmentsChange?.(attachments.filter((x) => x.id !== a.id))} />
            );
          })}
        </ul>
      )}
      <ImageEditor open={!!drawn && !!drawnSrc} src={marking?.src ?? ''} name={marking?.drawn.file.name ?? ''} layers={marking?.drawn.layers ?? []} onClose={() => setDrawing(null)}
        onSave={(layers, natural) => { if (marking) change(marking.drawn.id, { layers, natural }); setDrawing(null); }} />
      {instead}
      <div data-slot="composer-field" className="relative min-w-0" hidden={instead !== undefined && instead !== null}>
      {backdrop !== undefined && backdrop !== null && (
        <div ref={under} aria-hidden data-slot="composer-backdrop"
          className="pointer-events-none absolute inset-0 overflow-hidden px-3.5 pt-2.5 pb-2.5 text-sm leading-5 break-words whitespace-pre-wrap [scrollbar-gutter:stable]">{backdrop}</div>
      )}
      <textarea ref={field} rows={1} hidden={instead !== undefined && instead !== null} value={value} disabled={off} aria-label={placeholder} placeholder={off ? disabledReason : placeholder}
        role={suggest ? 'combobox' : undefined} aria-expanded={suggest ? listOpen : undefined} aria-controls={listOpen ? listId : undefined}
        aria-activedescendant={listOpen ? `${listId}-${at}` : undefined} aria-autocomplete={suggest ? 'list' : undefined}
        onChange={(e) => { onValueChange(e.target.value); setCaret(e.target.selectionStart); }}
        onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
        onScroll={(e) => { for (const layer of [under.current, above.current]) if (layer) layer.scrollTop = e.currentTarget.scrollTop; }}
        onBlur={() => setCaret(null)}
        onPaste={(e) => { if (onAttachmentsChange && e.clipboardData.files.length) { e.preventDefault(); add(e.clipboardData.files); } }}
        onKeyDown={(e) => {
          if (suggestKey(e)) return;
          onFieldKeyDown?.(e);
          if (e.defaultPrevented || e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
          e.preventDefault();
          if (!ready) return;
          if (isMod(e) && later) later.onQueue(); else onSend();
        }}
        className={cn('relative block max-h-[50dvh] min-h-16 w-full resize-none sm:min-h-20 bg-transparent px-3.5 pt-2.5 pb-2.5 text-sm leading-5 outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed',
          backdrop !== undefined && backdrop !== null && 'text-transparent caret-foreground [scrollbar-gutter:stable] selection:bg-info-soft selection:text-transparent')} />
      {overlay !== undefined && overlay !== null && (
        <div ref={above} data-slot="composer-overlay"
          // It only ever follows the field: scrolled by anything else (a field in it brought into view), it goes back to where the field is;
          // a wheel over what it lets be pressed (a table) scrolls the field, as it would anywhere else on the text.
          onScroll={(e) => { const f = field.current; if (f && f.scrollTop !== e.currentTarget.scrollTop) e.currentTarget.scrollTop = f.scrollTop; }}
          onWheel={(e) => { const f = field.current; if (f) f.scrollTop += e.deltaMode === 1 ? e.deltaY * 20 : e.deltaY; }}
          className="pointer-events-none absolute inset-0 overflow-hidden px-3.5 pt-2.5 pb-2.5 text-sm leading-5 break-words whitespace-pre-wrap [scrollbar-gutter:stable]">{overlay}</div>
      )}
      </div>
      {/* A line between what is written and the row that acts on it (30 Nov 2026). */}
      <div data-slot="composer-actions" className="flex items-center gap-1 border-t px-2 py-1.5">
        {/* In groups, each set apart by a line: what goes into the message, then the caller's own (the workspace's, how it is shown), the
            finish line last. */}
        {(onAttachmentsChange || tools) && (
          <ComposerToolGroup label="Add to the message">
            {onAttachmentsChange && (
              <>
                <ComposerTool label="Add files" disabled={off} onClick={() => picker.current?.click()}><Paperclip /></ComposerTool>
                <input ref={picker} type="file" multiple accept={accept} hidden onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
              </>
            )}
            {tools?.(insert)}
          </ComposerToolGroup>
        )}
        {toolGroups?.(insert)}
        {finishLine && (
          <ComposerToolGroup label="Finish line">
            <ComposerTool label={finishLine.text ? 'Change the finish line' : 'Set a finish line'} aria-pressed={settingLine} disabled={off}
              className={cn(finishLine.text && 'text-info hover:text-info')} onClick={() => setSettingLine(!settingLine)}><Flag /></ComposerTool>
          </ComposerToolGroup>
        )}
        {/* The keys, shown rather than spelled out: a quiet ↵ by Send once there is something to send, and both in its tooltip. */}
        <Kbd aria-hidden className={cn('ms-auto me-2 gap-0.5 transition-opacity pointer-coarse:hidden', ready ? 'opacity-70' : 'opacity-0')}><CornerDownLeft className="size-3" /></Kbd>
        <Popover open={scheduling} onOpenChange={setScheduling}>
        <PopoverAnchor asChild>
        <div className="flex items-center">
          {/* Its own provider: the composer works in a page that has none. */}
          <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              {/* With room to spare it says Send beside its arrow; a narrow box keeps the arrow alone (30 Nov 2026). */}
              <Button size="sm" aria-label={sending ? 'Sending' : 'Send'} aria-keyshortcuts="Enter" disabled={!ready} onClick={onSend}
                className={cn('@max-[36rem]/composer:size-7 @max-[36rem]/composer:px-0', later && 'rounded-e-none')}>
                {sending ? <Spinner size={14} /> : <ArrowUp />}<span aria-hidden className="@max-[36rem]/composer:hidden">{sending ? 'Sending' : 'Send'}</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top" className="grid grid-cols-[auto_auto] items-center gap-x-3 gap-y-1">
              <span>Send</span><Keys combo="Enter" className="justify-self-end" />
              <span>New line</span><Keys combo="Shift+Enter" className="justify-self-end" />
              {later && <><span>When the agent is free</span><Keys combo="Mod+Enter" className="justify-self-end" /></>}
            </TooltipContent>
          </Tooltip>
          </TooltipProvider>
          {later && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon-sm" aria-label="Send later" disabled={!ready} className="w-6 rounded-s-none border-s border-primary-press"><ChevronDown /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuItem onSelect={later.onQueue}><Clock />Send when the agent is free<DropdownMenuShortcut><Keys combo="Mod+Enter" /></DropdownMenuShortcut></DropdownMenuItem>
                {later.picks && later.picks.length > 0 && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Schedule</DropdownMenuLabel>
                    {later.picks.map((p) => <DropdownMenuItem key={p.label} onSelect={p.onPick}>{p.label}</DropdownMenuItem>)}
                  </>
                )}
                {later.onSchedule && (
                  <>
                    {!(later.picks && later.picks.length > 0) && <DropdownMenuSeparator />}
                    <DropdownMenuItem onSelect={() => setScheduling(true)}><CalendarClock />Pick a date and time…</DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        </PopoverAnchor>
        {later?.onSchedule && (
          <PopoverContent side="top" align="end" aria-label="Schedule the message" className="w-80 p-3"
            // The menu's focus going back to its chevron is not a reason to close: only a press outside, or Escape, is.
            onFocusOutside={(e) => e.preventDefault()}>
            <ScheduleCard onSchedule={later.onSchedule} onDone={() => setScheduling(false)} />
          </PopoverContent>
        )}
        </Popover>
      </div>
    </div>
  );
}

export { Composer };
