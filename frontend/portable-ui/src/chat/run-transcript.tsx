// RunTranscript and RunTranscriptDialog: the whole of an assistant's run, or of a helper of the agent's Crew (a Claude sub-agent), as
// a timeline (3 Dec 2026: "full transcript modal may not be present for assistants"). As the real app's
// TranscriptView (apps/frontend/src/components/TranscriptView.tsx) draws it: the job, one slim row per tool call (an icon, what it did
// in a few words, a count on its right) that opens in place on the file, the matches, the command's output, the diff or the image, what
// it said along the way, and its answer in Markdown; the raw call behind a small link. Its entries are the real ones
// (AssistantTranscriptEntry in apps/frontend/src/api.ts), read by tool-views.ts. A run still going says so at its end, and grows.
//
//   <RunTranscriptDialog open={open} onOpenChange={setOpen} run={{ name: 'haiku', kind: 'assistant', state: 'running', startedAt, steps: 6 }}
//     entries={entries} />
import * as React from 'react';
import {
  Bot, Check, ChevronRight, FileCode, FileDiff, FileText, Folder, Globe, MessageSquare, Search, Sparkles, Terminal, TriangleAlert, Users, Wrench,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from '../base/button';
import { CodeBlock } from '../base/code-block';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../base/dialog';
import { DiffView } from '../derived/diff-view';
import { ImageFrame } from '../derived/image-frame';
import { Link } from '../derived/link';
import { Markdown } from '../derived/markdown';
import { StateBadge } from '../derived/state-badge';
import { Timestamp, useNow } from '../derived/timestamp';
import { RUN, type StateLook } from '../lib/states';
import { jobText, toolError, toolSummary, toolView, unifiedDiff, type ToolView } from './tool-views';
import { Spinner } from '../derived/spinner';

/** A duration in words: "42s", "3m 05s", "1h 02m"; "—" when there is none. */
function durationWords(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) return '—';
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
  return `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}m`;
}

/** One line of a run's transcript, as the box sends it (AssistantTranscriptEntry). */
export interface TranscriptEntry {
  kind: 'system' | 'user' | 'assistant' | 'tool_call' | 'tool_result' | 'error';
  text: string;
  tool?: string;
  /** A tool call's arguments, as JSON. */
  input?: string;
  /** An image it looked at, as a data: URL (a Read of a .png). */
  image?: string;
}

export type RunState = 'running' | 'done' | 'failed';
/** How a run went, as its StateBadge draws it (the Crew and Assistants sheets draw the same). */
export const RUN_STATE_LOOK: Record<RunState, StateLook> = { running: RUN.running, done: { ...RUN.completed, word: 'Done' }, failed: RUN.failed };

type Item =
  | { kind: 'job'; text: string }
  | { kind: 'system'; text: string }
  | { kind: 'said'; text: string; last: boolean }
  | { kind: 'tool'; tool: string; input: string; output: string; images: string[] }
  | { kind: 'error'; text: string };

/** Pairs each tool call with the results after it; the last thing said, after the last tool call, is the answer. */
export function itemsOf(entries: readonly TranscriptEntry[]): Item[] {
  const items: Item[] = [];
  for (const e of entries) {
    if (e.kind === 'tool_result') {
      const prev = items[items.length - 1];
      if (prev && prev.kind === 'tool') {
        if (e.image) prev.images.push(e.image);
        else prev.output = prev.output ? `${prev.output}\n${e.text}` : e.text;
        continue;
      }
      items.push({ kind: 'tool', tool: 'result', input: '', output: e.text, images: e.image ? [e.image] : [] });
    } else if (e.kind === 'tool_call') items.push({ kind: 'tool', tool: e.tool || '', input: e.input || '', output: '', images: [] });
    else if (e.kind === 'user') items.push({ kind: 'job', text: e.text });
    else if (e.kind === 'system') items.push({ kind: 'system', text: e.text });
    else if (e.kind === 'assistant') items.push({ kind: 'said', text: e.text, last: false });
    else items.push({ kind: 'error', text: e.text });
  }
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (it.kind === 'said') { it.last = true; break; }
    if (it.kind === 'tool') break;
  }
  return items;
}

const ICONS: Record<ToolView['type'], LucideIcon> = {
  read: FileText, search: Search, files: Folder, command: Terminal, edit: FileDiff, write: FileCode, web: Globe, other: Wrench,
};

