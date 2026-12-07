// Diff: how one text became another, line by line: an added line in the ok tone with +, a removed one in
// bad with −, unchanged ones plain, each with its number on the old and the new side; the words that
// changed inside a changed line marked more strongly, and the code coloured by its language (CodeBlock's
// highlighter) where no words are marked. Long runs of unchanged lines fold behind "Show N unchanged
// lines". `layout="split"` puts the old and the new side by side. Give it the two texts (`before`,
// `after`: the lines between them are found here) or lines already worked out (`lines`, from a patch:
// DiffView reads `git diff` into files of them).
//
// Long lines scroll sideways; `wrap` wraps them between words instead, each wrapped line kept under its code (the sign and the numbers
// have columns of their own).
//
//   <Diff before={oldSrc} after={newSrc} language="ts" />
import * as React from 'react';
import { ChevronsUpDown } from 'lucide-react';
import { cn } from '../lib/utils';
import { highlight } from './syntax';
import { CopyCodeButton, FileGlyph, languageFor, SyntaxLine, WrapToggle } from './code-block';

export interface DiffLine { type: 'add' | 'del' | 'ctx'; old: number | null; new: number | null; text: string }
export type DiffRow = DiffLine | { type: 'hunk'; text: string };

/** Past this many line pairs, two texts are compared as all removed then all added (no search). */
const MAX_PAIRS = 4_000_000;

/** The lines between two texts: what stayed, what went, what came (the longest run they share). */
export function diffLines(before: string, after: string): DiffLine[] {
  const a = before.replace(/\n$/, '').split('\n'), b = after.replace(/\n$/, '').split('\n');
  if (before === '') a.length = 0;
  if (after === '') b.length = 0;
  const out: DiffLine[] = [];
  if (a.length * b.length > MAX_PAIRS) {
    a.forEach((t, i) => out.push({ type: 'del', old: i + 1, new: null, text: t }));
    b.forEach((t, i) => out.push({ type: 'add', old: null, new: i + 1, text: t }));
    return out;
  }
  // The length of the longest shared run from each pair of positions to the ends.
  const w = b.length + 1;
  const len = new Uint32Array((a.length + 1) * w);
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--)
    len[i * w + j] = a[i] === b[j] ? len[(i + 1) * w + j + 1] + 1 : Math.max(len[(i + 1) * w + j], len[i * w + j + 1]);
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { out.push({ type: 'ctx', old: i + 1, new: j + 1, text: a[i] }); i++; j++; }
    else if (j < b.length && (i === a.length || len[i * w + j + 1] >= len[(i + 1) * w + j])) { out.push({ type: 'add', old: null, new: j + 1, text: b[j] }); j++; }
    else { out.push({ type: 'del', old: i + 1, new: null, text: a[i] }); i++; }
  }
  // Removals before the additions that replace them, as patches read.
  for (let k = 0; k < out.length; k++) {
    if (out[k].type !== 'add') continue;
    let e = k; while (out[e]?.type === 'add') e++;
    let d = e; while (out[d]?.type === 'del') d++;
    if (d > e) { out.splice(k, d - k, ...out.slice(e, d), ...out.slice(k, e)); k = d - 1; } else k = e - 1;
  }
  return out;
}

/** Where two versions of a line differ: [start, end) in each, after their common start and end. */
export function changedSpan(a: string, b: string): [[number, number], [number, number]] {
  let s = 0;
  while (s < a.length && s < b.length && a[s] === b[s]) s++;
  let e = 0;
  while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
  return [[s, a.length - e], [s, b.length - e]];
}

const ROW: Record<DiffLine['type'], string> = { add: 'bg-ok-soft', del: 'bg-bad-soft', ctx: '' };
const SIGN: Record<DiffLine['type'], string> = { add: '+', del: '−', ctx: ' ' };

