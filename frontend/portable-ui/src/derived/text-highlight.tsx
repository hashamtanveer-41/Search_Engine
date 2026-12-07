// TextHighlight: text with the parts a search matched marked (a launcher's results, a filtered
// list), found case aside, or from ranges already worked out. A screen reader reads it as plain text.
//
//   <TextHighlight text={task.title} query={q} />
import * as React from 'react';
import { cn } from '../lib/utils';

export interface TextHighlightProps extends Omit<React.ComponentProps<'span'>, 'children'> {
  text: string;
  query?: string | readonly string[];
  /** [start, end) offsets: they win over `query`. */
  ranges?: readonly (readonly [number, number])[];
  /** On one line that may not fit: the text around the matches is cut (…), the matches never (30 Nov 2026: "the matched
   *  text in the title should be expanded"). */
  fit?: boolean;
}

/** Where the terms are in `text`, merged where they touch. */
export function matchRanges(text: string, query: string | readonly string[]): [number, number][] {
  const terms = (typeof query === 'string' ? query.split(/\s+/) : [...query]).map((t) => t.trim().toLowerCase()).filter(Boolean);
  const lower = text.toLowerCase();
  const found: [number, number][] = [];
  for (const t of terms) for (let i = lower.indexOf(t); i >= 0; i = lower.indexOf(t, i + t.length)) found.push([i, i + t.length]);
  found.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const r of found) {
    const last = merged.at(-1);
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]); else merged.push([...r]);
  }
  return merged;
}

// Fitted, the plain parts shrink and cut with …; the marks keep their width.
const plain = 'min-w-0 truncate whitespace-pre';

function TextHighlight({ text, query, ranges, fit = false, className, ...props }: TextHighlightProps) {
  const marks = ranges ? [...ranges].sort((a, b) => a[0] - b[0]) : query ? matchRanges(text, query) : [];
  const parts: React.ReactNode[] = [];
  let at = 0;
  marks.forEach(([s, e], i) => {
    if (s > at) parts.push(fit ? <span key={`t${i}`} className={plain}>{text.slice(at, s)}</span> : text.slice(at, s));
    parts.push(<mark key={i} className={cn('rounded-[2px] bg-warn-soft text-foreground ring-1 ring-warn-line ring-inset', fit && 'shrink-0 whitespace-pre')}>{text.slice(s, e)}</mark>);
    at = Math.max(at, e);
  });
  if (at < text.length) parts.push(fit ? <span key="end" className={plain}>{text.slice(at)}</span> : text.slice(at));
  return <span data-slot="text-highlight" data-fit={fit || undefined} title={fit ? text : undefined} className={cn(fit && 'flex min-w-0', className)} {...props}>{parts}</span>;
}

export { TextHighlight };
