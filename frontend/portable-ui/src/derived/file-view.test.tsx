import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { FilePeek, FileView, parseDelimited, prettyJson, textKindOf, TABLE_MAX_ROWS } from './file-view';
import { Lightbox, kindOf } from './lightbox';
import { Markdown } from './markdown';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const serve = (text: string) => vi.stubGlobal('fetch', vi.fn(async () => new Response(text)));

describe('what a file is', () => {
  it('knows a kind by its name when none is given', () => {
    expect(textKindOf('notes.md')).toBe('markdown');
    expect(textKindOf('runs.tsv')).toBe('csv');
    expect(textKindOf('data.jsonl')).toBe('json');
    expect(textKindOf('main.rs')).toBe('code');
    expect(textKindOf('build.log')).toBe('text');
    expect(textKindOf('backup.tar.gz')).toBeNull();
    expect(kindOf({ name: 'shot.PNG' })).toBe('image');
    expect(kindOf({ name: 'notes.md' })).toBe('markdown');
    expect(kindOf({ name: 'x.bin', kind: 'pdf' })).toBe('pdf');
    expect(kindOf({ name: 'x.bin' })).toBe('file');
  });
  it('reads CSV with quoted commas, line breaks and quotes, and TSV by its tabs', () => {
    expect(parseDelimited('a,b\n"x, y","say ""hi""\nthere"')).toEqual([['a', 'b'], ['x, y', 'say "hi"\nthere']]);
    expect(parseDelimited('a\tb\n1\t2')).toEqual([['a', 'b'], ['1', '2']]);
  });
  it('lays JSON and JSON Lines out, and says when it is neither', () => {
    expect(prettyJson('{"a":1}')).toBe('{\n  "a": 1\n}');
    expect(prettyJson('{"a":1}\n{"b":2}')).toBe('{\n  "a": 1\n}\n\n{\n  "b": 2\n}');
    expect(prettyJson('{oops')).toBeNull();
  });
});

