// MarkdownComposer: the chat's composer, where Markdown is drawn as it is written rather than written with buttons (// 30 Nov 2026: "no one is writing markdown just to send it to agent… it only exists to render pasted in markdown"). There is no
// format bar: the field is the Composer's own plain field, so typing, undo, @ and / suggestions and pasted files all work as
// they do anywhere, and under it a copy of the same text is drawn letter for letter (markdownRuns), with nothing hidden: `**abc**`
// stays `**abc**`, abc bold and the asterisks faint. The field's own letters are clear, so what is seen is the drawing, with the
// field's caret and selection over it.
//
// The drawing keeps every letter's width, so the caret stays on its letter: bold is a stroke round the letters, not a heavier
// weight; italic is the face slanted; code is a tint behind, not another font; a heading is bold, not bigger.
//
// A table is drawn as what it is ("tables should show like tables, but clicking a button should revert them"): a real table over
// the lines it takes, its columns lined up. A cell is written in where it is ("in this view can edit table directly"): pressed, it
// shows its Markdown in a field of its own, and what is typed goes into that cell's place in the text, nothing else touched; Tab
// goes on to the next cell. Each header has an arrow for its column's alignment (left, centre, right), written into the separator
// as Markdown has it. The button at the table's corner shows the table's Markdown instead, and back; the caret inside it in the
// field does too. A divider (`---`) is drawn as a line unless the caret is on it. The button on the send row turns all drawing off
// (and on again): the text is then plain.
//
//   <MarkdownComposer value={draft} onValueChange={setDraft} onSend={send} placeholder="Message the agent" />
import * as React from 'react';
import { AlignCenter, AlignLeft, AlignRight, Bold, ChevronDown, CodeXml, Table2, Type } from 'lucide-react';
import { cn } from '../lib/utils';
import { Composer, ComposerTool, ComposerToolGroup, type ComposerProps } from './composer';
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '../base/dropdown-menu';
import { markdownRuns, markdownRules, markdownTables, withTableAlign, withTableCell, type CellAlign, type MarkKind, type MarkRule, type MarkTable } from './markdown-marks';

const LOOK: Record<MarkKind, string> = {
  mark: 'opacity-40',
  strong: '[-webkit-text-stroke:0.035em_currentColor]',
  em: 'italic',
  strike: 'line-through',
  underline: 'underline underline-offset-2',
  code: 'rounded-[3px] bg-muted text-foreground shadow-[0_0_0_1px_var(--border)]',
  link: 'text-info underline decoration-info-line underline-offset-2',
  url: 'text-info',
  heading: 'text-foreground [-webkit-text-stroke:0.035em_currentColor]',
  quote: 'text-muted-foreground',
  table: '',
  'block-code': 'bg-muted',
};

function Runs({ source, marks = true }: { source: string; marks?: boolean }) {
  const runs = React.useMemo(() => markdownRuns(source), [source]);
  return (
    <>
      {runs.map((r, i) => {
        if (!marks && r.kinds.includes('mark')) return null;
        return r.kinds.length ? <span key={i} data-md={r.kinds.join(' ')} className={cn(r.kinds.map((k) => LOOK[k]))}>{r.text}</span> : r.text;
      })}
    </>
  );
}

const ALIGNS = [['left', 'Left', AlignLeft], ['center', 'Centre', AlignCenter], ['right', 'Right', AlignRight]] as const;
const JUSTIFY = { left: 'justify-start text-start', center: 'justify-center text-center', right: 'justify-end text-end' } as const;

/** What a drawn table may change in the text, when it is the one over the field. */
interface TableEdit {
  onCell(row: number, col: number, text: string): void;
  onAlign(col: number, align: CellAlign): void;
  /** Back to the field, after the table. */
  onLeave(): void;
}

