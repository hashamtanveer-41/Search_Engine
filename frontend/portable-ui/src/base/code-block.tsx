// CodeBlock: a listing of code, coloured by its language (syntax.ts: the text is cut into pieces with
// regular expressions and drawn as text, never run or put in as HTML). A header names it (a file name, or
// the language) and copies it; line numbers down its side (from `startLine`), lines worth pointing at lit,
// long lines scrolled or wrapped, a tall listing capped with its own scroll. The language is a name
// ("ts", "python", "bash", "json") or a file's ("retention.ts"); one it does not know is plain text.
//
//   <CodeBlock code={src} language="ts" title="retention.ts" highlightLines={[4, 5]} />
import * as React from 'react';
import { Check, Copy, WrapText } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from './button';
import { highlight, languageOf, SYNTAX_CLASS, type Language, type SyntaxPiece } from './syntax';

const ALIAS: Record<string, Language> = {
  typescript: 'js', javascript: 'js', ts: 'js', tsx: 'js', js: 'js', jsx: 'js', node: 'js',
  python: 'python', py: 'python', ruby: 'ruby', rb: 'ruby', rust: 'rust', rs: 'rust', go: 'go', golang: 'go',
  bash: 'shell', sh: 'shell', shell: 'shell', zsh: 'shell', console: 'shell', dockerfile: 'shell',
  sql: 'sql', css: 'css', scss: 'css', html: 'markup', xml: 'markup', svg: 'markup', json: 'json', yaml: 'yaml', yml: 'yaml',
  toml: 'ini', ini: 'ini', lua: 'lua', diff: 'diff', patch: 'diff', log: 'log', text: 'plain', txt: 'plain', plain: 'plain',
  java: 'clike', kotlin: 'clike', swift: 'clike', c: 'clike', cpp: 'clike', csharp: 'clike', cs: 'clike', php: 'clike', dart: 'clike',
};

/** The language a fence's name ("ts", "python") or a file's name ("main.rs") says; plain when unknown. */
export function languageFor(name: string | undefined): Language {
  if (!name) return 'plain';
  const n = name.trim().toLowerCase();
  return ALIAS[n] ?? languageOf(n.includes('.') ? n : `x.${n}`);
}

/** One line's pieces, coloured. */
export function SyntaxLine({ pieces }: { pieces: readonly SyntaxPiece[] }) {
  return <>{pieces.length === 0 ? ' ' : pieces.map((p, j) => (p.kind ? <span key={j} data-syntax={p.kind} className={SYNTAX_CLASS[p.kind]}>{p.text}</span> : p.text))}</>;
}

export interface CodeBlockProps extends Omit<React.ComponentProps<'figure'>, 'title'> {
  code: string;
  /** A language's name or a file's; plain text when unknown. */
  language?: string;
  /** Over the code: a file name, a command's purpose. Without it the header names the language. */
  title?: React.ReactNode;
  /** Numbers down its side (on by default past one line). */
  lineNumbers?: boolean;
  startLine?: number;
  /** Lines lit, by their numbers. */
  highlightLines?: readonly number[];
  /** Long lines wrap instead of scrolling sideways, at first; the header's Wrap toggle changes it. */
  wrap?: boolean;
  onWrapChange?(wrap: boolean): void;
  /** The Wrap toggle beside Copy (on by default; never on a bare block). */
  wrappable?: boolean;
  /** No header: the copy button floats in the corner. */
  bare?: boolean;
  /** A cap on its height ("20rem"); past it the code scrolls. */
  maxHeight?: string;
  /** More buttons in the header, before Copy. */
  actions?: React.ReactNode;
  copyable?: boolean;
}

/** The file's extension as a small grey badge ("TS", "JSON"); a file with none shows a dot. No tint by family: coloured badges
 *  read as noise (30 Nov 2026). */
function FileGlyph({ name, className }: { name: string; className?: string }) {
  const dot = name.lastIndexOf('.');
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
  return (
    <span data-slot="file-glyph" data-ext={ext || undefined} aria-hidden
      className={cn('inline-grid h-4 min-w-4 shrink-0 place-items-center rounded-[4px] border px-1 font-mono text-[9px] leading-none font-semibold tracking-wide text-muted-foreground uppercase', className)}>
      {ext ? ext.slice(0, 4) : '·'}
    </span>
  );
}

