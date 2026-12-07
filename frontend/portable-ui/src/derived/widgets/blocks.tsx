// The pieces that render lesson content (the lesson IR's block types), restyled: math cards,
// display math, the solution spoiler, key points, code, figures and tables.
import * as React from 'react';
import { BookMarked, ListChecks, Sigma, type LucideIcon } from 'lucide-react';
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '../../base/table';
import { Reveal } from '../reveal';
import { cn } from '../../lib/utils';

// KaTeX (475 KB with its fonts' styles) is fetched the first time a formula is drawn, not with every page
// that could hold one; until it arrives the formula shows as its source.
type Katex = typeof import('katex')['default'];
let katexLoaded: Katex | null = null;
let katexLoading: Promise<Katex> | null = null;
const loadKatex = () => (katexLoading ??= Promise.all([import('katex'), import('katex/dist/katex.min.css')]).then(([m]) => (katexLoaded = m.default)));

function useTypeset(latex: string, displayMode: boolean): string | null {
  const [katex, setKatex] = React.useState<Katex | null>(katexLoaded);
  React.useEffect(() => {
    if (katex) return;
    let live = true;
    loadKatex().then((k) => { if (live) setKatex(() => k); }, (e) => console.warn('[math] KaTeX did not load; formulas stay as their source', e));
    return () => { live = false; };
  }, [katex]);
  return React.useMemo(() => (katex ? katex.renderToString(latex, { displayMode, throwOnError: false }) : null), [katex, latex, displayMode]);
}

/** Display math, typeset by KaTeX. A formula KaTeX cannot read shows as its source, not an error. */
function MathBlock({ latex, className }: { latex: string; className?: string }) {
  const html = useTypeset(latex, true);
  // The same room before and after KaTeX arrives (it is fetched on first use): the formula fades in where its source sat, nothing below moves.
  return html === null
    ? <div data-slot="math" data-pending="" className={cn('grid min-h-14 place-items-center overflow-x-auto py-1 font-mono text-sm text-muted-foreground', className)}>{latex}</div>
    : <div data-slot="math" className={cn('grid min-h-14 place-items-center overflow-x-auto py-1 animate-in fade-in-0 duration-150', className)} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Inline math inside prose. */
function InlineMath({ latex }: { latex: string }) {
  const html = useTypeset(latex, false);
  return html === null
    ? <span data-slot="inline-math" data-pending="" className="font-mono text-[0.9em] text-muted-foreground">{latex}</span>
    : <span data-slot="inline-math" dangerouslySetInnerHTML={{ __html: html }} />;
}

export type MathCardKind = 'definition' | 'theorem' | 'lemma' | 'formula';

const MATH_KINDS: Record<MathCardKind, { label: string; icon: LucideIcon; className: string }> = {
  definition: { label: 'Definition', icon: BookMarked, className: 'border-def-line bg-def-soft [&_[data-slot=math-card-label]]:text-def' },
  theorem: { label: 'Theorem', icon: Sigma, className: 'border-thm-line bg-thm-soft [&_[data-slot=math-card-label]]:text-thm' },
  lemma: { label: 'Lemma', icon: Sigma, className: 'border-thm-line bg-thm-soft [&_[data-slot=math-card-label]]:text-thm' },
  formula: { label: 'Formula', icon: Sigma, className: 'border-border bg-muted [&_[data-slot=math-card-label]]:text-foreground' },
};

/** A definition, theorem, lemma or key formula: a name, its statement and the formula itself. */
function MathCard({ kind, name, latex, children, className }: { kind: MathCardKind; name?: string; latex?: string; children?: React.ReactNode; className?: string }) {
  const k = MATH_KINDS[kind];
  const Icon = k.icon;
  return (
    <section data-slot="math-card" data-kind={kind} aria-label={name ? `${k.label}: ${name}` : k.label} className={cn('rounded-xl border px-4 py-3.5', k.className, className)}>
      <div data-slot="math-card-label" className="ui-caption mb-1 flex items-center gap-1.5 font-semibold">
        <Icon aria-hidden className="size-3.5" />{k.label}{name ? ` · ${name}` : ''}
      </div>
      {children && <div className="text-[14.5px] leading-relaxed">{children}</div>}
      {latex && <MathBlock latex={latex} />}
    </section>
  );
}

/** A worked solution: laid out from the start, blurred under "Try it first" until the reader asks (a Reveal, so nothing moves when it
 *  opens); in print it is always shown. Revamped (30 Nov 2026): a card with its label, not a dashed spoiler line. */
function Solution({ title = 'Solution', children, className }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section data-slot="solution" aria-label={title} className={cn('overflow-hidden rounded-xl border bg-card', className)}>
      <div className="flex items-center gap-2 border-b bg-muted px-4 py-2 ui-caption font-semibold text-ok">
        <ListChecks aria-hidden className="size-3.5" />{title}
      </div>
      <Reveal className="px-4 py-3 text-[14.5px] leading-relaxed" prompt="Try it first, then look." action="Show the solution">{children}</Reveal>
    </section>
  );
}

/** Key points: the few things to keep, numbered. */
function KeyPoints({ title = 'Key points', items, className }: { title?: string; items: React.ReactNode[]; className?: string }) {
  return (
    <section data-slot="key-points" aria-label={title} className={cn('rounded-xl border bg-card px-4 py-3.5', className)}>
      <div className="ui-caption mb-2">{title}</div>
      <ol className="grid gap-2">
        {items.map((item, i) => (
          <li key={i} className="grid grid-cols-[22px_1fr] gap-2 text-[14.5px] leading-relaxed">
            <span className="mt-0.5 grid size-5 place-items-center rounded-md bg-primary font-mono text-[11px] font-semibold text-primary-foreground">{i + 1}</span>
            <span>{item}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}


/** A figure: the picture (or any drawing) on a quiet ground, and its caption. */
function Figure({ caption, children, className }: { caption?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <figure data-slot="figure" className={cn('grid gap-2', className)}>
      <div className="grid place-items-center overflow-hidden rounded-xl bg-muted p-4">{children}</div>
      {caption && <figcaption className="text-[13px] text-muted-foreground">{caption}</figcaption>}
    </figure>
  );
}

/** A table: the kit's Table (a header row, hairlines between rows), numbers in tabular figures. */
function DataTable({ columns, rows, caption, className }: { columns: string[]; rows: React.ReactNode[][]; caption?: string; className?: string }) {
  return (
    <Table stack={false} containerClassName={className} data-slot="data-table">
      {caption && <TableCaption>{caption}</TableCaption>}
      <TableHeader><TableRow>{columns.map((c) => <TableHead key={c}>{c}</TableHead>)}</TableRow></TableHeader>
      <TableBody>
        {rows.map((row, i) => <TableRow key={i}>{row.map((cell, j) => <TableCell key={j} className="tabular-nums">{cell}</TableCell>)}</TableRow>)}
      </TableBody>
    </Table>
  );
}

export { MathBlock, InlineMath, MathCard, Solution, KeyPoints, Figure, DataTable };
