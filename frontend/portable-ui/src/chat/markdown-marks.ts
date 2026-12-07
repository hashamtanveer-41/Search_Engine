// markdownRuns: Markdown cut into runs of text, each with what it is (a mark, bold, code, a table's pipe…), for drawing the
// message in the composer as it is written (MarkdownComposer). Nothing is dropped or added: the runs joined are the text, letter for
// letter, so the drawing can sit under the field and line up with it (30 Nov 2026: "nothing is hidden i.e `**abc**` is shown
// as `**abc**` with abc bolded and the asterisks with lower opacity… for tables the full table is shown").
//
//   markdownRuns('**ship** it')  →  [{ text: '**', kinds: ['mark'] }, { text: 'ship', kinds: ['strong'] }, { text: '**', kinds: ['mark'] }, { text: ' it', kinds: [] }]

export type MarkKind = 'mark' | 'strong' | 'em' | 'strike' | 'underline' | 'code' | 'link' | 'url' | 'heading' | 'quote' | 'table' | 'block-code';

export interface MarkRun {
  text: string;
  kinds: readonly MarkKind[];
}

type Push = (text: string, kinds: readonly MarkKind[]) => void;

const FENCE = /^\s{0,3}(```|~~~)/;
const HEADING = /^(\s{0,3}#{1,6}[ \t]+)(.*)$/;
const QUOTE = /^(\s{0,3}(?:>[ \t]?)+)(.*)$/;
const LIST = /^(\s*(?:[-*+]|\d{1,9}[.)])[ \t]+(?:\[[ xX]\][ \t]+)?)(.*)$/;
const RULE = /^\s{0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const TABLE_SEPARATOR = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;
const TABLE_ROW = /^\s*\|.*\|\s*$/;

// Inline: the first that matches at the earliest place wins; code is never looked into, the others are.
const INLINE: { re: RegExp; parts(m: RegExpExecArray, base: readonly MarkKind[], push: Push): void }[] = [
  { re: /`([^`\n]+)`/g, parts: (m, base, push) => { push('`', [...base, 'mark']); push(m[1], [...base, 'code']); push('`', [...base, 'mark']); } },
  {
    re: /\[([^\]\n]+)\]\(([^)\s]+)\)/g,
    parts: (m, base, push) => { push('[', [...base, 'mark']); inline(m[1], [...base, 'link'], push); push('](', [...base, 'mark']); push(m[2], [...base, 'mark', 'url']); push(')', [...base, 'mark']); },
  },
  { re: /(\*\*|__)(?=\S)([^\n]*?\S)\1/g, parts: wrapped('strong') },
  { re: /~~(?=\S)([^\n]*?\S)~~/g, parts: (m, base, push) => { push('~~', [...base, 'mark']); inline(m[1], [...base, 'strike'], push); push('~~', [...base, 'mark']); } },
  { re: /<u>([^\n]*?)<\/u>/g, parts: (m, base, push) => { push('<u>', [...base, 'mark']); inline(m[1], [...base, 'underline'], push); push('</u>', [...base, 'mark']); } },
  // `_` only at a word's edge, so snake_case stays as it is
  { re: /\*(?=[^\s*])([^\n*]*?[^\s*])\*|(?<![\w])_(?=[^\s_])([^\n_]*?[^\s_])_(?![\w])/g, parts: (m, base, push) => { const c = m[0][0]; push(c, [...base, 'mark']); inline(m[1] ?? m[2], [...base, 'em'], push); push(c, [...base, 'mark']); } },
  { re: /https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"]/g, parts: (m, base, push) => push(m[0], [...base, 'link']) },
];

function wrapped(kind: MarkKind) {
  return (m: RegExpExecArray, base: readonly MarkKind[], push: Push) => {
    push(m[1], [...base, 'mark']);
    inline(m[2], [...base, kind], push);
    push(m[1], [...base, 'mark']);
  };
}

