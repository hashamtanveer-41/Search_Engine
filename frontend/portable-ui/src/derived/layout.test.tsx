// The layout widgets rebuilt from the app's kit: what each is for, held by a test.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { TooltipProvider } from '../base/tooltip';
import { DropdownMenuItem } from '../base/dropdown-menu';
import { PageHeader } from './page-header';
import { SettingsNav, SettingsRow, revealInRow } from './settings';
import { Section, SectionAccordion, SectionAccordionItem } from './section';
import { List, ListItem } from './list';
import { DescriptionItem, DescriptionList } from './description-list';
import { isExternal, Link } from './link';
import { Code } from './code';
import { matchRanges, TextHighlight } from './text-highlight';
import { BulkActionBar } from './bulk-action-bar';
import { ContextMenu } from './context-menu';
import { Breadcrumbs, LoadMore, pageWindow, Pagination } from './navigation';

afterEach(cleanup);

describe('PageHeader', () => {
  it('is the page’s h1 with its count, what it is for, and its buttons; 0 is a count', () => {
    render(<PageHeader title="Runs" count={0} info="Every run." actions={<button>New run</button>} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Runs' })).toBeTruthy();
    expect(document.querySelector('[data-slot=page-header-count]')!.textContent).toBe('0');
    expect(screen.getByText('Every run.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'New run' })).toBeTruthy();
  });
  it('draws no h1 when the page has its own', () => {
    render(<PageHeader title="Guide" heading={false} count="" />);
    expect(screen.queryByRole('heading')).toBeNull();
    expect(document.querySelector('[data-slot=page-header-count]')).toBeNull();
  });
});

describe('Settings', () => {
  it('a row is a group named by its title, with its control and what is true now', () => {
    render(<SettingsRow title="Email on failure" description="One per failure." control={<input type="checkbox" aria-label="Email" />} status="On" />);
    const g = screen.getByRole('group', { name: 'Email on failure' });
    expect(within(g).getByRole('checkbox', { name: 'Email' })).toBeTruthy();
    expect(g.querySelector('[data-slot=settings-row-status]')!.textContent).toBe('On');
  });
  it('the nav marks the current group and moves to another', () => {
    const onChange = vi.fn();
    render(<SettingsNav label="Settings" value="a" onChange={onChange} sections={[{ value: 'a', label: 'General' }, { value: 'b', label: 'Danger', destructive: true }]} />);
    expect(screen.getByRole('button', { name: 'General' }).getAttribute('aria-current')).toBe('page');
    // A row is tapped on a phone: 40px at least there.
    expect(screen.getByRole('button', { name: 'General' }).className).toMatch(/phone:min-h-10/);
    fireEvent.click(screen.getByRole('button', { name: 'Danger' }));
    expect(onChange).toHaveBeenCalledWith('b');
  });
});

describe('Section', () => {
  it('is a region named by its h2, with a count and its body', () => {
    render(<Section title="Repositories" count={3}><p>body</p></Section>);
    const region = screen.getByRole('region', { name: /Repositories/ });
    expect(within(region).getByRole('heading', { level: 2 }).textContent).toContain('3');
    expect(within(region).getByText('body')).toBeTruthy();
  });
  it('a list band folds, and says its progress', () => {
    const onCollapsedChange = vi.fn();
    const { rerender } = render(<Section variant="list" title="This week" progress={{ done: 3, total: 8 }} collapsed={false} onCollapsedChange={onCollapsedChange}><p>rows</p></Section>);
    expect(screen.getByText(/3\/8 done/)).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: '3 of 8 done' })).toBeTruthy();
    const fold = screen.getByRole('button', { name: /This week/ });
    expect(fold.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(fold);
    expect(onCollapsedChange).toHaveBeenCalledWith(true);
    rerender(<Section variant="list" title="This week" collapsed onCollapsedChange={onCollapsedChange}><p>rows</p></Section>);
    // kept for the closing spring, but out of reach and unread while folded
    expect(screen.getByText('rows').closest('[inert]')).toBeTruthy();
  });
  it('several bands are an accordion: each folds, and says its count and progress', () => {
    render(
      <SectionAccordion type="single" collapsible defaultValue="today">
        <SectionAccordionItem value="today" title="Today" count={2} progress={{ done: 1, total: 2 }}><p>today rows</p></SectionAccordionItem>
        <SectionAccordionItem value="week" title="This week" count={3}><p>week rows</p></SectionAccordionItem>
      </SectionAccordion>,
    );
    const today = screen.getByRole('button', { name: /Today/ });
    const week = screen.getByRole('button', { name: /This week/ });
    expect(today.getAttribute('aria-expanded')).toBe('true');
    expect(week.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByText('1/2 done')).toBeTruthy();
    fireEvent.click(week);
    expect(week.getAttribute('aria-expanded')).toBe('true');
    expect(today.getAttribute('aria-expanded')).toBe('false');
  });
});

describe('List', () => {
  it('a row is one link or one button, its end outside it; the current one says so', () => {
    const onPress = vi.fn();
    render(<List label="Repos"><ListItem title="web" href="/web" trailing={<button>Copy</button>} /><ListItem title="api" onPress={onPress} selected /></List>);
    const link = screen.getByRole('link', { name: 'web' });
    expect(link.contains(screen.getByRole('button', { name: 'Copy' }))).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'api' }));
    expect(onPress).toHaveBeenCalled();
    expect(screen.getByRole('list', { name: 'Repos' }).querySelector('[aria-current=true]')!.textContent).toContain('api');
  });
});