export interface DiffProps extends Omit<React.ComponentProps<'div'>, 'title'> {
  before?: string;
  after?: string;
  /** Lines already worked out (a patch's); used instead of `before` and `after`. */
  lines?: readonly DiffRow[];
  /** A language's name or a file's, for the colours. */
  language?: string;
  layout?: 'unified' | 'split';
  wordDiff?: boolean;
  /** Unchanged lines kept round each change; longer runs fold. */
  contextLines?: number;
  /** Long lines wrap between words, under their code, instead of scrolling sideways, at first; the header's Wrap changes it. */
  wrap?: boolean;
  onWrapChange?(wrap: boolean): void;
  /** A header as CodeBlock's: this name (a file's, with its FileGlyph), then `actions`, Wrap and Copy (the new text). Without it, no header. */
  title?: React.ReactNode;
  actions?: React.ReactNode;
}

function Diff({ before = '', after = '', lines: given, language, layout = 'unified', wordDiff = true, contextLines = 3, wrap: wrapAtFirst = false, onWrapChange, title, actions, className, ...props }: DiffProps) {
  const [wrap, setWrapState] = React.useState(wrapAtFirst);
  React.useEffect(() => setWrapState(wrapAtFirst), [wrapAtFirst]);
  const setWrap = (w: boolean) => { setWrapState(w); onWrapChange?.(w); };
  const lines = React.useMemo<readonly DiffRow[]>(() => given ?? diffLines(before, after), [given, before, after]);
  const lang = languageFor(language);
  const colour = React.useCallback((text: string) => <SyntaxLine pieces={highlight(text, lang)[0] ?? []} />, [lang]);
  const [open, setOpen] = React.useState<Set<number>>(new Set());
  // Pairs a removal with the addition that replaced it, for the words that changed.
  const spans = new Map<number, [number, number]>();
  if (wordDiff) {
    for (let i = 0; i < lines.length; i++) {
      let d = i; while (lines[d]?.type === 'del') d++;
      let a = d; while (lines[a]?.type === 'add') a++;
      for (let k = 0; k < Math.min(d - i, a - d); k++) {
        const [x, y] = changedSpan(lines[i + k].text, lines[d + k].text);
        spans.set(i + k, x); spans.set(d + k, y);
      }
      if (a > i) i = a - 1;
    }
  }
  // A line's text: the changed words marked, or else coloured by its language.
  const body = (i: number, l: DiffLine) => {
    const span = spans.get(i);
    if (!span || span[0] >= span[1] || span[1] - span[0] === l.text.length) return colour(l.text);
    return <>{l.text.slice(0, span[0])}<mark className={cn('rounded-[2px] text-inherit', l.type === 'add' ? 'bg-ok-soft' : 'bg-bad-soft')}>{l.text.slice(span[0], span[1])}</mark>{l.text.slice(span[1])}</>;
  };
  // Runs of unchanged lines longer than twice the context, folded but for their ends.
  const hidden = new Map<number, { count: number; run: number }>();
  for (let i = 0; i < lines.length;) {
    if (lines[i].type !== 'ctx') { i++; continue; }
    let j = i; while (lines[j]?.type === 'ctx') j++;
    const startKeep = i === 0 || lines[i - 1].type === 'hunk' ? 0 : contextLines;
    const endKeep = j === lines.length || lines[j].type === 'hunk' ? 0 : contextLines;
    if (j - i > startKeep + endKeep + 1 && !open.has(i)) hidden.set(i + startKeep, { count: j - i - startKeep - endKeep, run: i });
    i = j;
  }
  const cols = 4;
  const num = 'w-10 px-2 text-right align-top text-muted-foreground tabular-nums select-none';
  // Wrapped: between words (a word longer than the line still breaks); else the line keeps its width and the table scrolls.
  const code = cn('px-2 align-top', wrap ? 'break-words whitespace-pre-wrap' : 'whitespace-pre');
  const rows: React.ReactNode[] = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const fold = hidden.get(i);
    if (fold) {
      rows.push(
        <tr key={`f${i}`}><td colSpan={cols} className="p-0">
          <button type="button" onClick={() => setOpen((s) => new Set(s).add(fold.run))} className="flex w-full items-center gap-2 bg-muted px-3 py-1 font-sans text-xs text-muted-foreground outline-none ui-focus-inset hover:text-foreground">
            <ChevronsUpDown aria-hidden className="size-3.5" />Show {fold.count} unchanged line{fold.count === 1 ? '' : 's'}
          </button>
        </td></tr>,
      );
      i += fold.count - 1;
      continue;
    }
    if (l.type === 'hunk') { rows.push(<tr key={`h${i}`}><td colSpan={cols} className="bg-info-soft px-3 py-0.5 text-info">{l.text || '⋯'}</td></tr>); continue; }
    if (layout === 'unified') {
      rows.push(
        <tr key={i} data-type={l.type} className={ROW[l.type]}>
          <td className={num}>{l.old ?? ''}</td>
          <td className={num}>{l.new ?? ''}</td>
          <td aria-hidden data-slot="diff-sign" className={cn('w-4 ps-1 align-top select-none', l.type === 'add' && 'text-ok', l.type === 'del' && 'text-bad')}>{SIGN[l.type]}</td>
          <td className={cn(code, 'ps-1')}>
            {l.type !== 'ctx' && <span className="sr-only">{l.type === 'add' ? 'Added: ' : 'Removed: '}</span>}
            {body(i, l)}
          </td>
        </tr>,
      );
      continue;
    }
    // Split: an unchanged line on both sides; a run of removals beside the additions that replaced them.
    if (l.type === 'ctx') {
      rows.push(<tr key={i} data-type="ctx"><td className={num}>{l.old}</td><td className={cn(code, 'w-1/2')}>{colour(l.text)}</td><td className={cn(num, 'border-l')}>{l.new}</td><td className={cn(code, 'w-1/2')}>{colour(l.text)}</td></tr>);
      continue;
    }
    let d = i; while (lines[d]?.type === 'del') d++;
    let a = d; while (lines[a]?.type === 'add') a++;
    for (let k = 0; k < Math.max(d - i, a - d); k++) {
      const left = k < d - i ? (lines[i + k] as DiffLine) : undefined;
      const right = k < a - d ? (lines[d + k] as DiffLine) : undefined;
      rows.push(
        <tr key={`${i}-${k}`}>
          <td className={cn(num, left && ROW.del)}>{left?.old ?? ''}</td>
          <td className={cn(code, 'w-1/2', left && 'bg-bad-soft')}>{left && <><span className="sr-only">Removed: </span>{body(i + k, left)}</>}</td>
          <td className={cn(num, 'border-l', right && ROW.add)}>{right?.new ?? ''}</td>
          <td className={cn(code, 'w-1/2', right && 'bg-ok-soft')}>{right && <><span className="sr-only">Added: </span>{body(d + k, right)}</>}</td>
        </tr>,
      );
    }
    i = a - 1;
  }
  const table = (
    <div className="overflow-x-auto">
      {lines.length === 0
        ? <p className="px-3 py-2 text-xs text-muted-foreground">No changes.</p>
        : <table className={cn('border-collapse font-mono text-[12px] leading-5', wrap ? 'w-full' : 'w-max min-w-full')}><tbody>{rows}</tbody></table>}
    </div>
  );
  // The new text, for Copy: what the lines read now.
  const now = lines.filter((l): l is DiffLine => l.type === 'ctx' || l.type === 'add').map((l) => l.text).join('\n');
  return (
    <div data-slot="diff" data-layout={layout} data-wrap={wrap || undefined} className={cn('min-w-0', title !== undefined && 'overflow-hidden rounded-lg border bg-card', className)} {...props}>
      {title !== undefined && (
        <div data-slot="diff-header" className="flex h-9 min-w-0 items-center gap-2 border-b bg-muted ps-3 pe-1.5 text-xs">
          {typeof title === 'string' && <FileGlyph name={title} />}
          <span className="min-w-0 flex-1 truncate font-mono font-medium">{title}</span>
          {actions}
          <WrapToggle wrap={wrap} onWrapChange={setWrap} />
          <CopyCodeButton text={now} label="Copy the new text" />
        </div>
      )}
      {table}
    </div>
  );
}

export { Diff };