function inline(text: string, base: readonly MarkKind[], push: Push) {
  let at = 0;
  while (at < text.length) {
    let best: { m: RegExpExecArray; rule: (typeof INLINE)[number] } | null = null;
    for (const rule of INLINE) {
      rule.re.lastIndex = at;
      const m = rule.re.exec(text);
      if (m && (!best || m.index < best.m.index)) best = { m, rule };
    }
    if (!best) break;
    if (best.m.index > at) push(text.slice(at, best.m.index), base);
    best.rule.parts(best.m, base, push);
    at = best.m.index + best.m[0].length;
  }
  if (at < text.length) push(text.slice(at), base);
}

function tableRow(line: string, base: readonly MarkKind[], push: Push) {
  // Each pipe a mark, each cell read inline: the whole table stays, as written.
  const cells = line.split(/(?<!\\)\|/);
  cells.forEach((cell, i) => {
    if (i > 0) push('|', ['table', 'mark']);
    if (cell) inline(cell, base, push);
  });
}

export function markdownRuns(src: string): MarkRun[] {
  const runs: MarkRun[] = [];
  const push: Push = (text, kinds) => {
    if (!text) return;
    const last = runs.at(-1);
    if (last && last.kinds.length === kinds.length && last.kinds.every((k, i) => k === kinds[i])) last.text += text;
    else runs.push({ text, kinds });
  };
  const lines = src.split('\n');
  let fenced = false;
  lines.forEach((line, i) => {
    if (i > 0) push('\n', []);
    if (FENCE.test(line)) { fenced = !fenced; push(line, ['mark']); return; }
    if (fenced) { push(line, ['block-code']); return; }
    const isRow = (l: string | undefined) => l !== undefined && TABLE_ROW.test(l);
    if (TABLE_SEPARATOR.test(line) && line.includes('|') && isRow(lines[i - 1])) { push(line, ['table', 'mark']); return; }
    if (isRow(line)) {
      const header = lines[i + 1] !== undefined && TABLE_SEPARATOR.test(lines[i + 1]) && lines[i + 1].includes('|');
      tableRow(line, header ? ['table', 'strong'] : ['table'], push);
      return;
    }
    if (RULE.test(line)) { push(line, ['mark']); return; }
    let m: RegExpExecArray | null;
    if ((m = HEADING.exec(line))) { push(m[1], ['heading', 'mark']); inline(m[2], ['heading'], push); return; }
    if ((m = QUOTE.exec(line))) { push(m[1], ['quote', 'mark']); inline(m[2], ['quote'], push); return; }
    if ((m = LIST.exec(line))) { push(m[1], ['mark']); inline(m[2], [], push); return; }
    inline(line, [], push);
  });
  return runs;
}

export type CellAlign = 'left' | 'center' | 'right' | null;

export interface MarkTable {
  /** Where its first row starts in the text, and where its last row ends (before that line's newline). */
  start: number;
  end: number;
  /** The header row, then each row: its cells, trimmed, as written (Markdown inside a cell is kept). */
  rows: string[][];
  /** Each column's alignment, from the separator (`:---` left, `---:` right, `:---:` centre); null when it says none. */
  align: CellAlign[];
  /** The lines it takes in the text, the separator among them. */
  lines: number;
}

// A cell's edges are its pipes, but not an escaped one (`\|`, a pipe written inside a cell).
const PIPE = /(?<!\\)\|/g;

/** Where each cell of a table line lies in it, between its pipes (the outer pipes optional, as Markdown has them). */
function cellRanges(line: string): [number, number][] {
  const lead = line.length - line.trimStart().length;
  const trail = line.trimEnd().length;
  const pipes = [...line.matchAll(PIPE)].map((m) => m.index);
  const opens = pipes[0] === lead;
  const closes = pipes.length > (opens ? 1 : 0) && pipes.at(-1) === trail - 1;
  const inner = pipes.slice(opens ? 1 : 0, closes ? -1 : undefined);
  const edges = [opens ? lead : lead - 1, ...inner, closes ? trail - 1 : trail];
  return edges.slice(1).map((e, i) => [edges[i] + 1, e]);
}

const cellsOf = (line: string) => cellRanges(line).map(([a, b]) => line.slice(a, b).trim());

const alignOf = (cell: string): CellAlign => {
  const l = cell.startsWith(':'), r = cell.endsWith(':');
  return l && r ? 'center' : r ? 'right' : l ? 'left' : null;
};

