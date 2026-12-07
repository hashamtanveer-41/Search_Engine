// FileView: a text file drawn the way it reads, for the Lightbox: Markdown formatted (its pictures found next to
// it), a CSV or TSV as a table, JSON laid out, and code or plain text with line numbers, coloured by the language its
// name says (syntax.ts: the text is only read, never run). The file is read when it is
// shown; one too big to draw says so and leaves the Download to the header.
//
//   <FileView url={item.url} name="notes.md" kind="markdown" view="formatted" />
import * as React from 'react';
import { cn } from '../lib/utils';
import { Markdown } from './markdown';
import { Spinner } from './spinner';
import { highlight, languageOf, SYNTAX_CLASS, type Language } from '../base/syntax';

export type TextKind = 'markdown' | 'csv' | 'json' | 'code' | 'text';

/** The text kinds a name says, by its extension; null for anything else. */
export function textKindOf(name: string): TextKind | null {
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? '';
  if (['md', 'markdown', 'mdx'].includes(ext)) return 'markdown';
  if (['csv', 'tsv'].includes(ext)) return 'csv';
  if (['json', 'jsonl', 'geojson'].includes(ext)) return 'json';
  if (['ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'py', 'rs', 'go', 'rb', 'java', 'kt', 'swift', 'c', 'h', 'cpp', 'hpp', 'cs', 'php', 'sh', 'bash', 'zsh',
    'sql', 'css', 'scss', 'html', 'xml', 'yaml', 'yml', 'toml', 'ini', 'env', 'dockerfile', 'graphql', 'proto', 'lua', 'r', 'dart', 'vue', 'svelte'].includes(ext)) return 'code';
  if (['txt', 'log', 'text', 'diff', 'patch'].includes(ext) || /^(readme|license|changelog|makefile|dockerfile)$/i.test(name)) return 'text';
  return null;
}

/** The kinds with a formatted view and a source view. */
export const hasSourceView = (kind: TextKind) => kind === 'markdown' || kind === 'csv';

/** Rows of a CSV (or a TSV: the separator is the one its first line has more of). Quoted fields keep their commas,
 *  line breaks and doubled quotes. */
export function parseDelimited(text: string, separator?: string): string[][] {
  const sep = separator ?? ((text.split('\n')[0].match(/\t/g)?.length ?? 0) > (text.split('\n')[0].match(/,/g)?.length ?? 0) ? '\t' : ',');
  const rows: string[][] = [];
  let row: string[] = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field === '') quoted = true;
    else if (c === sep) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field !== '' || row.length > 0) { row.push(field); rows.push(row); }
  return rows;
}

/** JSON laid out with two-space indents; JSON Lines one value per block; null when it does not read as JSON. */
export function prettyJson(text: string): string | null {
  try { return JSON.stringify(JSON.parse(text), null, 2); } catch { /* maybe JSON Lines */ }
  const lines = text.split('\n').filter((l) => l.trim());
  try { return lines.map((l) => JSON.stringify(JSON.parse(l), null, 2)).join('\n\n'); } catch { return null; }
}

/** The most that is read and drawn. */
export const FILE_VIEW_MAX = 2_000_000;
/** The most rows a table draws; the rest are counted. */
export const TABLE_MAX_ROWS = 1000;

/** A Blob's text, by FileReader (Blob.text() is missing from older browsers). */
const readBlob = (file: Blob) => new Promise<string>((done, fail) => {
  const r = new FileReader();
  r.onload = () => done(String(r.result ?? ''));
  r.onerror = () => fail(r.error);
  r.readAsText(file);
});

/** Reads a text file when it is shown: from the file itself when it is here (no fetch, so no page policy stands in
 *  the way), otherwise from its address. Its text, or why it could not be read. */
export function useFileText(url: string | undefined, size?: number, file?: Blob) {
  const [state, setState] = React.useState<{ text?: string; error?: string }>({});
  React.useEffect(() => {
    if (!url && !file) return;
    if ((file?.size ?? size ?? 0) > FILE_VIEW_MAX) { setState({ error: 'too-big' }); return; }
    let live = true;
    setState({});
    (file ? readBlob(file) : fetch(url!).then((r) => (r.ok ? r.text() : Promise.reject(new Error(`${r.status}`)))))
      .then((t) => { if (live) setState(t.length > FILE_VIEW_MAX ? { error: 'too-big' } : { text: t }); })
      .catch(() => { if (live) setState({ error: 'unread' }); });
    return () => { live = false; };
  }, [url, size, file]);
  return state;
}

