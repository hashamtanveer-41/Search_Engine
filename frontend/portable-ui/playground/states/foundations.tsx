// The States view's pages for round 2's shared widgets: the one card in each variant and the Entry, every case a real use of them
// (2 Dec 2026: "make a proper derived card widget and reuse it everywhere else"; "not a card, can be opened… a new derived
// widget").
import * as React from 'react';
import { BookOpen, Bot, FileText, GitPullRequest, KeyRound, Play, Server, Smartphone } from 'lucide-react';
import { Button } from '../../src/base/button';
import { DropdownMenuItem } from '../../src/base/dropdown-menu';
import { ItemCard } from '../../src/derived/card';
import { Entry, EntryList } from '../../src/derived/entry';
import { List, ListItem } from '../../src/derived/list';
import { StateWord } from '../../src/chat/state-word';
import { type Matrix, tablesPage } from '../matrix';
import type { PageEntry } from '../Pages';

const tables = (...ms: Matrix[]) => tablesPage(ms);
const noop = () => undefined;
const menu = <><DropdownMenuItem>Settings</DropdownMenuItem><DropdownMenuItem variant="destructive">Archive</DropdownMenuItem></>;

const CARD_CASES = ['Everything', 'Title alone', 'No icon', 'Unread', 'Failed', 'Pressed as a whole'] as const;

function cardCase(c: string, variant: 'card' | 'header' | 'alert') {
  const wrap = (n: React.ReactNode) => <div className="w-80 max-w-full">{n}</div>;
  switch (c) {
    case 'Title alone': return wrap(<ItemCard variant={variant} title="Planner" />);
    case 'No icon': return wrap(<ItemCard variant={variant} title="main → release/0.5" subtitle="Release branch" meta="Protected" menu={menu} />);
    case 'Unread': return wrap(<ItemCard variant={variant} unread icon={<FileText />} title="Storage break-even: a week of numbers" subtitle="The week's disk and restore times." meta="Murillo · 2 h ago" />);
    case 'Failed': return wrap(
      <ItemCard variant={variant} icon={<Server />} title="Nightly backup" status={<StateWord tone="bad">Failed</StateWord>} reason="Its box ran out of disk."
        meta="07:00 · 3 days in a row" menu={menu} footer={<Button size="sm" variant="outline">Run now</Button>} />);
    case 'Pressed as a whole': return wrap(
      <ItemCard variant={variant} onPress={noop} icon={<BookOpen />} title="Docs on xtmd 0.4.0" subtitle="What happens to every stored doc."
        status={<StateWord tone="info">Shared with the app</StateWord>} meta="Murillo · 3 days ago" actions={<Button size="icon-xs" variant="ghost" aria-label="Copy link"><KeyRound /></Button>} />);
    default: return wrap(
      <ItemCard variant={variant} icon={<Bot />} title="Planner" status={<StateWord tone="ok">Up</StateWord>} subtitle="atlas · 3 repos" menu={menu}
        meta="3 workspaces · 2 h ago" footer={<><Button size="sm">Open</Button><Button size="sm" variant="outline">Deploy</Button></>}>
        <p className="text-muted-foreground">Two previews running, the last merged 3 h ago.</p>
      </ItemCard>);
  }
}

