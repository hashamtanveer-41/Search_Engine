import { describe, expect, it } from 'vitest';
import { highlight, languageOf, type SyntaxKind } from './syntax';

/** The pieces of one kind, by their text. */
const of = (text: string, lang: Parameters<typeof highlight>[1], kind: SyntaxKind) =>
  highlight(text, lang).flat().filter((p) => p.kind === kind).map((p) => p.text);

describe('languageOf', () => {
  it('knows a language by the extension, or by the whole name', () => {
    expect(languageOf('retention.ts')).toBe('js');
    expect(languageOf('main.RS')).toBe('rust');
    expect(languageOf('Dockerfile')).toBe('shell');
    expect(languageOf('runs.log')).toBe('log');
    expect(languageOf('notes.txt')).toBe('plain');
  });
});

describe('highlight', () => {
  it('keeps every character, in order, line by line', () => {
    const src = "const a = 'x'; // note\n/* two\nlines */ fn(1)\n";
    const lines = highlight(src, 'js');
    expect(lines.map((l) => l.map((p) => p.text).join('')).join('\n')).toBe(src);
    expect(lines).toHaveLength(4);
  });
  it('colours TypeScript: keywords, strings, numbers, comments, types and calls', () => {
    const src = "export function retention(plan: Plan): number {\n  // Paid keeps longer.\n  return plan === 'paid' ? 90 : 30;\n}";
    expect(of(src, 'js', 'keyword')).toEqual(['export', 'function', 'return']);
    expect(of(src, 'js', 'string')).toEqual(["'paid'"]);
    expect(of(src, 'js', 'number')).toEqual(['90', '30']);
    expect(of(src, 'js', 'comment')).toEqual(['// Paid keeps longer.']);
    expect(of(src, 'js', 'type')).toEqual(['Plan']);
    expect(of(src, 'js', 'function')).toEqual(['retention']);
  });
  it('carries a block comment and a Python docstring over their lines', () => {
    expect(highlight('/* a\nb */ x', 'js').map((l) => l[0])).toEqual([{ text: '/* a', kind: 'comment' }, { text: 'b */', kind: 'comment' }]);
    expect(of('def f():\n    """one\n    two"""\n    return None', 'python', 'string')).toEqual(['"""one', '    two"""']);
    expect(of('def f():\n    return None', 'python', 'constant')).toEqual(['None']);
  });
  it('tells JSON keys from values, and colours SQL, CSS, markup, YAML, diffs and logs', () => {
    expect(of('{"plan": "paid", "days": 90, "on": true}', 'json', 'key')).toEqual(['"plan"', '"days"', '"on"']);
    expect(of('{"plan": "paid"}', 'json', 'string')).toEqual(['"paid"']);
    expect(of('select id from runs where ok = 1 -- done', 'sql', 'keyword')).toEqual(['select', 'from', 'where']);
    expect(of('.card { color: #fff; padding: 4px }', 'css', 'key')).toEqual(['color', 'padding']);
    expect(of('<a href="/x">go</a>', 'markup', 'attr')).toEqual(['href']);
    expect(of('<a href="/x">go</a>', 'markup', 'tag')).toEqual(['<a', '>', '</a>']);
    expect(of('plan: paid # the default\ndays: 90', 'yaml', 'key')).toEqual(['plan', 'days']);
    expect(of('@@ -1 +1 @@\n-old\n+new', 'diff', 'removed')).toEqual(['-old']);
    expect(of('2026-11-29T10:04:00Z  run 1204  FAILED  site-audit', 'log', 'error')).toEqual(['FAILED  site-audit']);
  });
  it('leaves a language it does not know as plain text', () => {
    expect(highlight('if x then y', 'plain')).toEqual([[{ text: 'if x then y' }]]);
  });
});
