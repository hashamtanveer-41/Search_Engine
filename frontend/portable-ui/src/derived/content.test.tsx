// The content widgets rebuilt from the app's kit: what each is for, held by a test.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Battery, UsageMeter, usageTone } from './usage-meter';
import { ImageFrame } from './image-frame';
import { AttachmentGallery, fileSize, Lightbox } from './lightbox';
import { levelOf, LogViewer } from './log-viewer';
import { changedSpan, DiffView, parseDiff } from './diff-view';
import { Markdown, safeHref } from './markdown';
import { QRCode } from './qr-code';
import { Calendar } from './calendar';

afterEach(cleanup);

describe('UsageMeter, Battery', () => {
  it('turns warn near the limit and bad at it', () => {
    expect(usageTone(500, 2000)).toBe('ok');
    expect(usageTone(1700, 2000)).toBe('warn');
    expect(usageTone(2000, 2000)).toBe('bad');
  });
  it('says used of the limit, and no limit when there is none', () => {
    const { rerender, container } = render(<UsageMeter label="CI minutes" used={1240} limit={2000} unit="minutes" />);
    expect(container.textContent).toContain('1,240 / 2,000 minutes');
    expect(screen.getByRole('progressbar', { name: 'CI minutes' })).toBeTruthy();
    rerender(<UsageMeter label="Previews" used={48} limit={null} unit="previews" />);
    expect(container.textContent).toContain('No limit on this plan');
    expect(screen.queryByRole('progressbar')).toBeNull();
  });
  it('a battery says its charge, low in warn and bad', () => {
    const { rerender } = render(<Battery percent={6} />);
    expect(screen.getByRole('img', { name: 'Battery 6%' }).getAttribute('data-tone')).toBe('bad');
    rerender(<Battery percent={40} charging />);
    expect(screen.getByRole('img', { name: 'Battery 40%, charging' })).toBeTruthy();
    rerender(<Battery percent={null} />);
    expect(screen.queryByRole('img')).toBeNull();
  });
});

describe('ImageFrame', () => {
  it('toggles its actual size, and says No preview when it fails', () => {
    const onZoomChange = vi.fn();
    render(<ImageFrame src="a.png" alt="Board" zoomable onZoomChange={onZoomChange} />);
    fireEvent.keyDown(screen.getByRole('button', { name: /Board/ }), { key: 'Enter' });
    expect(onZoomChange).toHaveBeenCalledWith(true);
    fireEvent.error(screen.getByRole('button', { name: /Board/ }));
    expect(screen.getByText('No preview')).toBeTruthy();
  });
});