export interface RunTranscriptProps extends Omit<React.ComponentProps<'ol'>, 'children'> {
  entries: readonly TranscriptEntry[];
  /** Still going: a "Working…" row at its end, and the answer so far is not called the answer. */
  live?: boolean;
  /** Leave the answer out (a card above shows it already). */
  answer?: boolean;
  /** Leave the job out (a title above is the job). */
  job?: boolean;
}

/** The timeline: a line down its side, each row's icon on it. */
function RunTranscript({ entries, live = false, answer = true, job = true, className, ...props }: RunTranscriptProps) {
  const items = itemsOf(entries).filter((it) => it.kind !== 'system' && (answer || !(it.kind === 'said' && it.last)) && (job || it.kind !== 'job'));
  return (
    <ol data-slot="run-transcript" data-live={live || undefined} className={cn('relative ms-3 grid min-w-0 gap-0.5 border-s ps-5', className)} {...props}>
      {items.map((it, i) => <li key={i} className="relative min-w-0">{itemView(it, live)}</li>)}
      {live && (
        <li data-slot="run-transcript-working" role="status" className="relative min-w-0">
          <Marker working />
          <p className="py-1.5 text-xs text-muted-foreground">Working…</p>
        </li>
      )}
    </ol>
  );
}

/** The dot on the timeline's line, with the row's icon in it. */
function Marker({ icon: Icon = Sparkles, tone = 'muted', working = false }: { icon?: LucideIcon; tone?: 'muted' | 'accent' | 'bad'; working?: boolean }) {
  return (
    <span aria-hidden className={cn('absolute -start-[32px] top-1 flex size-[22px] items-center justify-center rounded-full border bg-background',
      tone === 'accent' ? 'border-primary text-primary' : tone === 'bad' ? 'border-bad-line text-bad' : 'text-muted-foreground')}>
      {/* Under way: the kit's Spinner, never a pulse (src/no-pulse.test.ts). */}
      {working ? <Spinner size={12} /> : <Icon className="size-3" />}
    </span>
  );
}

const Caption = ({ className, children }: { className?: string; children: React.ReactNode }) => <p className={cn('text-xs font-medium', className)}>{children}</p>;

function itemView(it: Item, live: boolean) {
  switch (it.kind) {
    case 'job':
      return (
        <div data-kind="job" className="grid gap-1 py-1">
          <Marker icon={MessageSquare} />
          <Caption className="text-muted-foreground">Asked</Caption>
          <Markdown source={jobText(it.text).job} variant="comment" />
        </div>
      );
    case 'system':
      return null;
    case 'said':
      // While it runs, the last thing said is only the latest, not its answer.
      return it.last && !live ? (
        <div data-kind="answer" className="grid gap-1 py-1">
          <Marker icon={Check} tone="accent" />
          <Caption className="text-primary">Answered</Caption>
          <div className="rounded-md border border-info-line bg-info-soft px-3 py-2"><Markdown source={it.text} variant="comment" /></div>
        </div>
      ) : (
        <div data-kind="said" className="py-1 text-muted-foreground">
          <Marker icon={Sparkles} />
          <Markdown source={it.text} variant="comment" />
        </div>
      );
    case 'error':
      return (
        <div data-kind="error" className="py-1">
          <Marker icon={TriangleAlert} tone="bad" />
          <p className="text-xs break-words whitespace-pre-wrap text-bad">{it.text}</p>
        </div>
      );
    default:
      return <ToolRow tool={it.tool} input={it.input} output={it.output} images={it.images} />;
  }
}