describe('DescriptionList', () => {
  it('pairs a term with its value, and an empty value is a dash', () => {
    render(<DescriptionList><DescriptionItem term="Branch">main</DescriptionItem><DescriptionItem term="Reviewer" /></DescriptionList>);
    const values = [...document.querySelectorAll('dd')].map((d) => d.textContent);
    expect(values).toEqual(['main', '—']);
  });
});

describe('Link, Code, TextHighlight', () => {
  it('a link to another site says so and opens in a new tab; one on this site does not', () => {
    render(<><Link href="https://github.com/acme">GitHub</Link><Link href="/guide">guide</Link></>);
    const away = screen.getByRole('link', { name: /GitHub/ });
    expect(away.getAttribute('target')).toBe('_blank');
    expect(away.getAttribute('rel')).toContain('noopener');
    expect(away.textContent).toContain('opens in a new tab');
    expect(screen.getByRole('link', { name: 'guide' }).hasAttribute('target')).toBe(false);
    expect(isExternal('/x')).toBe(false);
  });
  it('code is monospace, on a chip unless asked not to be', () => {
    render(<><Code>main</Code><Code chip={false}>npm ci</Code></>);
    expect(screen.getByText('main').className).toContain('bg-muted');
    expect(screen.getByText('npm ci').className).not.toContain('bg-muted');
  });
  it('marks every place a term is found, case aside, merged where they touch', () => {
    expect(matchRanges('Archive the archive', 'arch')).toEqual([[0, 4], [12, 16]]);
    expect(matchRanges('abcdef', ['abc', 'cde'])).toEqual([[0, 5]]);
    render(<TextHighlight text="Fix the archive filter" query="arch fil" />);
    expect([...document.querySelectorAll('mark')].map((m) => m.textContent)).toEqual(['arch', 'fil']);
  });
});

describe('BulkActionBar', () => {
  it('is a toolbar named by its count, with its actions, All N while more match, and a clear', () => {
    const onClear = vi.fn(), onSelectAll = vi.fn(), done = vi.fn();
    render(<TooltipProvider><BulkActionBar count={2} matching={42} onClear={onClear} onSelectAll={onSelectAll} actions={[{ id: 'done', label: 'Mark done', icon: <span />, onPress: done }, { id: 'del', label: 'Delete', icon: <span />, tone: 'danger', onPress: () => undefined }]} /></TooltipProvider>);
    const bar = screen.getByRole('toolbar', { name: '2 selected' });
    fireEvent.click(within(bar).getByRole('button', { name: 'Mark done' }));
    expect(done).toHaveBeenCalled();
    expect(within(bar).getByRole('button', { name: 'Delete' }).getAttribute('data-tone')).toBe('bad');
    fireEvent.click(within(bar).getByRole('button', { name: 'All 42' }));
    expect(onSelectAll).toHaveBeenCalled();
    fireEvent.click(within(bar).getByRole('button', { name: 'Clear the selection' }));
    expect(onClear).toHaveBeenCalled();
  });
  it('is not drawn with nothing chosen', () => {
    const { container } = render(<BulkActionBar count={0} actions={[]} onClear={() => undefined} />);
    expect(container.innerHTML).toBe('');
  });
});