/** Code or text with line numbers, coloured by its language (see syntax.ts: pieces of text, never HTML). */
function Lines({ text, lang = 'plain', className }: { text: string; lang?: Language; className?: string }) {
  const lines = React.useMemo(() => highlight(text.replace(/\n$/, ''), lang), [text, lang]);
  return (
    <pre data-slot="file-lines" data-lang={lang} className={cn('grid min-w-fit grid-cols-[auto_1fr] font-mono text-[12.5px] leading-5', className)}>
      {lines.map((pieces, i) => (
        <React.Fragment key={i}>
          <span aria-hidden className="sticky left-0 bg-card pe-4 ps-3 text-end text-muted-foreground select-none tabular-nums">{i + 1}</span>
          <code className="pe-4 whitespace-pre">
            {pieces.length === 0 ? ' ' : pieces.map((p, j) => (p.kind ? <span key={j} data-syntax={p.kind} className={SYNTAX_CLASS[p.kind]}>{p.text}</span> : p.text))}
          </code>
        </React.Fragment>
      ))}
    </pre>
  );
}

function Table({ rows, max = TABLE_MAX_ROWS }: { rows: string[][]; max?: number }) {
  const [head, ...body] = rows;
  const shown = body.slice(0, max);
  const width = Math.max(...rows.slice(0, max + 1).map((r) => r.length));
  const cols = Array.from({ length: width }, (_, i) => i);
  // A column of numbers (most of its filled cells) is aligned right, its header too.
  const num = (v: string | undefined) => /^-?[\d.,]+%?$/.test(v ?? '');
  const numeric = cols.map((c) => { const filled = shown.filter((r) => (r[c] ?? '') !== ''); return filled.length > 0 && filled.filter((r) => num(r[c])).length / filled.length >= 0.8; });
  return (
    <div className="grid">
      <table data-slot="file-table" className="w-max min-w-full border-separate border-spacing-0 text-[13px]">
        <thead>
          <tr>
            <th aria-label="Row" className="sticky top-0 left-0 z-20 border-b bg-muted px-2 py-1.5" />
            {cols.map((c) => <th key={c} scope="col" className={cn('sticky top-0 z-10 border-b border-s bg-muted px-3 py-1.5 font-semibold whitespace-nowrap', numeric[c] ? 'text-end' : 'text-start')}>{head?.[c] ?? ''}</th>)}
          </tr>
        </thead>
        <tbody>
          {shown.map((r, i) => (
            <tr key={i} className="even:bg-muted hover:bg-accent">
              <th scope="row" className="sticky left-0 border-b bg-card px-2 py-1 text-end font-normal text-muted-foreground tabular-nums">{i + 1}</th>
              {cols.map((c) => <td key={c} className={cn('max-w-80 truncate border-b border-s px-3 py-1', numeric[c] && 'text-end tabular-nums')} title={r[c]}>{r[c] ?? ''}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {body.length > max && max === TABLE_MAX_ROWS && <p className="px-3 py-2 text-xs text-muted-foreground">The first {TABLE_MAX_ROWS.toLocaleString()} of {body.length.toLocaleString()} rows: Download has them all.</p>}
    </div>
  );
}

/** Where a Markdown file's pictures are: a relative address next to the file, as it is where the file came from. A
 *  picture written into the file itself (data:image/…) is drawn too; no other data: or script address is. */
const picturesNextTo = (url: string | undefined) => (src: string) => {
  if (/^data:image\/(png|jpe?g|gif|webp|svg\+xml)[;,]/i.test(src)) return src;
  try { const u = new URL(src, new URL(url ?? '', location.href)); return /^https?:$|^blob:$/.test(u.protocol) ? u.href : null; } catch { return null; }
};

export interface FileViewProps {
  url: string;
  /** The file itself, when it is in the page: read from it, not fetched. */
  file?: Blob;
  name: string;
  kind: TextKind;
  size?: number;
  /** Formatted (Markdown drawn, CSV as a table) or the source as written. */
  view?: 'formatted' | 'source';
  /** The text, once read (for Copy). */
  onText?(text: string): void;
}

function FileView({ url, file, name, kind, size, view = 'formatted', onText }: FileViewProps) {
  const { text, error } = useFileText(url, size, file);
  React.useEffect(() => { if (text !== undefined) onText?.(text); }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  const box = 'size-full overflow-auto rounded-md border bg-card';
  if (error) {
    return <p role="status" className="text-sm text-muted-foreground">{error === 'too-big' ? `${name} is too big to show here: Download it to read it.` : `${name} could not be read: Download it to open it.`}</p>;
  }
  if (text === undefined) return <div role="status" aria-label={`Reading ${name}`} className="grid place-items-center"><Spinner size={20} /></div>;
  if (view === 'source' || kind === 'code' || kind === 'text') {
    return <div className={box} data-file-kind={kind}><Lines text={text} lang={view === 'source' ? 'plain' : languageOf(name)} className="py-3" /></div>;
  }
  if (kind === 'markdown') {
    return <div className={box} data-file-kind={kind}><Markdown source={text} variant="doc" resolveImage={picturesNextTo(url)} className="mx-auto max-w-3xl px-6 py-5" /></div>;
  }
  if (kind === 'csv') return <div className={box} data-file-kind={kind}><Table rows={parseDelimited(text.replace(/\n+$/, ''), /\.tsv$/i.test(name) ? '\t' : undefined)} /></div>;
  const pretty = prettyJson(text);
  return (
    <div className={cn(box, 'grid content-start')} data-file-kind={kind}>
      {pretty === null && <p className="border-b px-3 py-1.5 text-xs text-warn">This does not read as JSON: shown as written.</p>}
      <Lines text={pretty ?? text} lang="json" className="py-3" />
    </div>
  );
}

/** The most a tile reads for its preview, and the largest file it fetches for one (a bigger one keeps its icon). */
export const PEEK_BYTES = 8192;
export const PEEK_FETCH_MAX = 512_000;

/** The start of a file, for a tile: the first bytes of a file in the page, or of a small one fetched. */
function usePeekText(url: string | undefined, file: Blob | undefined, size: number | undefined) {
  const [text, setText] = React.useState<string | null>(null);
  React.useEffect(() => {
    setText(null);
    const big = (file?.size ?? size ?? 0) > PEEK_FETCH_MAX;
    if (!file && (!url || big)) return;
    let live = true;
    (file ? readBlob(file.slice(0, PEEK_BYTES)) : fetch(url!).then((r) => (r.ok ? r.text() : Promise.reject(new Error(`${r.status}`)))))
      .then((t) => { if (live) setText(t.slice(0, PEEK_BYTES)); })
      .catch(() => undefined);
    return () => { live = false; };
  }, [url, file, size]);
  return text;
}

export interface FilePeekProps {
  url?: string;
  file?: Blob;
  name: string;
  kind: TextKind;
  size?: number;
  /** Shown until the text is read, and for a file too big to peek at (its kind's icon). */
  fallback: React.ReactNode;
  className?: string;
}

/** A small, still preview of a text file for a tile, as a picture's tile shows the picture: Markdown formatted, the
 *  first rows of a table, the first lines of JSON, code or a log, coloured. Drawn at full size and scaled down, so it
 *  looks like the viewer in miniature. Not read by screen readers, and nothing in it can be pressed. */
function FilePeek({ url, file, name, kind, size, fallback, className }: FilePeekProps) {
  const text = usePeekText(url, file, size);
  if (text === null) return <>{fallback}</>;
  const cut = (t: string, n: number) => t.split('\n').slice(0, n).join('\n');
  const body = kind === 'markdown'
    ? <Markdown source={cut(text, 40)} variant="chat" resolveImage={picturesNextTo(url)} className="px-5 py-4" />
    : kind === 'csv'
      ? <Table rows={parseDelimited(cut(text, 12).replace(/\n+$/, ''), /\.tsv$/i.test(name) ? '\t' : undefined)} max={10} />
      : <Lines text={cut(kind === 'json' ? (prettyJson(text) ?? text) : text, 24)} lang={kind === 'json' ? 'json' : languageOf(name)} className="py-2" />;
  return (
    <span aria-hidden inert data-slot="file-peek" data-file-kind={kind} className={cn('relative block overflow-hidden bg-card text-foreground', className)}>
      <span className="pointer-events-none absolute top-0 left-0 block w-[250%] origin-top-left scale-[0.4] select-none">{body}</span>
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-b from-transparent to-card" />
    </span>
  );
}

export { FileView, FilePeek };