describe('FileView', () => {
  it('draws Markdown formatted, its relative pictures found next to the file, unsafe ones as their alt text', async () => {
    serve('# Notes\n\n![board](img/board.png) and ![x](javascript:alert(1))');
    render(<FileView url="https://files.example/run/notes.md" name="notes.md" kind="markdown" />);
    expect((await screen.findByRole('heading', { name: 'Notes' }))).toBeTruthy();
    expect(screen.getByRole('img', { name: 'board' }).getAttribute('src')).toBe('https://files.example/run/img/board.png');
    expect(screen.queryByRole('img', { name: 'x' })).toBeNull();
  });
  it('draws a CSV as a table with its header, row numbers and numbers to the right, and the source when asked', async () => {
    serve('job,runs\nnightly,12\n"site, audit",3\n');
    const { rerender } = render(<FileView url="/f.csv" name="f.csv" kind="csv" />);
    const table = await screen.findByRole('table');
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['', 'job', 'runs']);
    expect(screen.getAllByRole('rowheader').map((h) => h.textContent)).toEqual(['1', '2']);
    expect(screen.getByRole('cell', { name: '12' }).className).toContain('text-end');
    expect(screen.getByRole('columnheader', { name: 'runs' }).className).toContain('text-end');
    expect(screen.getByRole('columnheader', { name: 'job' }).className).toContain('text-start');
    expect(table.textContent).toContain('site, audit');
    rerender(<FileView url="/f.csv" name="f.csv" kind="csv" view="source" />);
    expect(document.querySelector('[data-slot=file-lines]')!.textContent).toContain('nightly,12');
  });
  it('shows only the first rows of a long table and says how many there are', async () => {
    serve(['n', ...Array.from({ length: TABLE_MAX_ROWS + 5 }, (_, i) => String(i))].join('\n'));
    render(<FileView url="/big.csv" name="big.csv" kind="csv" />);
    expect(await screen.findByText(/The first 1,000 of 1,005 rows/)).toBeTruthy();
  });
  it('numbers the lines of code, and says when a file cannot be read', async () => {
    serve('fn main() {\n}\n');
    render(<FileView url="/m.rs" name="m.rs" kind="code" />);
    await waitFor(() => expect(document.querySelector('[data-slot=file-lines]')!.textContent).toContain('1fn main() {2}'));
    cleanup();
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })));
    render(<FileView url="/gone.txt" name="gone.txt" kind="text" />);
    expect(await screen.findByText(/gone.txt could not be read/)).toBeTruthy();
  });
  it('reads a file that is in the page from itself, never fetching its address (a page policy may refuse blob: fetches)', async () => {
    const fetch = vi.fn(async () => Promise.reject(new TypeError('refused by the page policy'))); vi.stubGlobal('fetch', fetch);
    render(<FileView url="blob:https://x.test/1" file={new Blob(['# Here'], { type: 'text/markdown' })} name="here.md" kind="markdown" />);
    expect(await screen.findByRole('heading', { name: 'Here' })).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
  });
  it('does not fetch a file too big to draw', () => {
    const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
    render(<FileView url="/huge.log" name="huge.log" kind="text" size={50_000_000} />);
    expect(screen.getByRole('status').textContent).toMatch(/too big/);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('the Lightbox with a text file', () => {
  it('switches Markdown to its source and back, and copies its text', async () => {
    serve('**bold** words');
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    render(<Lightbox items={[{ name: 'notes.md', url: '/notes.md' }]} index={0} onIndexChange={() => undefined} />);
    expect((await screen.findByText('bold')).tagName).toBe('STRONG');
    fireEvent.click(screen.getByRole('button', { name: /Source/ }));
    expect(document.querySelector('[data-slot=file-lines]')!.textContent).toContain('**bold** words');
    fireEvent.click(screen.getByRole('button', { name: 'Copy the text' }));
    expect(writeText).toHaveBeenCalledWith('**bold** words');
  });
});

describe('Markdown pictures', () => {
  it('draws http(s) and site pictures, and nothing else without a resolver', () => {
    render(<Markdown source={'![a](https://x.test/a.png) ![b](/b.png) ![c](c.png)'} />);
    expect(screen.getAllByRole('img').map((i) => i.getAttribute('alt'))).toEqual(['a', 'b']);
    expect(screen.getByText(/c/)).toBeTruthy();
  });
});

describe('FileView never runs what a file holds', () => {
  it('draws a script, markup and a template as text, coloured, and nothing runs', async () => {
    const w = window as unknown as { ran?: boolean };
    serve('<script>window.ran = true</script>\n<img src=x onerror="window.ran = true">\nconst t = `${(window.ran = true)}`;');
    render(<FileView url="/page.html" name="page.html" kind="code" />);
    await waitFor(() => expect(document.querySelector('[data-slot=file-lines]')).toBeTruthy());
    const lines = document.querySelector('[data-slot=file-lines]')!;
    expect(lines.getAttribute('data-lang')).toBe('markup');
    expect(lines.querySelector('script, img')).toBeNull();
    expect(lines.textContent).toContain('<script>window.ran = true</script>');
    expect(lines.querySelector('[data-syntax=tag]')!.textContent).toBe('<script>');
    expect(w.ran).toBeUndefined();
  });
});

describe('FilePeek', () => {
  it('shows the start of a file in the page, read from it, coloured, hidden from screen readers and not pressable', async () => {
    const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
    const { container } = render(<FilePeek url="blob:x" file={new Blob(['export const days = 90;\n'])} name="r.ts" kind="code" fallback={<span>icon</span>} />);
    await waitFor(() => expect(container.querySelector('[data-slot=file-peek]')).toBeTruthy());
    const peek = container.querySelector('[data-slot=file-peek]')!;
    expect(peek.getAttribute('aria-hidden')).toBe('true');
    expect(peek.hasAttribute('inert')).toBe(true);
    expect(peek.querySelector('[data-syntax=keyword]')!.textContent).toBe('export');
    expect(fetch).not.toHaveBeenCalled();
  });
  it('keeps its icon for a file too big to fetch for a tile', () => {
    const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
    render(<FilePeek url="/big.log" name="big.log" kind="text" size={9_000_000} fallback={<span>icon</span>} />);
    expect(screen.getByText('icon')).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
  });
});