describe('ContextMenu', () => {
  it('opens on a right click and from the keyboard, and not when disabled', async () => {
    render(<ContextMenu label="Run 214" items={<DropdownMenuItem>Open</DropdownMenuItem>}><div tabIndex={0}>Run 214</div></ContextMenu>);
    fireEvent.contextMenu(screen.getByText('Run 214'), { clientX: 20, clientY: 30 });
    expect(await screen.findByRole('menuitem', { name: 'Open' })).toBeTruthy();
    cleanup();
    render(<ContextMenu label="Run 214" items={<DropdownMenuItem>Open</DropdownMenuItem>}><div tabIndex={0}>Run 214</div></ContextMenu>);
    fireEvent.keyDown(screen.getByText('Run 214'), { key: 'F10', shiftKey: true });
    expect(await screen.findByRole('menuitem', { name: 'Open' })).toBeTruthy();
    cleanup();
    render(<ContextMenu disabled label="Run" items={<DropdownMenuItem>Open</DropdownMenuItem>}><div>Run</div></ContextMenu>);
    const e = fireEvent.contextMenu(screen.getByText('Run'));
    expect(e).toBe(true); // the browser's own menu is left alone
  });
  it('opens and closes through the base DropdownMenu with its motion: it grows in, and shrinks out before it goes', async () => {
    render(<ContextMenu label="Run 214" items={<DropdownMenuItem>Open</DropdownMenuItem>}><div tabIndex={0}>Run 214</div></ContextMenu>);
    fireEvent.contextMenu(screen.getByText('Run 214'), { clientX: 20, clientY: 30 });
    const menu = () => document.querySelector<HTMLElement>('[data-slot=dropdown-menu-content]');
    await waitFor(() => expect(menu()).not.toBeNull());
    await waitFor(() => expect(Number(menu()!.style.getPropertyValue('--pop-q'))).toBeGreaterThan(0));
    expect(Number(menu()!.style.getPropertyValue('--pop-q'))).toBeLessThan(1);
    await waitFor(() => expect(menu()!.style.getPropertyValue('--pop-q')).toBe('1.000'), { timeout: 3000 });
    fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Open' }), { key: 'Escape' });
    await waitFor(() => expect(menu()!.dataset.closing).toBe(''));
    expect(menu()!.textContent).toContain('Open');
    await waitFor(() => expect(menu()).toBeNull(), { timeout: 3000 });
    // and again, from where it is pressed next
    fireEvent.contextMenu(screen.getByText('Run 214'), { clientX: 40, clientY: 50 });
    expect(await screen.findByRole('menuitem', { name: 'Open' })).toBeTruthy();
  });
});

describe('Breadcrumbs, Pagination, LoadMore', () => {
  it('links each level up; the last is the page', () => {
    render(<Breadcrumbs crumbs={[{ id: 'a', label: 'Projects', href: '/p' }, { id: 'b', label: 'web' }]} />);
    expect(screen.getByRole('link', { name: 'Projects' }).getAttribute('href')).toBe('/p');
    expect(screen.getByText('web').closest('[aria-current]')!.getAttribute('aria-current')).toBe('page');
  });
  it('shows the first, the last and the pages near this one', () => {
    expect(pageWindow(5, 12)).toEqual([1, null, 4, 5, 6, null, 12]);
    expect(pageWindow(3, 12)).toEqual([1, 2, 3, 4, null, 12]);
    expect(pageWindow(1, 3)).toEqual([1, 2, 3]);
  });
  it('moves page by page, and stops at the ends', () => {
    const onPageChange = vi.fn();
    render(<Pagination label="Runs pages" page={1} pageCount={4} onPageChange={onPageChange} />);
    expect((screen.getByRole('button', { name: 'Previous page' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(onPageChange).toHaveBeenCalledWith(2);
    expect(screen.getByRole('button', { name: 'Page 1' }).getAttribute('aria-current')).toBe('page');
  });
  it('loads more while there is more, and says so while loading', () => {
    const { container, rerender } = render(<LoadMore hasMore loading onLoadMore={() => undefined} />);
    expect(screen.getByRole('button', { name: /Loading/ }).hasAttribute('disabled')).toBe(true);
    rerender(<LoadMore hasMore={false} loading={false} onLoadMore={() => undefined} />);
    expect(container.innerHTML).toBe('');
  });
});

describe('revealInRow', () => {
  const rect = (left: number, right: number) => ({ left, right, top: 0, bottom: 40, width: right - left, height: 40, x: left, y: 0, toJSON() {} }) as DOMRect;
  it('scrolls only the row, sideways, just far enough; a row that does not scroll is left alone', () => {
    const row = document.createElement('ul');
    const item = document.createElement('li');
    const scrollTo = vi.fn();
    Object.assign(row, { scrollTo });
    let width = 600;
    Object.defineProperties(row, { scrollWidth: { get: () => width }, clientWidth: { value: 390 }, scrollLeft: { value: 0, writable: true } });
    row.getBoundingClientRect = () => rect(0, 390);
    item.getBoundingClientRect = () => rect(420, 520);
    revealInRow(row, item);
    expect(scrollTo).toHaveBeenCalledWith({ left: 146 });
    item.getBoundingClientRect = () => rect(40, 120);
    scrollTo.mockClear();
    revealInRow(row, item);
    expect(scrollTo).not.toHaveBeenCalled();
    width = 390;
    item.getBoundingClientRect = () => rect(420, 520);
    revealInRow(row, item);
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
