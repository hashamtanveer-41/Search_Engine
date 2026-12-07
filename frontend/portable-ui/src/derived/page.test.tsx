// Page: the one frame every page of the app sits in (3 Dec 2026): its widths, the header and the body in the same one, centred,
// and the gutters a phone always had.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { PAGE_GRID, PAGE_WIDTH, Page, type PageWidth } from './page';

afterEach(cleanup);

const frame = () => document.querySelector<HTMLElement>('[data-slot=page]')!;
const head = () => frame().querySelector<HTMLElement>('[data-slot=page-head]')!;
const body = () => frame().querySelector<HTMLElement>('[data-slot=page-body]')!;
/** The box at the page's width: the header's, and the body's. */
const measures = () => [head().firstElementChild as HTMLElement, body().firstElementChild as HTMLElement];

describe('Page', () => {
  it('is a column unless told otherwise: a centred 64rem', () => {
    render(<Page title="Broadcasts">Rows</Page>);
    expect(frame().getAttribute('data-width')).toBe('column');
    for (const m of measures()) expect(m.className).toMatch(/\bmx-auto\b.*\bmax-w-5xl\b|\bmax-w-5xl\b.*\bmx-auto\b/);
  });

  it.each<[PageWidth, string]>([['settings', 'max-w-4xl'], ['column', 'max-w-5xl'], ['wide', 'max-w-7xl'], ['full', 'max-w-none']])('%s: header and body both at %s', (width, cls) => {
    render(<Page width={width} title="Runs" actions={<button>New run</button>}>Body</Page>);
    expect(frame().getAttribute('data-width')).toBe(width);
    expect(PAGE_WIDTH[width]).toBe(cls);
    const [h, b] = measures();
    expect(h.classList.contains(cls)).toBe(true);
    expect(b.classList.contains(cls)).toBe(true);
    // the same box, so the header's buttons end where the content ends
    expect(h.className.split(' ').filter((c) => c !== '')).toEqual(b.className.split(' ').filter((c) => c !== ''));
  });

  it('holds the title as the h1, its line, its mark and its buttons inside the width', () => {
    render(<Page title="Build farm" summary="3 machines" leading={<span data-testid="mark" />} actions={<button>Add a machine</button>}>Body</Page>);
    const [h] = measures();
    expect(h.contains(screen.getByRole('heading', { level: 1, name: 'Build farm' }))).toBe(true);
    expect(h.querySelector('[data-slot=page-summary]')!.textContent).toBe('3 machines');
    expect(h.contains(screen.getByTestId('mark'))).toBe(true);
    expect(h.querySelector('[data-slot=page-actions]')!.contains(screen.getByRole('button', { name: 'Add a machine' }))).toBe(true);
    expect(measures()[1].textContent).toBe('Body');
  });

  it('draws no summary line for an empty one, and no title header without a title or buttons', () => {
    render(<Page title="Docs" summary="">Body</Page>);
    expect(frame().querySelector('[data-slot=page-summary]')).toBeNull();
    cleanup();
    render(<Page>Body</Page>);
    expect(screen.queryByRole('heading')).toBeNull();
    expect(head().childElementCount).toBe(0);
  });

  it('a page’s own header goes in its place, at the same width', () => {
    render(<Page width="wide" header={<div data-testid="own">Mine</div>}>Body</Page>);
    expect(measures()[0].contains(screen.getByTestId('own'))).toBe(true);
    expect(measures()[0].classList.contains('max-w-7xl')).toBe(true);
  });

  it('keeps a phone’s 24px gutters; the page is the one scroll box, so its header scrolls away with the body (no sticky headers)', () => {
    render(<Page title="Account">Body</Page>);
    for (const el of [head(), body()]) expect(el.classList.contains('px-6')).toBe(true);
    const page = frame().className.split(' ');
    for (const c of ['overflow-auto', '[scrollbar-gutter:stable]', 'grid-rows-[auto_1fr]']) expect(page).toContain(c);
    // neither the header nor the body scrolls or sticks on its own: the header is inside the page's scroll box
    for (const el of [head(), body()]) {
      expect(el.className).not.toMatch(/\b(overflow-(auto|scroll|hidden|y-auto)|sticky|fixed)\b/);
      expect(el.style.position).toBe('');
    }
    expect(head().parentElement).toBe(frame());
    expect(head().compareDocumentPosition(body()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('takes the host’s attributes and its body’s classes, but keeps its own marker and width', () => {
    render(<Page data-slot="app-page" data-width="column" data-page="tools" aria-label="Tools" width="full" bodyClassName="grid gap-6" title="Tools">Body</Page>);
    const s = document.querySelector<HTMLElement>('[data-page=tools]')!;
    expect(s.getAttribute('data-slot')).toBe('page');
    expect(s.getAttribute('data-width')).toBe('full');
    expect(screen.getByRole('region', { name: 'Tools' })).toBe(s);
    expect((s.querySelector('[data-slot=page-body]')!.firstElementChild as HTMLElement).className).toContain('grid gap-6');
  });

  it('a bare page fills the window with its own frame: still a page, full, with no header, gutters or measure', () => {
    render(<Page bare aria-label="Sign in" bodyClassName="grid place-items-center"><form aria-label="Sign in form" /></Page>);
    expect(frame().getAttribute('data-width')).toBe('full');
    expect(frame().querySelector('[data-slot=page-head]')).toBeNull();
    expect(body().className).toContain('grid place-items-center');
    expect(body().classList.contains('px-6')).toBe(false);
    expect(body().firstElementChild!.getAttribute('aria-label')).toBe('Sign in form');
  });

  it('a bare page can have a bar of its own across the top, unpadded', () => {
    render(<Page bare header={<nav aria-label="Brand" />}>Body</Page>);
    expect(head().firstElementChild!.getAttribute('aria-label')).toBe('Brand');
    expect(head().className).toBe('');
    expect(frame().className).toContain('grid-rows-[auto_minmax(0,1fr)]');
  });

  it('a settings page: its section list beside one reading column, the pair centred and the header at the pair’s width (3 Dec 2026)', () => {
    render(<Page width="settings" title="Organization" actions={<button>Save</button>} nav={<nav aria-label="Sections" />} bodyClassName="gap-8">Section</Page>);
    expect(frame().getAttribute('data-width')).toBe('settings');
    const [h, pair] = measures();
    expect(h.classList.contains('max-w-[71.5rem]')).toBe(true);
    expect(pair.classList.contains('max-w-[71.5rem]')).toBe(true);
    // the list first, then the one column; side by side from md, the list above the column on a phone
    expect(pair.className).toContain('md:grid-cols-[13rem_minmax(0,1fr)]');
    expect(pair.children[0].getAttribute('data-slot')).toBe('page-nav');
    expect(pair.children[0].querySelector('nav[aria-label=Sections]')).toBeTruthy();
    const column = pair.children[1] as HTMLElement;
    expect(column.getAttribute('data-slot')).toBe('page-column');
    expect(column.textContent).toBe('Section');
    expect(column.className).toContain('gap-8');
  });

  it('a settings page without a list is the reading column alone, centred', () => {
    render(<Page width="settings" title="Super admin">Body</Page>);
    for (const m of measures()) expect(m.classList.contains('max-w-4xl')).toBe(true);
    expect(frame().querySelector('[data-slot=page-nav]')).toBeNull();
  });

  it('a full page’s grid adds columns as it widens: as many 20rem cards as fit, one on a phone', () => {
    expect(PAGE_GRID).toContain('grid-cols-[repeat(auto-fill,minmax(min(20rem,100%),1fr))]');
  });
});
