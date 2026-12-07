// Waiting on a server: a menu, a dropdown and a combobox, each the plain widget, composed with derived
// Loading, LoadingStrip and useServerList. Each opens on the click as it always does. With nothing to
// show yet, it expands below its first row (the dropdown's placeholder or choice, on its trigger) with a
// Loading row, and the items take that row's place when they come. With items already there (cache on),
// it shows them at once and a strip along its top while it asks again. The delay is yours, and the cache.
import * as React from 'react';
import { Users } from 'lucide-react';
import { Button } from '../src/base/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '../src/base/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from '../src/base/select';
import { Switch } from '../src/base/switch';
import { Combobox } from '../src/derived/combobox';
import { Loading, LoadingStrip } from '../src/derived/loading';
import { ChoiceRow, ChoiceRowItem } from '../src/base/choice-row';
import { useServerList } from '../src/derived/use-server-list';

const TEAMS = ['Web Project', 'Training Session', 'Thesis', 'Realtime API Demo', 'Python'];
const CLASSES: [string, string][] = [['demo', 'DEMO 100 · Fall 2026'], ['math', 'MATH 232 · Fall 2026'], ['cs', 'CS 101 · Fall 2026']];
const PEOPLE = ['Ada Lovelace', 'Alan Turing', 'Grace Hopper', 'Katherine Johnson', 'Margaret Hamilton', 'Radia Perlman'];

const server = <T,>(answer: T, ms: number) => new Promise<T>((ok) => setTimeout(() => ok(answer), ms));

function ServerDemo() {
  const [delay, setDelay] = React.useState('900');
  const ms = Number(delay);
  const [cache, setCache] = React.useState(true);

  const [menuOpen, setMenuOpen] = React.useState(false);
  const teams = useServerList(menuOpen, () => server(TEAMS, ms), { cache });

  const [selectOpen, setSelectOpen] = React.useState(false);
  const [chosen, setChosen] = React.useState('');
  const classes = useServerList(selectOpen, () => server(CLASSES, ms), { cache });

  const [who, setWho] = React.useState('');
  const [people, setPeople] = React.useState<string[]>([]);
  const [finding, setFinding] = React.useState(false);
  const question = React.useRef(0);
  const find = (text: string) => {
    setWho(text);
    const asked = ++question.current;
    setFinding(true);
    void server(PEOPLE.filter((p) => p.toLowerCase().includes(text.trim().toLowerCase())), ms).then((found) => {
      if (asked !== question.current) return;
      setPeople(found);
      setFinding(false);
    });
  };

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3 text-[13px] text-muted-foreground">
        The server answers in
        <ChoiceRow value={delay} onValueChange={(v) => v && setDelay(v)} aria-label="How long the server takes" size="sm">
          <ChoiceRowItem value="0">at once</ChoiceRowItem>
          <ChoiceRowItem value="400">0.4 s</ChoiceRowItem>
          <ChoiceRowItem value="900">0.9 s</ChoiceRowItem>
          <ChoiceRowItem value="2000">2 s</ChoiceRowItem>
        </ChoiceRow>
        <label className="ml-2 flex items-center gap-2">
          <Switch checked={cache} onCheckedChange={setCache} aria-label="Keep the last answer (cache)" />
          Cache
        </label>
      </div>
      <div className="flex flex-wrap items-start gap-3">
        <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
          <DropdownMenuTrigger asChild><Button variant="outline"><Users />Move to team</Button></DropdownMenuTrigger>
          <DropdownMenuContent className="relative w-56">
            <LoadingStrip when={!!teams.items && teams.loading} label="Updating teams" />
            <DropdownMenuLabel>Teams</DropdownMenuLabel>
            {teams.items?.map((t) => <DropdownMenuItem key={t}>{t}</DropdownMenuItem>)}
            <Loading when={!teams.items && teams.loading} label="Loading teams…" />
          </DropdownMenuContent>
        </DropdownMenu>

        <Select value={chosen} onValueChange={setChosen} open={selectOpen} onOpenChange={setSelectOpen}>
          <SelectTrigger width="lg" aria-label="Class"><SelectValue placeholder="Choose a class" /></SelectTrigger>
          <SelectContent>
            <LoadingStrip when={!!classes.items && classes.loading} label="Updating classes" />
            {/* the list draws its placeholder as the first row, on the trigger, until a class is chosen */}
            {classes.items?.map(([v, label]) => <SelectItem key={v} value={v}>{label}</SelectItem>) ??
              // nothing kept: what is chosen, on the trigger
              (chosen && <SelectItem value={chosen}>{CLASSES.find(([v]) => v === chosen)?.[1]}</SelectItem>)}
            {!classes.items && classes.loading && <><SelectSeparator /><Loading when label="Loading classes…" /></>}
          </SelectContent>
        </Select>

        <Combobox className="w-64" aria-label="Find a person" placeholder="Find a person" value={who} onValueChange={find}
          options={people} keepOpen={finding} busy={finding && people.length > 0} onChoose={(p) => setWho(p)}
          onFocus={() => { if (!people.length && !finding) find(who); }}
          emptyText={<Loading when={finding} label="Finding people…"><div className="flex h-full items-center px-2">Nobody by that name</div></Loading>} />
      </div>
    </div>
  );
}

export { ServerDemo };
