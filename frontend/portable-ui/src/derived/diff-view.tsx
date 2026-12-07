// DiffView: what a change did to its files, from `git diff` output: a card per file with its path and
// +added −removed, then the base Diff of its lines (coloured by the file's language) with their numbers on each side, additions in the ok tone and
// removals in bad, the words that changed inside a changed line marked more strongly. Long runs of
// unchanged lines fold behind "Show N unchanged lines". `split` puts the old and new side by side.
//
//   <DiffView diff={patch} />
import * as React from 'react';
import { cn } from '../lib/utils';
import { changedSpan, Diff, type DiffLine, type DiffRow } from '../base/diff';
import { FileGlyph } from '../base/code-block';

export type { DiffLine };
export interface DiffFile { path: string; from?: string; added: number; removed: number; binary: boolean; lines: DiffRow[] }

/** `git diff` output as files of lines, each line with its numbers on the old and the new side. */
export function parseDiff(diff: string): DiffFile[] {
  const files: DiffFile[] = [];
  let f: DiffFile | undefined, o = 0, n = 0;
  for (const raw of diff.split('\n')) {
    const head = /^diff --git a\/(.+?) b\/(.+)$/.exec(raw);
    if (head) { f = { path: head[2], from: head[1] !== head[2] ? head[1] : undefined, added: 0, removed: 0, binary: false, lines: [] }; files.push(f); continue; }
    if (!f) continue;
    const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@(.*)$/.exec(raw);
    if (hunk) { o = +hunk[1]; n = +hunk[2]; f.lines.push({ type: 'hunk', text: hunk[3].trim() }); continue; }
    if (/^Binary files/.test(raw)) { f.binary = true; continue; }
    if (/^(index |--- |\+\+\+ |new file|deleted file|similarity|rename |old mode|new mode)/.test(raw) || raw.startsWith('\\')) continue;
    if (raw.startsWith('+')) { f.lines.push({ type: 'add', old: null, new: n++, text: raw.slice(1) }); f.added++; }
    else if (raw.startsWith('-')) { f.lines.push({ type: 'del', old: o++, new: null, text: raw.slice(1) }); f.removed++; }
    else if (raw.startsWith(' ') || (raw === '' && f.lines.length)) f.lines.push({ type: 'ctx', old: o++, new: n++, text: raw.slice(1) });
  }
  return files;
}

export { changedSpan };

export interface DiffViewProps extends React.ComponentProps<'div'> {
  diff: string;
  truncated?: boolean;
  layout?: 'unified' | 'split';
  wordDiff?: boolean;
  /** Unchanged lines kept round each change; longer runs fold. */
  contextLines?: number;
  /** Long lines wrap between words instead of scrolling sideways. */
  wrap?: boolean;
}

// A file's change: the base Diff with its header — the file's mark and path (from → to when moved), +added −removed, then Wrap and Copy.
function FileCard({ file, layout, wordDiff, contextLines, wrap }: { file: DiffFile; layout: 'unified' | 'split'; wordDiff: boolean; contextLines: number; wrap: boolean }) {
  // A moved file names both paths, its glyph drawn here; otherwise Diff draws the glyph from the path.
  const title = file.from ? <span className="flex min-w-0 items-center gap-2"><FileGlyph name={file.path} /><span className="truncate">{file.from} → {file.path}</span></span> : file.path;
  const counts = <span className="shrink-0 font-mono tabular-nums"><span className="text-ok">+{file.added}</span> <span className="text-bad">−{file.removed}</span></span>;
  if (file.binary) {
    return (
      <section data-slot="diff-file" aria-label={file.path} className="overflow-hidden rounded-lg border bg-card">
        <header className="flex h-9 items-center gap-2 border-b bg-muted px-3 text-xs font-mono font-medium"><FileGlyph name={file.path} /><span className="min-w-0 flex-1 truncate">{file.path}</span>{counts}</header>
        <p className="px-3 py-3 text-xs text-muted-foreground">A binary file: its change is not shown.</p>
      </section>
    );
  }
  return (
    <section data-slot="diff-file" aria-label={file.path} className="min-w-0">
      <Diff title={title} actions={counts} lines={file.lines} language={file.path} layout={layout} wordDiff={wordDiff} contextLines={contextLines} wrap={wrap} />
    </section>
  );
}

function DiffView({ diff, truncated = false, layout = 'unified', wordDiff = true, contextLines = 3, wrap = false, className, ...props }: DiffViewProps) {
  const files = React.useMemo(() => parseDiff(diff), [diff]);
  return (
    <div data-slot="diff-view" className={cn('grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3', className)} {...props}>
      {files.length === 0 ? <p className="text-sm text-muted-foreground">No changes.</p> : files.map((f, i) => <FileCard key={`${f.path}-${i}`} file={f} layout={layout} wordDiff={wordDiff} contextLines={contextLines} wrap={wrap} />)}
      {truncated && <p className="text-xs text-muted-foreground">… the rest of the diff is too large to show.</p>}
    </div>
  );
}

export { DiffView };