/** One tool call: a slim row that opens in place on what it did. An image it read is open from the start. */
function ToolRow({ tool, input, output, images }: { tool: string; input: string; output: string; images: readonly string[] }) {
  const v = toolView(tool, input, output);
  const refused = toolError(output);
  const [open, setOpen] = React.useState(images.length > 0);
  const [raw, setRaw] = React.useState(false);
  const sum = refused ? { title: `${tool || 'A tool'} was refused`, meta: '' } : toolSummary(v);
  const imageOnly = images.length > 0 && v.type === 'read' && !v.code;
  const meta = imageOnly ? 'image' : sum.meta;
  return (
    <div data-kind="tool" data-view={v.type} data-slot="run-tool">
      <Marker icon={refused ? TriangleAlert : ICONS[v.type]} tone={refused ? 'bad' : 'muted'} />
      <Button variant="ghost" size="sm" aria-expanded={open} onClick={() => setOpen(!open)}
        className="-mx-2 h-auto w-[calc(100%+1rem)] min-w-0 justify-start gap-2 px-2 py-1.5 text-start font-normal">
        <span className={cn('min-w-0 flex-1 truncate', refused && 'text-bad')}>{sum.title}</span>
        {meta && <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{meta}</span>}
        <ChevronRight aria-hidden className={cn('size-3.5 shrink-0 text-muted-foreground transition-transform', open && 'rotate-90')} />
      </Button>
      {open && (
        <div data-slot="run-tool-body" className="grid min-w-0 gap-2 pt-1 pb-2">
          {raw ? <RawCall tool={tool} input={input} output={output} />
            : refused ? <p className="text-xs text-bad">{refused}</p>
              : !imageOnly && <ViewBody v={v} />}
          {images.map((src, i) => <ImageFrame key={i} src={src} alt={`An image ${tool} read`} checker zoomable className="size-48 rounded-md border" />)}
          <Button variant="link" size="xs" className="h-auto justify-self-start p-0 text-xs text-muted-foreground" onClick={() => setRaw(!raw)}>
            {raw ? 'Show it plainly' : 'Show the raw call'}
          </Button>
        </div>
      )}
    </div>
  );
}

function prettyJson(s: string): string {
  try { return JSON.stringify(JSON.parse(s), null, 2); } catch { return s; }
}

function RawCall({ tool, input, output }: { tool: string; input: string; output: string }) {
  return (
    <>
      <CodeBlock code={prettyJson(input)} language="json" title={`${tool} called with`} wrap maxHeight="14rem" />
      {output && <CodeBlock code={output} title="What came back" wrap maxHeight="16rem" />}
    </>
  );
}

const MAX_LISTED = 40;

function ViewBody({ v }: { v: ToolView }) {
  switch (v.type) {
    case 'read':
      return v.code ? <CodeBlock code={v.code} language={v.path} title={v.path} startLine={v.from ?? 1} maxHeight="16rem" />
        : <p className="text-xs text-muted-foreground">{v.path} is empty.</p>;
    case 'search':
      return v.matches.length ? <MatchList matches={v.matches} /> : <FileList files={v.files} empty="Nothing matched." />;
    case 'files':
      return <FileList files={v.files} empty="No files." />;
    case 'command':
      return <CodeBlock code={`$ ${v.command}${v.output ? `\n${v.output}` : ''}`} language="bash" title="Terminal" lineNumbers={false} wrap maxHeight="16rem" />;
    case 'edit':
      return <DiffView diff={unifiedDiff(v.path, v.before, v.after)} wrap />;
    case 'write':
      return <CodeBlock code={v.code} language={v.path} title={`${v.path} (new)`} maxHeight="16rem" />;
    case 'web':
      return (
        <>
          {v.url && <Link href={v.url} className="text-xs break-all">{v.url}</Link>}
          {v.query && <p className="text-xs text-muted-foreground">{v.url ? `Asked of the page: ${v.query}` : `Query: ${v.query}`}</p>}
          {v.output && <CodeBlock code={v.output} title="What came back" wrap maxHeight="15rem" />}
        </>
      );
    default:
      return <RawCall tool={v.tool} input={v.input} output={v.output} />;
  }
}

