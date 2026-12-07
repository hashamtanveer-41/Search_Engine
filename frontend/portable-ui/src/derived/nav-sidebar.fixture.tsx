import * as React from 'react';
import { Bell, CalendarDays, FolderKanban, Home, MessageSquare, Plus, Search } from 'lucide-react';
import { defineFixtures } from '../fixture';
import { Button } from '../base/button';
import { Input } from '../base/input';
import { NavSidebar, type NavGroup } from './nav-sidebar';

const GROUPS: NavGroup[] = [{
  items: [
    { id: 'activity', label: 'Activity', icon: Bell, href: '#activity', count: 3 },
    { id: 'chat', label: 'Chat', icon: MessageSquare, href: '#chat' },
    { id: 'projects', label: 'Projects', icon: FolderKanban, href: '#projects' },
    { id: 'calendar', label: 'Calendar', icon: CalendarDays, href: '#calendar' },
    { id: 'home', label: 'Home', icon: Home, href: '#home' },
  ],
}];

const PROJECTS = [
  ['WP', 'Web Project', 'Public'], ['TS', 'Training Session', 'Public'], ['T', 'Thesis', 'Private'],
  ['RA', 'Realtime API Demo', 'Public'], ['P', 'Python', 'Public'], ['ID', 'In-house defence', 'Private'],
] as const;

/** The app's frame: the rail, then the canvas with its projects as tiles (white on the grey canvas). */
function App({ collapsed: start = true }: { collapsed?: boolean }) {
  const [collapsed, setCollapsed] = React.useState(start);
  return (
    <div className="flex h-[560px] overflow-hidden rounded-lg border bg-background">
      <NavSidebar title="Portable UI" groups={GROUPS} current="projects" collapsed={collapsed} onCollapsedChange={setCollapsed}
        onSearch={() => {}} user={{ name: 'Sam Reed', role: 'Admin' }} />
      <main className="min-w-0 flex-1 overflow-y-auto p-5">
        <div className="mb-4 flex items-center gap-3">
          <h1 className="flex-1 text-xl font-semibold tracking-tight">Projects</h1>
          <div className="relative w-64"><Search aria-hidden className="absolute top-2 left-2.5 size-4 text-muted-foreground" /><Input aria-label="Find a project" placeholder="Find a project" className="ps-8" /></div>
          <Button><Plus />New project</Button>
        </div>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">
          {PROJECTS.map(([initials, name, who]) => (
            <li key={name}>
              <a href="#project" className="grid justify-items-center gap-1 rounded-lg border bg-card px-3 pt-5 pb-4 text-center outline-none transition-colors hover:border-input hover:bg-accent ui-focus">
                <span aria-hidden className="mb-2 grid size-12 place-items-center rounded-lg bg-foreground text-[15px] font-semibold text-background">{initials}</span>
                <b className="text-[14px] font-semibold">{name}</b>
                <span className="text-[12.5px] text-muted-foreground">{who}</span>
              </a>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}

export default defineFixtures({
  component: 'derived/nav-sidebar',
  title: 'Nav sidebar',
  frame: { width: 1080, padding: 16 },
  cases: {
    rail: () => <App />,
    full: () => <App collapsed={false} />,
  },
});
