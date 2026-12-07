import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRef, useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SearchInput } from './search-input';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

afterEach(cleanup);

function Search({ initial = '', onKey }: { initial?: string; onKey?: () => void }) {
  const [q, setQ] = useState(initial);
  return <div onKeyDown={onKey}><SearchInput aria-label="Search lessons" value={q} onValueChange={setQ} /><output>{q}</output></div>;
}

const box = () => screen.getByRole('searchbox', { name: 'Search lessons' }) as HTMLInputElement;
const clearButton = () => screen.queryByRole('button', { name: 'Clear search' });

describe('SearchInput', () => {
  it('shows the clear button only while there is text', () => {
    render(<Search />);
    expect(clearButton()).toBeNull();
    fireEvent.change(box(), { target: { value: 'limits' } });
    expect(box().value).toBe('limits');
    expect(clearButton()).toBeTruthy();
  });

  it('clears on the clear button and puts the focus back in the input', () => {
    render(<Search initial="epsilon" />);
    fireEvent.click(clearButton()!);
    expect(box().value).toBe('');
    expect(document.activeElement).toBe(box());
    expect(clearButton()).toBeNull();
  });

  it('clears on Escape when there is text, and keeps the key to itself', () => {
    const onKey = vi.fn();
    render(<Search initial="continuity" onKey={onKey} />);
    fireEvent.keyDown(box(), { key: 'Escape' });
    expect(box().value).toBe('');
    expect(onKey).not.toHaveBeenCalled();
  });

  it('lets Escape through when empty (a dialog around it can close)', () => {
    const onKey = vi.fn();
    render(<Search onKey={onKey} />);
    fireEvent.keyDown(box(), { key: 'Escape' });
    expect(onKey).toHaveBeenCalledTimes(1);
  });

  it('forwards its ref to the input', () => {
    const ref = createRef<HTMLInputElement>();
    render(<SearchInput ref={ref} aria-label="Search classes" value="" onValueChange={() => {}} />);
    expect(ref.current).toBe(screen.getByRole('searchbox', { name: 'Search classes' }));
  });

  it('draws the field\'s own bottom edge and bar, as every field does (3 Dec 2026, undoing the quiet search box)', () => {
    const css = readFileSync(join(__dirname, '../styles.css'), 'utf8');
    expect(css).not.toMatch(/\[data-slot='search-input'\] \[data-slot='input'\][^{]*\{[^}]*(background-size|border-bottom-color)/);
  });
});

describe('every search in the kit and the playground', () => {
  it('is the kit\'s SearchInput, not a hand-made input of type search', () => {
    const root = join(__dirname, '../..');
    const files = ['src', 'playground'].flatMap((d) => (readdirSync(join(root, d), { recursive: true }) as string[]).map((f) => join(root, d, f)))
      .filter((f) => f.endsWith('.tsx') && !f.endsWith('.test.tsx') && !f.endsWith('search-input.tsx'));
    const hand = files.filter((f) => /<Input\b[^>]*type="search"/.test(readFileSync(f, 'utf8')));
    expect(hand).toEqual([]);
  });
});