export const FOUNDATION_STATES: PageEntry[] = [
  {
    id: 'item-card', title: 'Card: variants', group: 'Derived', wide: true,
    Page: tables(
      { title: 'Card (framed)', align: 'start', columns: CARD_CASES, rows: [{ name: 'Card', cell: (c) => cardCase(c, 'card') }] },
      { title: 'Header (a band over its body)', align: 'start', columns: CARD_CASES, rows: [{ name: 'Header', cell: (c) => cardCase(c, 'header') }] },
      { title: 'Alert (a tone’s fill)', align: 'start', columns: ['Made', 'Needs you', 'Failed'], rows: [{ name: 'Alert', cell: (c) => (
        <div className="w-80 max-w-full">
          <ItemCard variant="alert" tint={c === 'Made' ? 'ok' : c === 'Needs you' ? 'warn' : 'bad'} icon={<KeyRound />}
            title={c === 'Made' ? 'Key made' : c === 'Needs you' ? 'Waiting for approval' : 'Could not make the key'}
            subtitle={c === 'Made' ? 'Copy it now: it is shown once.' : c === 'Needs you' ? 'omen-16 asks to run a build.' : 'The provider refused it.'}
            footer={c === 'Needs you' ? <><Button size="sm">Approve</Button><Button size="sm" variant="outline">Reject</Button></> : <Button size="sm" variant="outline">{c === 'Made' ? 'Copy' : 'Try again'}</Button>} />
        </div>
      ) }] },
      { title: 'Device and person (the icon slot takes any element)', align: 'start', columns: ['Phone', 'Person'], rows: [{ name: 'Card', cell: (c) => (
        <div className="w-80 max-w-full">
          {c === 'Phone'
            ? <ItemCard icon={<span className="grid size-9 place-items-center rounded-lg bg-muted"><Smartphone className="size-5" /></span>} title="Pixel 8" status={<StateWord tone="ok">Free</StateWord>} subtitle="Android 15 · Lent by Murillo" menu={menu} footer={<Button size="sm" variant="outline">Install a build</Button>} />
            : <ItemCard icon={<span className="grid size-9 place-items-center rounded-full bg-info-soft text-sm font-semibold text-info">AL</span>} title="Ana Lind" subtitle="ana@example.com" status={<StateWord tone="neutral">Member</StateWord>} menu={menu} />}
        </div>
      ) }] },
      { title: 'Row (a List’s row: ListItem)', align: 'start', columns: ['Rows'], rows: [{ name: 'List', cell: () => (
        <List label="Runs" className="w-[28rem] max-w-full rounded-xl border bg-card">
          <ListItem leading={<Play className="size-4" />} title="Daily report" description="07:00 · Completed" trailing="2 min" onPress={noop} />
          <ListItem unread leading={<FileText className="size-4" />} title="Storage break-even: a week of numbers" description="Murillo · 2 h ago" onPress={noop} />
          <ListItem selected leading={<Bot className="size-4" />} title="Scout" description="Level 1 of 5 · Finds the files" />
          <ListItem title="No icon: no empty column" description="Iconless row" trailing={<Button size="xs" variant="outline">Open</Button>} />
        </List>
      ) }] },
    ),
  },
  {
    id: 'entry', title: 'Entry', group: 'Derived', wide: true,
    Page: tables(
      { title: 'Entry (opens in place)', align: 'start', columns: ['Closed', 'Open, with a bar', 'One open at a time', 'Compact, unread'], rows: [{ name: 'List', cell: (c) => (
        <div className="w-[30rem] max-w-full">
          {c === 'Closed' ? (
            <EntryList label="Merge requests">
              <Entry icon={<GitPullRequest />} title="Docs built ahead" status={<StateWord tone="ok">Checks passed</StateWord>} subtitle="feature/docs → main · Murillo · 2 h ago" menu={menu}>
                <p className="text-sm">Twelve files changed.</p>
              </Entry>
              <Entry edge="bad" icon={<GitPullRequest />} title="Select hangs from its field" status={<StateWord tone="bad">1 check failed</StateWord>} subtitle="atlas/ui → main">
                <p className="text-sm">The e2e check timed out.</p>
              </Entry>
            </EntryList>
          ) : c === 'Open, with a bar' ? (
            <EntryList label="Merge requests">
              <Entry defaultOpen icon={<GitPullRequest />} title="Docs built ahead" status={<StateWord tone="ok">Checks passed</StateWord>} subtitle="feature/docs → main"
                bar={<div className="flex gap-2"><Button size="sm">Merge</Button><Button size="sm" variant="outline">Request changes</Button></div>}>
                <p className="text-sm">Tests: 87 passed. Recording: 1 min 20 s. Preview #119 up.</p>
                <p className="text-sm text-muted-foreground">The body lines up under the title, and takes the full width on a phone.</p>
              </Entry>
            </EntryList>
          ) : c === 'One open at a time' ? (
            <EntryList label="Runs" single defaultValue="b">
              <Entry value="a" title="Run 58" status={<StateWord tone="info">Running</StateWord>} subtitle="acme/app · now"><p className="text-sm">Step 3 of 12.</p></Entry>
              <Entry value="b" title="Run 57" status={<StateWord tone="ok">Passed</StateWord>} subtitle="acme/app · 3 min ago"><p className="text-sm">All 12 steps passed.</p></Entry>
              <Entry value="c" title="Run 56" status={<StateWord tone="bad">Failed</StateWord>} subtitle="acme/app · 1 h ago"><p className="text-sm">Step 7 failed: lint.</p></Entry>
            </EntryList>
          ) : (
            <EntryList label="Notifications">
              <Entry size="compact" unread icon={<Bot />} title="Planner asks a question" subtitle="2 min ago"><p className="text-sm">Which database?</p></Entry>
              <Entry size="compact" icon={<Play />} title="Daily report finished" subtitle="1 h ago"><p className="text-sm">Nothing new.</p></Entry>
            </EntryList>
          )}
        </div>
      ) }] },
    ),
  },
];
