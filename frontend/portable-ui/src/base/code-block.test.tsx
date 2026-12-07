import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

afterEach(cleanup);
import { CodeBlock, FileGlyph, languageFor } from './code-block';
import { Diff, diffLines } from './diff';

describe('CodeBlock', () => {
  it('its header has Wrap beside Copy; pressed, long lines wrap', () => {
    const { container } = render(<CodeBlock code={'const a = 1;\nconst b = 2;'} language="ts" />);
    const wrap = screen.getByRole('button', { name: 'Wrap long lines' });
    expect(wrap.nextElementSibling!.getAttribute('aria-label')).toBe('Copy the code');
    expect(container.querySelector('code')!.className).not.toContain('whitespace-pre-wrap');
    fireEvent.click(wrap);
    expect(wrap.getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelector('code')!.className).toContain('whitespace-pre-wrap');
  });
  it('a bare block has no Wrap', () => {
    render(<CodeBlock bare code="x" />);
    expect(screen.queryByRole('button', { name: 'Wrap long lines' })).toBeNull();
  });
  it('colours the code by its language, numbers its lines and lights the ones asked for', () => {
    const { container } = render(<CodeBlock code={'def f(x):\n    return x * 2\n'} language="python" title="f.py" highlightLines={[2]} />);
    expect(container.querySelector('[data-slot=code-block]')!.getAttribute('data-lang')).toBe('python');
    expect(container.querySelector('[data-syntax=keyword]')!.textContent).toBe('def');
    expect(screen.getByText('f.py')).toBeTruthy();
    const lit = container.querySelectorAll('code[data-lit]');
    expect(lit.length).toBe(1);
    expect(lit[0].textContent).toContain('return');
  });
  it('never puts the code in as HTML', () => {
    const { container } = render(<CodeBlock code={'<img src=x onerror=alert(1)>'} language="html" />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toContain('<img src=x onerror=alert(1)>');
  });
  it('copies its code, and says so', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { clipboard: { writeText } });
    render(<CodeBlock code="npm test" language="bash" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy the code' }));
    expect(writeText).toHaveBeenCalledWith('npm test');
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeTruthy();
  });
  it('knows a language by its name or a file\'s, and plain text otherwise', () => {
    expect(languageFor('typescript')).toBe('js');
    expect(languageFor('main.rs')).toBe('rust');
    expect(languageFor('bash')).toBe('shell');
    expect(languageFor('klingon')).toBe('plain');
  });
});

describe('FileGlyph', () => {
  it('shows a file\'s extension in grey, with no tint, and a dot when there is none', () => {
    const { container } = render(<><FileGlyph name="chip.tsx" /><FileGlyph name="data.json" /><FileGlyph name="Makefile" /></>);
    const g = [...container.querySelectorAll('[data-slot=file-glyph]')];
    expect(g.map((x) => x.textContent)).toEqual(['tsx', 'json', '·']);
    expect(g.every((x) => x.className.includes('text-muted-foreground') && !/text-(info|warn|ok|bad)\b/.test(x.className))).toBe(true);
  });
  it('heads a code block and a diff named by a file', () => {
    const { container } = render(<><CodeBlock title="retention.ts" code="x" /><Diff title="retention.ts" before="a" after="b" /></>);
    expect(container.querySelectorAll('[data-slot=file-glyph][data-ext=ts]').length).toBe(2);
  });
});

describe('Diff', () => {
  it('with a title it has the code block\'s header: Wrap and Copy (the new text) beside the name', () => {
    const { container } = render(<Diff title="chip.tsx" before={'a = 1'} after={'a = 2'} />);
    expect(container.querySelector('[data-slot=diff-header]')!.textContent).toContain('chip.tsx');
    const wrap = screen.getByRole('button', { name: 'Wrap long lines' });
    expect(wrap.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(wrap);
    expect(container.querySelector('[data-slot=diff]')!.getAttribute('data-wrap')).toBe('true');
    expect(screen.getByRole('button', { name: 'Copy the new text' })).toBeTruthy();
  });
  it('without a title, no header', () => {
    const { container } = render(<Diff before="a" after="b" />);
    expect(container.querySelector('[data-slot=diff-header]')).toBeNull();
  });
  it('finds what stayed, went and came between two texts, removals before their additions', () => {
    expect(diffLines('a\nb\nc', 'a\nB\nc').map((l) => `${l.type}:${l.text}`)).toEqual(['ctx:a', 'del:b', 'add:B', 'ctx:c']);
    expect(diffLines('', 'x').map((l) => l.type)).toEqual(['add']);
  });
  it('draws added and removed lines with their numbers and marks the changed words', () => {
    const { container } = render(<Diff before={'const a = 1;\nkeep();'} after={'const a = 2;\nkeep();'} language="ts" />);
    expect(container.querySelector('tr[data-type=del]')!.textContent).toContain('1');
    expect(container.querySelector('tr[data-type=add] mark')!.textContent).toBe('2');
    expect(screen.getByText('Added:')).toBeTruthy();
    // an unchanged line is coloured by its language
    expect(container.querySelector('tr[data-type=ctx] [data-syntax]')).toBeTruthy();
  });
  it('folds long runs of unchanged lines, and opens them', () => {
    const before = Array.from({ length: 20 }, (_, i) => `line ${i}`).join('\n');
    const after = before.replace('line 19', 'line nineteen');
    render(<Diff before={before} after={after} contextLines={2} />);
    fireEvent.click(screen.getByRole('button', { name: /Show 17 unchanged lines/ }));
    expect(screen.queryByRole('button', { name: /unchanged/ })).toBeNull();
  });
  it('long lines keep their width and scroll by default; wrap wraps them between words, the sign in its own column', () => {
    const long = 'function Chip({ tone, variant, size, mono, struck, onRemove, removeLabel, className, children, ...props }: ChipProps) {';
    const { container, rerender } = render(<Diff before="a" after={long} />);
    const cell = () => container.querySelector('tr[data-type=add] td:last-child')!;
    expect(cell().className).toContain('whitespace-pre');
    expect(cell().className).not.toContain('whitespace-pre-wrap');
    expect(container.querySelector('table')!.className).toContain('w-max');
    rerender(<Diff before="a" after={long} wrap />);
    expect(cell().className).toContain('whitespace-pre-wrap');
    expect(cell().className).toContain('break-words');
    expect(cell().className).not.toContain('break-all');
    // The + is its own cell, so a wrapped line continues under the code, not under the sign.
    expect(container.querySelector('tr[data-type=add] [data-slot=diff-sign]')!.textContent).toBe('+');
    expect(cell().textContent).not.toContain('+');
  });
  it('side by side, a removal sits beside the addition that replaced it', () => {
    const { container } = render(<Diff layout="split" before="old" after="new" />);
    const row = container.querySelector('tbody tr')!;
    expect(row.textContent).toContain('old');
    expect(row.textContent).toContain('new');
  });
});