/** A table drawn as a table, over the lines it takes: the header as tall as its row and the separator, a line per row after. */
function DrawnTable({ table, edit, className, children }: { table: MarkTable; edit?: TableEdit; className?: string; children?: React.ReactNode }) {
  const [head, ...body] = table.rows;
  const cols = Math.max(...table.rows.map((r) => r.length));
  const [editing, setEditing] = React.useState<[number, number] | null>(null);
  const move = (r: number, c: number, by: number) => {
    const at = r * cols + c + by;
    if (at < 0 || at >= table.rows.length * cols) { setEditing(null); edit?.onLeave(); return; }
    setEditing([Math.floor(at / cols), at % cols]);
  };
  const cell = (cells: string[], r: number, c: number) => {
    const header = r === 0;
    const align = table.align[c] ?? null;
    const text = cells[c] ?? '';
    const open = edit && editing?.[0] === r && editing[1] === c;
    return (
      <span key={c} role={header ? 'columnheader' : 'cell'} data-align={align ?? undefined}
        className={cn('relative flex min-w-0 items-center gap-1 truncate border-e px-2 last:border-e-0', JUSTIFY[align ?? 'left'], edit && 'cursor-text has-[input:focus]:bg-info-soft')}
        onClick={edit && !open ? () => setEditing([r, c]) : undefined}>
        {open ? (
          <>
            {/* the field sits over its own text, so the column keeps the width it has */}
            <span className="invisible truncate pe-0.5">{text || ' '}</span>
            {/* focused without scrolling the layer it is in, which keeps to where the text is */}
            <input ref={(el) => { if (el && document.activeElement !== el) el.focus({ preventScroll: true }); }}
              data-slot="md-table-cell" aria-label={`${header ? 'Header' : `Row ${r}`}, column ${c + 1}`} defaultValue={text} spellCheck={false}
              className={cn('absolute inset-y-0 start-2 min-w-0 bg-transparent outline-none', header ? 'end-6' : 'end-2', JUSTIFY[align ?? 'left'])}
              onChange={(e) => edit.onCell(r, c, e.target.value)}
              onBlur={() => setEditing((at) => (at?.[0] === r && at[1] === c ? null : at))}
              onKeyDown={(e) => {
                if (e.key === 'Tab') { e.preventDefault(); move(r, c, e.shiftKey ? -1 : 1); }
                else if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); move(r, c, cols); }
                else if (e.key === 'Escape') { e.preventDefault(); setEditing(null); edit.onLeave(); }
              }} />
          </>
        ) : (
          // room at the end for an italic's last letter, which leans past its box
          <span className="truncate pe-0.5"><Runs source={text} marks={false} /></span>
        )}
        {header && edit && (
          <DropdownMenu>
            <DropdownMenuTrigger data-slot="md-table-align" aria-label={`Align column ${c + 1}`} title="Align the column" onClick={(e) => e.stopPropagation()}
              className="-me-1 grid size-4 shrink-0 place-items-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring [&_svg]:size-3">
              <ChevronDown aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="min-w-36">
              <DropdownMenuLabel>Align the column</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={align ?? 'left'} onValueChange={(v) => edit.onAlign(c, v as CellAlign)}>
                {ALIGNS.map(([value, label, Icon]) => <DropdownMenuRadioItem key={value} value={value}><Icon aria-hidden />{label}</DropdownMenuRadioItem>)}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </span>
    );
  };
  const row = (cells: string[], r: number) => (
    <div key={r} role="row" className={cn('grid min-h-0', r === 0 && 'bg-muted font-medium')} style={{ gridTemplateColumns: 'subgrid', gridColumn: `1 / span ${cols}` }}>
      {Array.from({ length: cols }, (_, c) => cell(cells, r, c))}
    </div>
  );
  return (
    <div role="table" data-slot="md-table" className={cn('absolute inset-y-0 start-0 grid max-w-full divide-y rounded-md border bg-card', className)}
      style={{ gridTemplateColumns: `repeat(${cols}, auto)`, gridTemplateRows: `2fr repeat(${body.length}, 1fr)` }}>
      {row(head, 0)}
      {body.map((r, i) => row(r, i + 1))}
      {children}
    </div>
  );
}

type Block = { kind: 'table'; at: MarkTable; index: number } | { kind: 'rule'; at: MarkRule };

