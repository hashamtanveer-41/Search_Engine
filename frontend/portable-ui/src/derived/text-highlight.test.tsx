import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { TextHighlight } from './text-highlight';
import { FileName } from './file-tile';

afterEach(cleanup);

describe('A search match is never cut', () => {
  it('TextHighlight fit: the text around the match shrinks, the match keeps its width', () => {
    const { container } = render(<TextHighlight fit text="Release notes for the dump of customers" query="dump" />);
    const mark = container.querySelector('mark')!;
    expect(mark.textContent).toBe('dump');
    expect(mark.className).toContain('shrink-0');
    const plain = [...container.querySelectorAll('[data-slot=text-highlight] > span')];
    expect(plain.map((p) => p.textContent)).toEqual(['Release notes for the ', ' of customers']);
    expect(plain.every((p) => p.className.includes('truncate'))).toBe(true);
    expect(container.querySelector('[data-slot=text-highlight]')!.getAttribute('title')).toBe('Release notes for the dump of customers');
  });
  it('TextHighlight without fit stays inline text', () => {
    const { container } = render(<TextHighlight text="a dump" query="dump" />);
    expect(container.querySelector('[data-slot=text-highlight]')!.innerHTML).toBe('a <mark class="rounded-[2px] bg-warn-soft text-foreground ring-1 ring-warn-line ring-inset">dump</mark>');
  });
  it('FileName with a query marks the match and keeps it, with the extension, whole', () => {
    const { container } = render(<FileName name="customers-dump-2026-11-30.sql.gz" query="dump" />);
    const mark = container.querySelector('mark')!;
    expect(mark.textContent).toBe('dump');
    expect(mark.className).toContain('shrink-0');
    const parts = [...container.querySelector('[data-slot=file-name]')!.children].map((c) => [c.textContent, c.className.includes('truncate')]);
    expect(parts).toEqual([['customers-', true], ['dump', false], ['-2026-11-30', true], ['.sql.gz', false]]);
  });
  it('FileName without a query cuts the middle, the extension stays', () => {
    const { container } = render(<FileName name="task-modal-desktop.png" />);
    expect([...container.querySelector('[data-slot=file-name]')!.children].map((c) => c.textContent)).toEqual(['task-modal-des', 'ktop.png']);
  });
});