function MatchList({ matches }: { matches: readonly { file: string; line: number | null; text: string }[] }) {
  const byFile = new Map<string, { line: number | null; text: string }[]>();
  for (const m of matches.slice(0, MAX_LISTED * 3)) byFile.set(m.file, [...(byFile.get(m.file) ?? []), m]);
  return (
    <div data-slot="run-matches" className="grid gap-2 rounded-md border p-2 text-xs">
      {[...byFile.entries()].map(([file, ms]) => (
        <div key={file} className="min-w-0">
          <p className="truncate font-mono font-medium">{file}</p>
          <ul className="mt-1 grid gap-0.5">
            {ms.map((m, i) => (
              <li key={i} className="flex min-w-0 gap-2 font-mono">
                <span className="w-8 shrink-0 text-end text-muted-foreground tabular-nums">{m.line ?? ''}</span>
                <span className="min-w-0 truncate">{m.text}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {matches.length > MAX_LISTED * 3 && <p className="text-muted-foreground">…and {matches.length - MAX_LISTED * 3} more</p>}
    </div>
  );
}

function FileList({ files, empty }: { files: readonly string[]; empty: string }) {
  if (!files.length) return <p className="text-xs text-muted-foreground">{empty}</p>;
  return (
    <ul data-slot="run-files" className="grid gap-0.5 rounded-md border p-2 text-xs">
      {files.slice(0, MAX_LISTED).map((f) => (
        <li key={f} className="flex min-w-0 items-center gap-2">
          {f.endsWith('/') ? <Folder aria-hidden className="size-3 shrink-0 text-muted-foreground" /> : <FileText aria-hidden className="size-3 shrink-0 text-muted-foreground" />}
          <span className="truncate font-mono">{f}</span>
        </li>
      ))}
      {files.length > MAX_LISTED && <li className="text-muted-foreground">…and {files.length - MAX_LISTED} more</li>}
    </ul>
  );
}

// ── The dialog ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The run a transcript is of: who ran it, how it went and when. */
export interface TranscriptRun {
  /** The assistant ("haiku") or the helper ("Explore"). */
  name: string;
  /** An assistant the agent handed a job to, or a helper of its Crew (a sub-agent in the box). */
  kind: 'assistant' | 'crew';
  state: RunState;
  startedAt: string;
  /** Last heard from, once it has ended. */
  endedAt?: string | null;
  /** Its tool calls; `stepsPartial` when only the end of a long transcript was read ("100+ steps"). */
  steps?: number;
  stepsPartial?: boolean;
  /** The model it ran on. */
  model?: string;
}

export interface RunTranscriptDialogProps {
  open: boolean;
  onOpenChange(open: boolean): void;
  run: TranscriptRun;
  entries: readonly TranscriptEntry[];
}

/** "for 4m 12s" while it runs, "took 8m 10s" once ended. */
function runTime(run: TranscriptRun, now: number): string {
  const start = Date.parse(run.startedAt);
  if (!Number.isFinite(start)) return '';
  if (run.state === 'running') return `for ${durationWords((now - start) / 1000)}`;
  const end = run.endedAt ? Date.parse(run.endedAt) : NaN;
  return Number.isFinite(end) && end >= start ? `took ${durationWords((end - start) / 1000)}` : '';
}

/** A run's transcript in the base Dialog: its name, state and time over the timeline, which scrolls; the whole screen on a phone. While
 *  it runs, the timeline follows what comes in, unless the reader has scrolled up to read. */
function RunTranscriptDialog({ open, onOpenChange, run, entries }: RunTranscriptDialogProps) {
  const now = useNow('second');
  const live = run.state === 'running';
  const body = React.useRef<HTMLDivElement>(null);
  const atFoot = React.useRef(true);
  React.useLayoutEffect(() => {
    const el = body.current;
    if (el && live && atFoot.current) el.scrollTop = el.scrollHeight;
  }, [entries.length, live]);
  const steps = run.steps ?? entries.filter((e) => e.kind === 'tool_call').length;
  const facts = [runTime(run, now), `${steps}${run.stepsPartial ? '+' : ''} ${steps === 1 && !run.stepsPartial ? 'step' : 'steps'}`, run.model].filter(Boolean);
  const Icon = run.kind === 'crew' ? Users : Bot;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent fullOnPhone data-slot="run-transcript-dialog" data-state-run={run.state}
        className="flex flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <DialogHeader className="gap-1.5 border-b px-5 pt-5 pb-3 pe-12 text-start sm:text-start">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            <DialogTitle className="min-w-0 truncate text-base">{run.name}</DialogTitle>
            <StateBadge look={RUN_STATE_LOOK[run.state]} className="text-xs" />
          </div>
          <DialogDescription className="text-xs">
            {run.kind === 'crew' ? 'A helper of the agent' : 'An assistant run'} · started <Timestamp value={run.startedAt} />
            {facts.map((f) => <React.Fragment key={f}> · <span className="tabular-nums">{f}</span></React.Fragment>)}
          </DialogDescription>
        </DialogHeader>
        <div ref={body} data-slot="run-transcript-body" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4"
          onScroll={(e) => { const el = e.currentTarget; atFoot.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48; }}>
          {entries.length ? <RunTranscript entries={entries} live={live} />
            : <p className="text-sm text-muted-foreground">{live ? 'Nothing yet: it has just started.' : 'Nothing was kept of this run.'}</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export { RunTranscript, RunTranscriptDialog };