/** The text cut at its blocks (tables and dividers): what lies between them, and each block. A block is a div, so the newline after it is its edge. */
function pieces(source: string, blocks: Block[]) {
  const out: ({ text: string } | (Block & { text: string }))[] = [];
  let at = 0;
  for (const b of blocks) {
    out.push({ text: source.slice(at, b.at.start) });
    out.push({ ...b, text: source.slice(b.at.start, b.at.end) });
    at = source[b.at.end] === '\n' ? b.at.end + 1 : b.at.end;
  }
  out.push({ text: source.slice(at) });
  return out;
}

const caretIn = (caret: readonly [number, number] | null | undefined, b: { start: number; end: number }) => !!caret && caret[1] >= b.start && caret[0] <= b.end;

export interface MarkdownDrawnProps {
  source: string;
  /** The tables (by their order) shown as their Markdown rather than as tables. */
  asMarkdown?: ReadonlySet<number>;
  /** Where the field's caret is, while it has the focus: a table or a divider it is in shows its Markdown, to be written in. */
  caret?: readonly [number, number] | null;
  /** Over the field: the tables are seen and written in there, with their buttons; the rest is there, unseen, to keep them in place. */
  layer?: 'under' | 'over';
  onTableToggle?(index: number): void;
  /** Writes a change made in a drawn table (a cell, an alignment) into the text. */
  onSourceChange?(source: string): void;
  /** Back to the field, out of this table. */
  onLeave?(table: MarkTable): void;
}

/** The message drawn as written: every letter kept, each run in its look, each table as a table and each divider as a line, unless shown as Markdown. */
export function MarkdownDrawn({ source, asMarkdown, caret, layer = 'under', onTableToggle, onSourceChange, onLeave }: MarkdownDrawnProps) {
  const blocks = React.useMemo<Block[]>(() => [
    ...markdownTables(source).map((at, index) => ({ kind: 'table' as const, at, index })),
    ...markdownRules(source).map((at) => ({ kind: 'rule' as const, at })),
  ].sort((a, b) => a.at.start - b.at.start), [source]);
  const over = layer === 'over';
  return (
    <>
      {pieces(source, blocks).map((p, i) => {
        if (!('kind' in p)) return over ? <span key={i} className="invisible">{p.text}</span> : <Runs key={i} source={p.text} />;
        if (p.kind === 'rule') {
          if (over || caretIn(caret, p.at)) return <div key={i}>{over ? <span className="invisible">{p.text}</span> : <Runs source={p.text} />}</div>;
          return <div key={i} data-slot="md-rule" className="relative"><span className="invisible">{p.text}</span><span className="absolute inset-x-0 top-1/2 border-t border-border" /></div>;
        }
        const plain = (asMarkdown?.has(p.index) ?? false) || caretIn(caret, p.at);
        if (over) {
          const button = onTableToggle && (
                <button type="button" data-slot="md-table-toggle" aria-pressed={plain} aria-label={plain ? 'Show this table as a table' : 'Show this table’s Markdown'}
                  title={plain ? 'Show as a table' : 'Show the Markdown'} onMouseDown={(e) => e.preventDefault()} onClick={() => onTableToggle(p.index)}
                  className="pointer-events-auto visible absolute -end-6 top-0.5 grid size-4 place-items-center rounded-sm border bg-popover text-muted-foreground shadow-xs hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring [&_svg]:size-3">
                  {plain ? <Table2 aria-hidden /> : <CodeXml aria-hidden />}
                </button>
          );
          const nl = p.text.indexOf('\n');
          const t = p.at;
          const edit: TableEdit | undefined = onSourceChange && {
            onCell: (r, c, text) => onSourceChange(withTableCell(source, t, r, c, text)),
            onAlign: (c, align) => onSourceChange(withTableAlign(source, t, c, align)),
            onLeave: () => onLeave?.(t),
          };
          // Laid out as the drawing under it is, so the table and its button sit where it is drawn, or at its header line's end.
          return plain ? (
            <div key={i}><span className="invisible">{p.text.slice(0, nl)}</span><span className="relative inline-block w-6 align-top">{button}</span><span className="invisible">{p.text.slice(nl)}</span></div>
          ) : (
            <div key={i} className="relative"><span className="invisible">{p.text}</span><DrawnTable table={t} edit={edit} className="pointer-events-auto">{button}</DrawnTable></div>
          );
        }
        return plain
          ? <div key={i}><Runs source={p.text} /></div>
          : <div key={i} className="relative"><span className="invisible">{p.text}</span><DrawnTable table={p.at} /></div>;
      })}
      {/* a last empty line still takes its height, as it does in the field */}
      {!over && source.endsWith('\n') && ' '}
    </>
  );
}

