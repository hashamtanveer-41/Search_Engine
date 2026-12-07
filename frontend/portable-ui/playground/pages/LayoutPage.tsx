// Layout: the parts a page is put together with: its header, sections, settings, lists, facts,
// links and code in text, a search's matches, a bar for what is chosen, a right-click menu, and the
// ways back and between pages.
import { Keys } from '../../src/keys';
import * as React from 'react';
import { Archive, Check, FileText, FolderGit2, Plus, Tag, Trash2 } from 'lucide-react';
import { Button } from '../../src/base/button';
import { Switch } from '../../src/base/switch';
import { Checkbox } from '../../src/base/checkbox';
import { DropdownMenuItem, DropdownMenuSeparator, DropdownMenuShortcut } from '../../src/base/dropdown-menu';
import { PageHeader } from '../../src/derived/page-header';
import { SettingsHeader, SettingsNav, SettingsRow } from '../../src/derived/settings';
import { Section, SectionAccordion, SectionAccordionItem } from '../../src/derived/section';
import { PageSwitch } from '../../src/derived/page-switch';
import { List, ListItem } from '../../src/derived/list';
import { DescriptionItem, DescriptionList } from '../../src/derived/description-list';
import { Link } from '../../src/derived/link';
import { Code } from '../../src/derived/code';
import { BulkActionBar } from '../../src/derived/bulk-action-bar';
import { ContextMenu } from '../../src/derived/context-menu';
import { BackButton, Breadcrumbs, LoadMore, Pagination } from '../../src/derived/navigation';
import { StatusDot } from '../../src/derived/status-dot';
import { Timestamp } from '../../src/derived/timestamp';
import { Chip } from '../../src/base/chip';
import { CopyButton } from '../../src/derived/copy-button';
import { SearchMenu } from '../../src/derived/search-menu';
import { notify } from '../../src/derived/notify';
import { Row, Section as Demo } from '../parts';

const TASKS = ['Ship the archive', 'Draw the run board', 'Archive old runs', 'Write the release notes', 'Fix the archive filter'];