/** The tables in the text: a header row, its separator and the rows under it (none inside a fenced block). */
export function markdownTables(src: string): MarkTable[] {
  const lines = src.split('\n');
  const starts: number[] = [];
  let at = 0;
  for (const l of lines) { starts.push(at); at += l.length + 1; }
  const tables: MarkTable[] = [];
  let fenced = false;
  for (let i = 0; i < lines.length; i++) {
    if (FENCE.test(lines[i])) { fenced = !fenced; continue; }
    if (fenced || !TABLE_ROW.test(lines[i]) || lines[i + 1] === undefined || !TABLE_SEPARATOR.test(lines[i + 1]) || !lines[i + 1].includes('|')) continue;
    let last = i + 1;
    while (lines[last + 1] !== undefined && TABLE_ROW.test(lines[last + 1])) last++;
    const rows = [i, ...Array.from({ length: last - i - 1 }, (_, k) => i + 2 + k)].map((n) => cellsOf(lines[n]));
    tables.push({ start: starts[i], end: starts[last] + lines[last].length, rows, align: cellsOf(lines[i + 1]).map(alignOf), lines: last - i + 1 });
    i = last;
  }
  return tables;
}

/** The text with one line of a table changed, the line given by its place in the table (0 the header, 1 the separator, then the rows). */
function withTableLine(src: string, table: MarkTable, index: number, change: (line: string) => string) {
  const lines = src.slice(table.start, table.end).split('\n');
  lines[index] = change(lines[index]);
  return src.slice(0, table.start) + lines.join('\n') + src.slice(table.end);
}

/** A table line with one cell's text put in: only that cell is written anew, the rest of the line as it was. */
function withCell(line: string, col: number, text: string, empty: (text: string) => string = (t) => ` ${t} `) {
  const ranges = cellRanges(line);
  if (col >= ranges.length) {
    const trimmed = line.trimEnd();
    return (trimmed.endsWith('|') ? trimmed : `${trimmed} |`) + ' |'.repeat(col - ranges.length) + `${empty(text)}|`;
  }
  const [a, b] = ranges[col];
  const cell = line.slice(a, b);
  if (!cell.trim()) return line.slice(0, a) + empty(text) + line.slice(b);
  const from = a + (cell.length - cell.trimStart().length);
  const to = a + cell.trimEnd().length;
  return line.slice(0, from) + text + line.slice(to);
}

/** The text with a table's cell written anew (row 0 the header, then its rows), as typed into the drawn table; a pipe typed is kept as a pipe, not a new cell. */
export function withTableCell(src: string, table: MarkTable, row: number, col: number, text: string) {
  // trimmed as the cell is read, so a space typed at its end does not pile up beside the cell's own padding
  const safe = text.replace(/\n/g, ' ').replace(PIPE, '\\|').trim();
  return withTableLine(src, table, row === 0 ? 0 : row + 1, (line) => withCell(line, col, safe, (t) => (t ? ` ${t} ` : '  ')));
}

/** The text with a column's alignment set in the table's separator, its dashes kept. */
export function withTableAlign(src: string, table: MarkTable, col: number, align: CellAlign) {
  return withTableLine(src, table, 1, (line) => {
    const [a, b] = cellRanges(line)[col] ?? [0, 0];
    const dashes = '-'.repeat(Math.max(3, (line.slice(a, b).match(/-/g) ?? []).length));
    const cell = align === 'center' ? `:${dashes}:` : align === 'right' ? `${dashes}:` : align === 'left' ? `:${dashes}` : dashes;
    return withCell(line, col, cell);
  });
}

export interface MarkRule { start: number; end: number }

/** The dividers (`---`, `***`, `___` on a line of their own) outside fenced blocks and tables. */
export function markdownRules(src: string): MarkRule[] {
  const rules: MarkRule[] = [];
  let fenced = false;
  let at = 0;
  for (const line of src.split('\n')) {
    if (FENCE.test(line)) fenced = !fenced;
    else if (!fenced && RULE.test(line)) rules.push({ start: at, end: at + line.length });
    at += line.length + 1;
  }
  return rules;
}
