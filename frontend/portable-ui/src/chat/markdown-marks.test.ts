// markdownRuns: Markdown cut into runs for drawing as written, with nothing dropped, added or hidden.
import { describe, expect, it } from 'vitest';
import { markdownRules, markdownRuns, markdownTables, withTableAlign, withTableCell, type MarkKind } from './markdown-marks';

const kinds = (src: string) => markdownRuns(src).map((r) => [r.text, r.kinds.join(' ')] as const);
const of = (src: string, kind: MarkKind) => markdownRuns(src).filter((r) => r.kinds.includes(kind)).map((r) => r.text);

describe('markdownRuns', () => {
  it('keeps every letter: the runs joined are the text', () => {
    const samples = ['', 'plain', '**abc**', '# Head\n> quote *em*\n- [ ] task `code`\n\n```ts\nconst a = 1;\n```\n', '| a | b |\n|---|:-:|\n| `1` | **2** |', 'snake_case_name and a_b', '[the docs](https://example.com) and https://x.dev/a.', '**unclosed and *', 'trailing\n'];
    for (const s of samples) expect(markdownRuns(s).map((r) => r.text).join('')).toBe(s);
  });
  it('shows `**abc**` as written: abc bold, the asterisks faint marks', () => {
    expect(kinds('**abc**')).toEqual([['**', 'mark'], ['abc', 'strong'], ['**', 'mark']]);
  });
  it('italic, struck, underlined, code and links, nested where Markdown nests them', () => {
    expect(of('*a* ~~b~~ <u>c</u> `d`', 'em')).toEqual(['a']);
    expect(of('*a* ~~b~~ <u>c</u> `d`', 'strike')).toEqual(['b']);
    expect(of('*a* ~~b~~ <u>c</u> `d`', 'underline')).toEqual(['c']);
    expect(of('*a* ~~b~~ <u>c</u> `d`', 'code')).toEqual(['d']);
    expect(kinds('**bold _both_**').find(([t]) => t === 'both')![1]).toBe('strong em');
    expect(kinds('`**not bold**`')).toEqual([['`', 'mark'], ['**not bold**', 'code'], ['`', 'mark']]);
    expect(of('[the docs](https://example.com)', 'link')).toEqual(['the docs']);
    expect(of('[the docs](https://example.com)', 'url')).toEqual(['https://example.com']);
  });
  it('leaves snake_case and a lone asterisk alone', () => {
    expect(kinds('snake_case_name')).toEqual([['snake_case_name', '']]);
    expect(kinds('2 * 3')).toEqual([['2 * 3', '']]);
  });
  it('marks the start of a heading, a quote and a list item, and draws a fenced block as code with its fences faint', () => {
    expect(kinds('## Plan')).toEqual([['## ', 'heading mark'], ['Plan', 'heading']]);
    expect(kinds('> said')).toEqual([['> ', 'quote mark'], ['said', 'quote']]);
    expect(kinds('- [x] done')[0]).toEqual(['- [x] ', 'mark']);
    expect(kinds('```\n**x**\n```')).toEqual([['```', 'mark'], ['\n', ''], ['**x**', 'block-code'], ['\n', ''], ['```', 'mark']]);
  });
  it('keeps a table whole: pipes and the separator faint, the header bold, cells read inline', () => {
    const t = markdownRuns('| a | b |\n| --- | --- |\n| 1 | **2** |');
    expect(t.filter((r) => r.kinds.includes('mark') && r.kinds.includes('table')).map((r) => r.text).join('')).toContain('| --- | --- |');
    expect(t.find((r) => r.text === ' a ')!.kinds).toEqual(['table', 'strong']);
    expect(t.find((r) => r.text === '2')!.kinds).toEqual(['table', 'strong']);
  });
});

describe('markdownTables', () => {
  it('finds a table by its header and separator, with where it starts and ends, its rows and cells', () => {
    const src = 'Look:\n| a | b |\n|---|:-:|\n| 1 | **2** |\n| 3 |\nafter';
    const [t] = markdownTables(src);
    expect(src.slice(t.start, t.end)).toBe('| a | b |\n|---|:-:|\n| 1 | **2** |\n| 3 |');
    expect(t.rows).toEqual([['a', 'b'], ['1', '**2**'], ['3']]);
    expect(t.lines).toBe(4);
  });
  it('is no table without a separator, nor inside a fenced block', () => {
    expect(markdownTables('| a | b |\n| 1 | 2 |')).toEqual([]);
    expect(markdownTables('```\n| a |\n| --- |\n```')).toEqual([]);
    expect(markdownTables('| a |\n| --- |\n\n| b |\n| --- |')).toHaveLength(2);
  });
  it('reads each column\'s alignment from the separator, and keeps an escaped pipe inside its cell', () => {
    const [t] = markdownTables('| a | b | c | d |\n| :-- | :-: | --: | --- |\n| x \\| y | 2 | 3 | 4 |');
    expect(t.align).toEqual(['left', 'center', 'right', null]);
    expect(t.rows[1]).toEqual(['x \\| y', '2', '3', '4']);
  });
});

describe('withTableCell', () => {
  const src = 'Look:\n| Part | State |\n| --- | --- |\n| web | **live** |\n| api |\nafter';
  const [t] = markdownTables(src);
  it('writes one cell anew and leaves the rest of the text as it was', () => {
    expect(withTableCell(src, t, 1, 1, '**down**')).toBe(src.replace('**live**', '**down**'));
    expect(withTableCell(src, t, 0, 0, 'Piece')).toBe(src.replace('| Part |', '| Piece |'));
    // typed letter by letter, a space at the end included: the cell's padding stays as it was
    let typed = src;
    for (const v of ['web ', 'web (', 'web (2)']) typed = withTableCell(typed, markdownTables(typed)[0], 1, 0, v);
    expect(typed).toContain('| web (2) | **live** |');
  });
  it('fills an empty or missing cell, empties one, and keeps a typed pipe in its cell', () => {
    expect(withTableCell(src, t, 2, 1, 'queued')).toContain('| api | queued |');
    expect(withTableCell(src, t, 1, 0, '')).toContain('|  | **live** |');
    const piped = withTableCell(src, t, 1, 0, 'a|b');
    expect(piped).toContain('| a\\|b |');
    expect(markdownTables(piped)[0].rows[1]).toEqual(['a\\|b', '**live**']);
    expect(withTableCell('| a |  |\n| - | - |', markdownTables('| a |  |\n| - | - |')[0], 0, 1, 'b')).toBe('| a | b |\n| - | - |');
  });
});

describe('withTableAlign', () => {
  const src = '| a | b |\n| --- | ---- |\n| 1 | 2 |';
  const [t] = markdownTables(src);
  it('writes a column\'s alignment into the separator, its dashes kept', () => {
    expect(withTableAlign(src, t, 1, 'right')).toBe('| a | b |\n| --- | ----: |\n| 1 | 2 |');
    expect(withTableAlign(src, t, 0, 'center')).toBe('| a | b |\n| :---: | ---- |\n| 1 | 2 |');
    const left = withTableAlign(src, t, 0, 'left');
    expect(markdownTables(left)[0].align).toEqual(['left', null]);
    expect(withTableAlign(left, markdownTables(left)[0], 0, null)).toBe(src);
  });
});

describe('markdownRules', () => {
  it('finds dividers on lines of their own, not in a fenced block, a table\'s separator or a list', () => {
    const src = 'a\n\n---\nb\n* * *\n```\n---\n```\n| x |\n| --- |\n- item';
    expect(markdownRules(src).map((r) => src.slice(r.start, r.end))).toEqual(['---', '* * *']);
  });
});