export function LayoutPage() {
  const [tab, setTab] = React.useState<'general' | 'access' | 'danger'>('general');
  const [shut, setShut] = React.useState(false);
  const [chosen, setChosen] = React.useState<Set<number>>(new Set([0, 2]));
  const [q, setQ] = React.useState('arch');
  const [page, setPage] = React.useState(4);
  const [more, setMore] = React.useState(false);
  const toggle = (i: number) => setChosen((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  return (
    <>
      <Demo title="Page header, back, breadcrumbs" layer="derived">
        <div className="grid gap-4">
          <div className="flex flex-wrap items-center gap-2"><BackButton label="Back to projects" fallbackTo="?page=layout" /><Breadcrumbs crumbs={[{ id: 'o', label: 'example', href: '#' }, { id: 'p', label: 'Projects', href: '#' }, { id: 'w', label: 'web', icon: <FolderGit2 /> }]} /></div>
          <PageHeader title="Runs" count="22 waiting" info="Every scheduled run, newest first. A failed one stays here until someone looks at it." actions={<><Button size="sm" variant="outline">Filters</Button><Button size="sm"><Plus />New run</Button></>} />
        </div>
      </Demo>

      <Demo title="Sections" layer="derived">
        <div className="grid gap-5">
          <Section title="Repositories" count={3} description="Where this project's code lives." actions={<Button size="sm" variant="outline"><Plus />Add</Button>}>
            <List label="Repositories" className="rounded-lg border bg-card">
              <ListItem leading={<FolderGit2 className="size-4 text-muted-foreground" />} title="acme/web" description="main · pushed 3 min ago" trailing={<Chip tone="ok" size="sm">Deployed</Chip>} href="#" />
              <ListItem leading={<FolderGit2 className="size-4 text-muted-foreground" />} title="acme/api" description="main" trailing={<CopyButton text="git clone acme/api" iconOnly label="Copy clone command" variant="ghost" />} />
            </List>
          </Section>
          <Section variant="list" title="This week" count={5} meta="created 3d ago" progress={{ done: 3, total: 8 }} collapsed={shut} onCollapsedChange={setShut}>
            <List density="compact">
              <ListItem leading={<StatusDot tone="ok" decorative />} title="Ship the archive" trailing={<Timestamp value={Date.now() - 3 * 3_600_000} />} selected />
              <ListItem leading={<StatusDot tone="info" working decorative />} title="Draw the run board" description="Lena" unread onPress={() => undefined} />
              <ListItem leading={<StatusDot tone="neutral" decorative />} title="Write the release notes" disabled />
            </List>
          </Section>
          <SectionAccordion type="multiple" defaultValue={['today']}>
            <SectionAccordionItem value="today" title="Today" count={2} progress={{ done: 1, total: 2 }}>
              <List density="compact">
                <ListItem leading={<StatusDot tone="ok" decorative />} title="Ship the archive" trailing={<Timestamp value={Date.now() - 3 * 3_600_000} />} />
                <ListItem leading={<StatusDot tone="info" working decorative />} title="Draw the run board" description="Lena" onPress={() => undefined} />
              </List>
            </SectionAccordionItem>
            <SectionAccordionItem value="week" title="This week" count={3} meta="created 3d ago" progress={{ done: 2, total: 6 }}>
              <List density="compact">
                <ListItem leading={<StatusDot tone="neutral" decorative />} title="Write the release notes" />
                <ListItem leading={<StatusDot tone="neutral" decorative />} title="Record the video" />
              </List>
            </SectionAccordionItem>
            <SectionAccordionItem value="later" title="Later" count={4}>
              <List density="compact"><ListItem leading={<StatusDot tone="neutral" decorative />} title="Move the docs to xtmd 0.4" /></List>
            </SectionAccordionItem>
          </SectionAccordion>
        </div>
      </Demo>

      <Demo title="Settings" layer="derived">
        <div className="grid gap-6 md:grid-cols-[10rem_1fr]">
          <SettingsNav<'general' | 'access' | 'danger'> label="Project settings" value={tab} onChange={setTab} sections={[{ value: 'general', label: 'General' }, { value: 'access', label: 'Access' }, { value: 'danger', label: 'Danger zone', destructive: true }]} />
          <PageSwitch value={tab}>
            <SettingsHeader title={tab === 'danger' ? 'Danger zone' : tab === 'access' ? 'Access' : 'General'} blurb={tab === 'danger' ? 'These can’t be undone.' : 'How this project behaves for everyone in it.'} tone={tab === 'danger' ? 'danger' : 'default'} />
            {tab === 'danger'
              ? <SettingsRow title="Delete this project" description="Its runs, previews and docs go with it." control={<Button size="sm" variant="destructive"><Trash2 />Delete</Button>} />
              : <>
                  <SettingsRow title="Email me when a run fails" description="One email per failure, never a digest." control={<Switch aria-label="Email on failure" defaultChecked />} status={<StatusDot tone="ok">On for 3 people</StatusDot>} />
                  <SettingsRow title="Preview address" description="Where each preview of this project opens." control={<Button size="sm" variant="outline">Change</Button>}>
                    <div className="flex items-center gap-2 rounded-md border bg-muted px-3 py-1.5 font-mono text-[12.5px]">web.preview.example.com<CopyButton text="web.preview.example.com" iconOnly variant="ghost" size="icon-xs" className="ms-auto" /></div>
                  </SettingsRow>
                </>}
          </PageSwitch>
        </div>
      </Demo>

      <Demo title="Facts" layer="derived">
        <div className="grid gap-5">
          <DescriptionList>
            <DescriptionItem term="Branch"><Code>feature/docs</Code></DescriptionItem>
            <DescriptionItem term="Created"><Timestamp value="2026-11-03T10:00:00Z" format="date" /></DescriptionItem>
            <DescriptionItem term="Reviewer" />
          </DescriptionList>
          <DescriptionList layout="grid" columns={4}>
            <DescriptionItem term="Runs">1,204</DescriptionItem><DescriptionItem term="Failed">12</DescriptionItem><DescriptionItem term="Median">4 min</DescriptionItem><DescriptionItem term="Cost">$18.40</DescriptionItem>
          </DescriptionList>
          <DescriptionList bordered termWidth={140}>
            <DescriptionItem term="Install"><Code chip={false}>npm ci</Code></DescriptionItem>
            <DescriptionItem term="Start"><Code chip={false}>npm run dev -- --port 3000</Code></DescriptionItem>
          </DescriptionList>
        </div>
      </Demo>

      <Demo title="Text: links, code; search" layer="derived">
        <p className="text-sm leading-relaxed">Read the <Link href="#">guide to runs</Link> before pushing to <Code>main</Code>; the code is on <Link href="https://github.com/acme/web">GitHub</Link>.</p>
        <div className="mt-4 grid max-w-md gap-2">
          <SearchMenu label="Find a task" value={q} onValueChange={setQ} onPick={(t) => notify({ title: `Opened “${t.label}”` })}
            items={TASKS.map((t) => ({ id: t, label: t, icon: <FileText /> }))} />
        </div>
      </Demo>

      <Demo title="Chosen rows, right-click" layer="derived">
        <List className="rounded-lg border bg-card">
          {TASKS.map((t, i) => (
            <ContextMenu key={t} label={t} items={<><DropdownMenuItem onSelect={() => notify({ title: `Opened “${t}”` })}>Open<DropdownMenuShortcut><Keys combo="Enter" /></DropdownMenuShortcut></DropdownMenuItem><DropdownMenuItem>Rename</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem variant="destructive"><Trash2 />Delete</DropdownMenuItem></>}>
              <ListItem tabIndex={0} leading={<Checkbox aria-label={`Choose ${t}`} checked={chosen.has(i)} onCheckedChange={() => toggle(i)} />} title={t} description={<><span className="phone:hidden pointer-coarse:hidden"><Keys combo="RightClick" /> or <Keys combo="Shift+F10" /></span><span className="hidden phone:inline pointer-coarse:inline">Long-press</span> for its menu</>} selected={chosen.has(i)} />
            </ContextMenu>
          ))}
        </List>
        <div className="mt-3 flex justify-center">
          <BulkActionBar count={chosen.size} matching={42} onSelectAll={() => setChosen(new Set(TASKS.map((_, i) => i)))} onClear={() => setChosen(new Set())}
            actions={[{ id: 'done', label: 'Mark done', icon: <Check />, onPress: () => notify({ tone: 'success', title: `${chosen.size} done` }) }, { id: 'tag', label: 'Label', icon: <Tag />, onPress: () => undefined }, { id: 'archive', label: 'Archive', icon: <Archive />, onPress: () => undefined }, { id: 'delete', label: 'Delete', icon: <Trash2 />, tone: 'danger', onPress: () => setChosen(new Set()) }]} />
        </div>
      </Demo>

      <Demo title="Pages" layer="derived">
        <Row label="Pagination"><Pagination label="Runs pages" page={page} pageCount={12} onPageChange={setPage} /></Row>
        <Row label="Load more"><LoadMore hasMore loading={more} onLoadMore={() => { setMore(true); setTimeout(() => setMore(false), 1200); }} /></Row>
      </Demo>
    </>
  );
}