export type MarkdownComposerProps = Omit<ComposerProps, 'toolbar' | 'instead' | 'backdrop' | 'overlay'>;

function MarkdownComposer({ value, onValueChange, toolGroups, disabledReason, fieldRef, placeholder = 'Write a message', ...props }: MarkdownComposerProps) {
  const [drawn, setDrawn] = React.useState(true);
  const [plain, setPlain] = React.useState<ReadonlySet<number>>(() => new Set());
  const field = React.useRef<HTMLTextAreaElement | null>(null);
  const setField = React.useCallback((el: HTMLTextAreaElement | null) => {
    field.current = el;
    if (typeof fieldRef === 'function') fieldRef(el);
    else if (fieldRef) (fieldRef as React.MutableRefObject<HTMLTextAreaElement | null>).current = el;
  }, [fieldRef]);
  // Where the caret is while the field has the focus: a table or a divider it is in shows its Markdown, to be written in.
  const [caret, setCaret] = React.useState<[number, number] | null>(null);
  React.useEffect(() => {
    const read = () => { const el = field.current; setCaret(el && document.activeElement === el ? [el.selectionStart, el.selectionEnd] : null); };
    document.addEventListener('selectionchange', read);
    document.addEventListener('focusin', read);
    document.addEventListener('focusout', read);
    return () => { document.removeEventListener('selectionchange', read); document.removeEventListener('focusin', read); document.removeEventListener('focusout', read); };
  }, []);
  const tables = React.useMemo(() => markdownTables(value), [value]);
  // Back to the field just outside a table (after it, or before it when it ends the text), so the table stays drawn.
  const leave = (t: MarkTable) => {
    const el = field.current;
    if (!el) return;
    const at = t.end < value.length ? t.end + 1 : t.start > 0 ? t.start - 1 : null;
    if (at === null) { el.blur(); return; }
    el.focus({ preventScroll: true });
    el.setSelectionRange(at, at);
    setCaret([at, at]);
  };
  // The corner button shows what it says: as a table it takes the caret out of the table too, which would otherwise keep its Markdown.
  const toggle = (i: number) => {
    const t = tables[i];
    const shownPlain = plain.has(i) || caretIn(caret, t);
    setPlain((p) => { const n = new Set(p); if (shownPlain) n.delete(i); else n.add(i); return n; });
    if (shownPlain && caretIn(caret, t)) leave(t);
  };
  return (
    <Composer {...props} placeholder={placeholder} value={value} onValueChange={onValueChange} disabledReason={disabledReason} fieldRef={setField}
      backdrop={drawn ? <MarkdownDrawn source={value} asMarkdown={plain} caret={caret} /> : undefined}
      overlay={drawn && tables.length ? (
        <MarkdownDrawn source={value} asMarkdown={plain} caret={caret} layer="over" onTableToggle={toggle}
          onSourceChange={disabledReason === undefined ? onValueChange : undefined} onLeave={leave} />
      ) : undefined}
      toolGroups={(insert) => (
        <>
          {toolGroups?.(insert)}
          <ComposerToolGroup label="Formatting">
            <ComposerTool label={drawn ? 'Markdown is drawn: show it plain' : 'Draw the Markdown'} aria-pressed={drawn} disabled={disabledReason !== undefined}
              className={cn(drawn && 'text-foreground')} onClick={() => setDrawn(!drawn)}>
              {/* what it is now (2 Dec 2026): formatted while drawn, plain text while shown plain */}
              {drawn ? <Bold data-slot="md-shown" data-shown="formatted" /> : <Type data-slot="md-shown" data-shown="plain" />}
            </ComposerTool>
          </ComposerToolGroup>
        </>
      )} />
  );
}

export { MarkdownComposer };