describe('Lightbox, AttachmentGallery', () => {
  const items = [{ name: 'a.png', kind: 'image', url: 'a.png' }, { name: 'notes.pdf', kind: 'pdf', url: 'n.pdf', size: 1_240_000 }, { name: 'up.zip' }];
  it('writes sizes the way people read them', () => {
    expect(fileSize(840)).toBe('840 B');
    expect(fileSize(1_240_000)).toBe('1.2 MB');
    expect(fileSize(123_400_000)).toBe('123 MB');
  });
  it('a tile opens the viewer on it, which moves with the arrows', async () => {
    render(<AttachmentGallery items={items} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open notes.pdf' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('2 of 3')).toBeTruthy();
    fireEvent.keyDown(dialog, { key: 'ArrowRight' });
    expect(within(dialog).getByText('Still uploading…')).toBeTruthy();
    expect(within(dialog).queryByRole('link', { name: 'Download' })).toBeNull();
  });
  it('is closed with no item', () => {
    render(<Lightbox items={items} index={null} onIndexChange={() => undefined} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('LogViewer', () => {
  it('reads a line’s level from its words', () => {
    expect(levelOf('ERROR: could not resolve')).toBe('error');
    expect(levelOf('npm WARN deprecated')).toBe('warn');
    expect(levelOf('added 812 packages')).toBeUndefined();
  });
  it('is a log, a row a line, each with its level', () => {
    render(<LogViewer label="Build log" text={'one\nERROR two\nthree'} />);
    const log = screen.getByRole('log', { name: 'Build log' });
    const rows = log.querySelectorAll(':scope > div');
    expect(rows.length).toBe(3);
    expect(rows[1].getAttribute('data-level')).toBe('error');
  });
  it('offers Jump to latest once the reader scrolls up, and follows again from it', () => {
    const onFollowChange = vi.fn();
    render(<LogViewer label="Log" text={'a\nb'} onFollowChange={onFollowChange} />);
    const log = screen.getByRole('log');
    Object.defineProperties(log, { scrollHeight: { value: 1000, configurable: true }, clientHeight: { value: 200, configurable: true } });
    log.scrollTop = 100;
    fireEvent.scroll(log);
    expect(onFollowChange).toHaveBeenLastCalledWith(false);
    fireEvent.click(screen.getByRole('button', { name: 'Jump to latest' }));
    expect(onFollowChange).toHaveBeenLastCalledWith(true);
  });
});

const DIFF = `diff --git a/a.ts b/a.ts
--- a/a.ts
+++ b/a.ts
@@ -1,8 +1,8 @@
 one
 two
 three
 four
 five
 six
-let x = 1;
+let x = 2;`;

describe('DiffView', () => {
  it('reads files and numbers each line on both sides', () => {
    const [f] = parseDiff(DIFF);
    expect(f.path).toBe('a.ts');
    expect([f.added, f.removed]).toEqual([1, 1]);
    expect(f.lines.at(-2)).toEqual({ type: 'del', old: 7, new: null, text: 'let x = 1;' });
    expect(f.lines.at(-1)).toEqual({ type: 'add', old: null, new: 7, text: 'let x = 2;' });
  });
  it('finds the words that changed', () => {
    expect(changedSpan('let x = 1;', 'let x = 2;')).toEqual([[8, 9], [8, 9]]);
  });
  it('folds a long run of unchanged lines, and Show opens it', () => {
    render(<DiffView diff={DIFF} contextLines={1} />);
    fireEvent.click(screen.getByRole('button', { name: 'Show 5 unchanged lines' }));
    expect(screen.getByText('one')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /unchanged/ })).toBeNull();
  });
  it('lays the old beside the new when split', () => {
    const { container } = render(<DiffView diff={DIFF} layout="split" />);
    const last = [...container.querySelectorAll('tr')].at(-1)!;
    expect(last.textContent).toContain('let x = 1;');
    expect(last.textContent).toContain('let x = 2;');
  });
});

describe('Markdown', () => {
  it('draws headings, emphasis, code, lists, quotes and tables in the kit’s type', () => {
    render(<Markdown variant="doc" source={'# Title\n\nA **bold** and *it* `code`.\n\n- one\n  - two\n- [x] done\n\n> said\n\n| a | b |\n| - | -: |\n| 1 | 2 |'} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Title' })).toBeTruthy();
    expect(screen.getByText('bold').tagName).toBe('STRONG');
    expect(screen.getByText('it').tagName).toBe('EM');
    expect(screen.getByText('code').getAttribute('data-slot')).toBe('code');
    expect(screen.getAllByRole('list').length).toBe(2);
    expect((screen.getByRole('checkbox', { name: 'Done' }) as HTMLInputElement).checked).toBe(true);
    expect(screen.getByRole('table')).toBeTruthy();
    expect(document.querySelector('blockquote')!.textContent).toBe('said');
  });
  it('shows HTML as text and leads nowhere unsafe', () => {
    const { container } = render(<Markdown source={'<b>hi</b> [x](javascript:alert(1)) [y](https://a.b)'} />);
    expect(container.querySelector('b')).toBeNull();
    expect(container.textContent).toContain('<b>hi</b>');
    expect(screen.queryByRole('link', { name: 'x' })).toBeNull();
    expect(screen.getByRole('link', { name: /y/ }).getAttribute('href')).toBe('https://a.b');
    expect(safeHref('data:text/html,x')).toBeNull();
  });
  it('keeps a message’s line breaks, and keeps chat headings small', () => {
    const { container } = render(<Markdown source={'# Big\nline one\nline two'} />);
    expect(screen.getByRole('heading', { level: 2 })).toBeTruthy();
    expect(container.querySelectorAll('br').length).toBe(1);
  });
});

describe('QRCode', () => {
  it('draws what the encoder gives, named by what it opens', async () => {
    render(<QRCode value="x" label="Opens the preview" encode={() => [[true, false], [false, true]]} />);
    const img = screen.getByRole('img', { name: 'Opens the preview' });
    await act(async () => {});
    expect(img.querySelector('path')!.getAttribute('d')).toBe('M4 4h1v1h-1zM5 5h1v1h-1z');
  });
});

describe('Calendar', () => {
  const events = [1, 2, 3, 4].map((n) => ({ key: `e${n}`, date: '2026-11-10', time: `0${n}:00`, title: `Run ${n}`, tone: 'ok' as const }));
  it('lays the month out from Monday and says how many more a day has', () => {
    const onSelectDay = vi.fn();
    render(<Calendar label="Schedule" anchor="2026-11-01" events={events} onSelectDay={onSelectDay} locale="en-GB" />);
    expect(screen.getAllByRole('columnheader')[0].textContent).toBe('Mon');
    expect(screen.getByRole('button', { name: '01:00 Run 1' })).toBeTruthy();
    // past what fits, the day opens in a popover with all of it; the day's number chooses the day
    fireEvent.click(screen.getByRole('button', { name: '+2 more' }));
    expect(screen.getAllByRole('button', { name: '04:00 Run 4' }).length).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: 'Tuesday 10 November' }));
    expect(onSelectDay).toHaveBeenCalledWith('2026-11-10');
    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByRole('region', { name: 'Schedule, December 2026' })).toBeTruthy();
  });
  it('as an agenda lists only the days that have events', () => {
    render(<Calendar label="Schedule" scale="agenda" anchor="2026-11-01" events={events} locale="en-GB" />);
    expect(screen.getAllByRole('listitem').length).toBe(1);
  });
  it('is always six weeks, so every month is the same height, and goes up to months and years by its title', () => {
    render(<Calendar label="Schedule" anchor="2026-02-01" events={[]} locale="en-GB" />);
    expect(document.querySelectorAll('[data-slot=calendar] [role=gridcell]').length).toBe(42);
    fireEvent.click(screen.getByRole('button', { name: /February 2026: choose a month/ }));
    expect(document.querySelector('[data-slot=calendar]')!.getAttribute('data-level')).toBe('months');
    fireEvent.click(screen.getByRole('button', { name: /2026: choose a year/ }));
    fireEvent.click(screen.getByRole('button', { name: '2027' }));
    expect(document.querySelector('[data-slot=calendar]')!.getAttribute('data-level')).toBe('months');
    fireEvent.click(screen.getByRole('button', { name: /Jun/ }));
    expect(screen.getByRole('region', { name: 'Schedule, June 2027' })).toBeTruthy();
    expect(document.querySelectorAll('[data-slot=calendar] [role=gridcell]').length).toBe(42);
  });
  it('on a phone, a day pressed lists its events in full under the month, and the month tiles carry their events', () => {
    render(<Calendar label="Schedule" anchor="2026-02-01" locale="en-GB" events={[
      { key: 'a', date: '2026-02-10', time: '07:00', title: 'Site audit', tone: 'ok' },
      { key: 'b', date: '2026-02-10', time: '09:30', title: 'Nightly build', tone: 'info' },
    ]} />);
    const day = () => document.querySelector('[data-slot=calendar-day]')!;
    fireEvent.click(screen.getByRole('button', { name: /10 February/ }));
    expect(day().textContent).toContain('Site audit');
    expect(day().textContent).toContain('Nightly build');
    expect(document.querySelectorAll('[data-slot=calendar-chip]').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /February 2026: choose a month/ }));
    expect(screen.getByRole('button', { name: 'February, 2 events' })).toBeTruthy();
  });
  it("Today goes to today's month and chooses today, and is off while that is shown; a phone's rows have room for an event and +N", () => {
    const onSelectDay = vi.fn();
    render(<Calendar label="Schedule" anchor="2026-11-01" today="2026-11-10" events={events} onSelectDay={onSelectDay} locale="en-GB" />);
    const today = screen.getByRole('button', { name: 'Today' }) as HTMLButtonElement;
    expect(today.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(today.disabled).toBe(false);
    fireEvent.click(today);
    expect(screen.getByRole('region', { name: 'Schedule, November 2026' })).toBeTruthy();
    expect(onSelectDay).toHaveBeenLastCalledWith('2026-11-10');
    expect(today.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Wednesday 11 November' }));
    expect(today.disabled).toBe(false);
    expect(document.querySelector('[data-slot=calendar-body]')!.className).toContain('6*3.75rem');
  });
  it('switches between month and agenda in its header', () => {
    render(<Calendar label="Schedule" anchor="2026-11-01" events={events} locale="en-GB" />);
    fireEvent.click(screen.getByRole('radio', { name: 'Agenda' }));
    expect(document.querySelector('[data-slot=calendar]')!.getAttribute('data-scale')).toBe('agenda');
  });
});