/** A code header's Wrap: long lines wrap between words, or keep their width and scroll. Beside Copy in CodeBlock's and Diff's headers. */
function WrapToggle({ wrap, onWrapChange, className }: { wrap: boolean; onWrapChange(wrap: boolean): void; className?: string }) {
  return (
    <Button variant="ghost" size="icon-xs" data-wrap-toggle aria-label="Wrap long lines" aria-pressed={wrap} title={wrap ? 'Long lines wrap' : 'Long lines scroll'}
      onClick={() => onWrapChange(!wrap)} className={cn('text-muted-foreground', wrap && 'bg-accent text-foreground', className)}>
      <WrapText />
    </Button>
  );
}

/** A code header's Copy: copies `text`, and says so with a tick for a moment. */
function CopyCodeButton({ text, label = 'Copy the code', className }: { text: string; label?: string; className?: string }) {
  const [copied, setCopied] = React.useState(false);
  React.useEffect(() => { if (!copied) return; const t = setTimeout(() => setCopied(false), 1500); return () => clearTimeout(t); }, [copied]);
  return (
    <Button variant="ghost" size="icon-xs" aria-label={copied ? 'Copied' : label} data-copied={copied || undefined}
      onClick={() => void navigator.clipboard?.writeText(text).then(() => setCopied(true), () => undefined)} className={cn('text-muted-foreground', className)}>
      {copied ? <Check className="text-ok" /> : <Copy />}
    </Button>
  );
}

function CodeBlock({ code, language, title, lineNumbers, startLine = 1, highlightLines = [], wrap: wrapAtFirst = false, onWrapChange, wrappable = true, bare = false, maxHeight, actions, copyable = true, className, ...props }: CodeBlockProps) {
  const [wrap, setWrapState] = React.useState(wrapAtFirst);
  React.useEffect(() => setWrapState(wrapAtFirst), [wrapAtFirst]);
  const setWrap = (w: boolean) => { setWrapState(w); onWrapChange?.(w); };
  const lang = languageFor(language);
  const lines = React.useMemo(() => highlight(code.replace(/\n$/, ''), lang), [code, lang]);
  const numbered = lineNumbers ?? lines.length > 1;
  const lit = new Set(highlightLines);
  const copy = copyable && <CopyCodeButton text={code} className={cn(bare && 'absolute end-1.5 top-1.5 z-10 bg-card backdrop-blur')} />;
  return (
    <figure data-slot="code-block" data-lang={lang} className={cn('relative grid min-w-0 overflow-hidden rounded-lg border bg-card', className)} {...props}>
      {!bare && (
        <figcaption className="flex h-9 min-w-0 items-center gap-2 border-b bg-muted ps-3 pe-1.5 text-xs">
          {typeof title === 'string' && <FileGlyph name={title} />}
          <span className={cn('min-w-0 flex-1 truncate', title ? 'font-medium' : 'font-mono text-muted-foreground')}>{title ?? (language || 'text')}</span>
          {title && language && <span className="shrink-0 font-mono text-muted-foreground">{language}</span>}
          {actions}
          {wrappable && <WrapToggle wrap={wrap} onWrapChange={setWrap} />}
          {copy}
        </figcaption>
      )}
      {bare && copy}
      <div className="overflow-auto" style={maxHeight ? { maxHeight } : undefined}>
        <pre className={cn('grid py-2 font-mono text-[12.5px] leading-5', wrap ? 'min-w-0' : 'w-max min-w-full', numbered ? 'grid-cols-[auto_minmax(0,1fr)]' : 'grid-cols-[minmax(0,1fr)]')}>
          {lines.map((pieces, i) => {
            const n = startLine + i;
            const on = lit.has(n);
            return (
              <React.Fragment key={i}>
                {numbered && <span aria-hidden data-lit={on || undefined} className={cn('sticky start-0 bg-card ps-3 pe-3 text-end text-muted-foreground tabular-nums select-none', on && 'bg-info-soft text-info')}>{n}</span>}
                <code data-lit={on || undefined} className={cn('pe-4', !numbered && 'ps-3', wrap ? 'break-words whitespace-pre-wrap' : 'whitespace-pre', on && 'bg-info-soft shadow-[inset_2px_0_0_var(--info)]')}>
                  <SyntaxLine pieces={pieces} />
                </code>
              </React.Fragment>
            );
          })}
        </pre>
      </div>
    </figure>
  );
}

export { CodeBlock, WrapToggle, CopyCodeButton, FileGlyph };
