// The States view: each widget's variants (down the side) by its states (across), every state held
// still, so a widget can be judged whole without hovering, pressing or tabbing to each. A cell holds
// its state with data-force (styles.css: hover, pressed and focus are drawn as if they happened) or
// with the widget's own props (disabled, selected, invalid, loading). In a widget of several parts,
// the part that holds it is marked data-held (one segment), as only one part is ever focused. Cells are inert: nothing in them
// can be clicked or focused, so what is shown is only the state its column names.
import { ArrowRight, Bold, Plus, Search, Star } from 'lucide-react';
import { Button } from '../src/base/button';
import { Checkbox } from '../src/base/checkbox';
import { Chip, type ChipTone } from '../src/base/chip';
import { Count } from '../src/base/count';
import { Input } from '../src/base/input';
import { Progress } from '../src/base/progress';
import { RadioGroup, RadioGroupItem } from '../src/base/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../src/base/select';
import { Switch } from '../src/base/switch';
import { Tabs, TabsList, TabsTrigger } from '../src/derived/tabs';
import { Textarea } from '../src/base/textarea';
import { Toggle } from '../src/base/toggle';
import { FilterChip, FilterChips } from '../src/derived/filter-chips';
import { Mark, type MarkTone } from '../src/derived/mark';
import { ChoiceRow, ChoiceRowItem } from '../src/base/choice-row';
import { Spinner } from '../src/derived/spinner';
import { PasswordField } from '../src/derived/password-field';
import { NumberField } from '../src/derived/number-field';
import { DatePicker } from '../src/derived/date-picker';
import { TimePicker } from '../src/derived/time-picker';
import { ConfirmButton } from '../src/derived/confirm-button';
import { StatusDot } from '../src/derived/status-dot';
import { CardBase } from '../src/base/card';
import { ItemCard } from '../src/derived/card';
import { StateWord } from '../src/chat/state-word';
import { TONES } from '../src/lib/tone';
import type { PageEntry } from './Pages';
import { Later } from './later';
import { CHAT_STATES } from './chat-states';
import { AREA_STATES } from './states';
import { MatrixTable, type Matrix } from './matrix';

export { MatrixTable, type Matrix };

const tables = (...ms: Matrix[]) => () => <div className="grid gap-6">{ms.map((m, i) => (i === 0 ? <MatrixTable key={m.title ?? i} {...m} /> : <Later key={m.title ?? i} minHeight={64 + m.rows.length * 40}><MatrixTable {...m} /></Later>))}</div>;

// ------------------------------------------------------------------ the props a column holds

const pressed = (c: string) => (c === 'Pressed' ? { 'data-pressed': '' } : {});
const off = (c: string) => c === 'Disabled';
const bad = (c: string) => (c.startsWith('Invalid') ? { 'aria-invalid': true as const } : {});
const on = (c: string) => c.startsWith('Selected');

const BUTTON_STATES = ['Rest', 'Hover', 'Pressed', 'Focus', 'Disabled', 'Loading'] as const;
const BUTTON_VARIANTS = [
  ['Primary', 'default'], ['Secondary', 'secondary'], ['Outline', 'outline'], ['Ghost', 'ghost'], ['Link', 'link'],
  ['Destructive', 'destructive'], ['Success', 'success'], ['Warning', 'warning'],
] as const;

function button(variant: (typeof BUTTON_VARIANTS)[number][1], content: 'text' | 'icon' | 'alone', c: string, tone?: 'ok' | 'info' | 'warn' | 'bad') {
  const loading = c === 'Loading';
  const glyph = loading ? <Spinner /> : content === 'alone' ? <Star /> : <Plus />;
  if (content === 'alone') return <Button variant={variant} tone={tone} size="icon" aria-label="Star" disabled={off(c)} aria-busy={loading || undefined} {...pressed(c)}>{glyph}</Button>;
  return (
    <Button variant={variant} tone={tone} disabled={off(c)} aria-busy={loading || undefined} {...pressed(c)}>
      {(content === 'icon' || loading) && glyph}{loading ? 'Saving' : 'Button'}
    </Button>
  );
}

const FIELD_STATES = ['Rest', 'Hover', 'Focus', 'Invalid', 'Invalid, focus', 'Disabled', 'Read-only'] as const;
const CHOICE_STATES = ['Rest', 'Hover', 'Pressed', 'Focus', 'Invalid', 'Disabled'] as const;
const PICK_STATES = ['Rest', 'Hover', 'Pressed', 'Focus', 'Selected', 'Selected, hover', 'Disabled'] as const;

// ------------------------------------------------------------------ the widgets

export const STATES_ABOUT: Record<string, string> = {
  Base: 'Each variant across, by each state it can be in: hover, press and focus held still.',
  Derived: 'Each variant across, by each state it can be in: hover, press and focus held still.',
  Chat: 'The chat kit: each variant across, by each state it can be in.',
};

export const STATES: PageEntry[] = [
  {
    id: 'button', title: 'Button', group: 'Base', wide: true,
    Page: tables(
      { title: 'Text', columns: BUTTON_STATES, rows: BUTTON_VARIANTS.map(([name, v]) => ({ name, cell: (c) => button(v, 'text', c) })) },
      { title: 'Text and icon', columns: BUTTON_STATES, rows: BUTTON_VARIANTS.map(([name, v]) => ({ name, cell: (c) => button(v, 'icon', c) })) },
      { title: 'Icon only', columns: BUTTON_STATES, rows: BUTTON_VARIANTS.filter(([, v]) => v !== 'link').map(([name, v]) => ({ name, cell: (c) => button(v, 'alone', c) })) },
      {
        title: 'Quiet buttons in a tone', columns: BUTTON_STATES,
        rows: (['ok', 'info', 'warn', 'bad'] as const).flatMap((t) => (['outline', 'ghost'] as const).map((v) => ({ name: `${v === 'outline' ? 'Outline' : 'Ghost'}, ${t}`, cell: (c: string) => button(v, 'icon', c, t) }))),
      },
      {
        title: 'Sizes', columns: ['xs', 'sm', 'default', 'lg', 'icon-xs', 'icon-sm', 'icon', 'icon-lg'],
        rows: [['Primary', 'default'], ['Outline', 'outline']].map(([name, v]) => ({
          name,
          cell: (c) => <Button variant={v as 'default'} size={c as 'xs'} aria-label={c.startsWith('icon') ? 'Search' : undefined}>{c.startsWith('icon') ? <Search /> : <>Button<ArrowRight /></>}</Button>,
        })),
      },
    ),
  },
  {
    id: 'toggle', title: 'Toggle', group: 'Base', wide: true,
    Page: tables({
      columns: PICK_STATES,
      rows: (['default', 'outline'] as const).flatMap((v) => [
        { name: `${v === 'default' ? 'Plain' : 'Outline'}, text`, cell: (c: string) => <Toggle variant={v} pressed={on(c)} disabled={off(c)} {...pressed(c)}>Bold</Toggle> },
        { name: `${v === 'default' ? 'Plain' : 'Outline'}, icon`, cell: (c: string) => <Toggle variant={v} pressed={on(c)} disabled={off(c)} aria-label="Bold" {...pressed(c)}><Bold /></Toggle> },
      ]),
    }),
  },
  {
    id: 'input', title: 'Input, textarea', group: 'Base', wide: true,
    Page: tables(
      {
        title: 'Input', columns: FIELD_STATES,
        rows: [['Empty', ''], ['Filled', 'Murillo']].map(([name, v]) => ({
          name,
          cell: (c) => <Input className="w-32" placeholder="Name" defaultValue={v} disabled={off(c)} readOnly={c === 'Read-only'} {...bad(c)} />,
        })),
      },
      {
        title: 'Textarea', columns: FIELD_STATES,
        rows: [['Empty', ''], ['Filled', 'Two lines\nof text']].map(([name, v]) => ({
          name,
          cell: (c) => <Textarea className="min-h-14 w-32" placeholder="A note" defaultValue={v} disabled={off(c)} readOnly={c === 'Read-only'} {...bad(c)} />,
        })),
      },
    ),
  },
  {
    id: 'select', title: 'Select', group: 'Base', wide: true,
    Page: tables({
      columns: ['Rest', 'Hover', 'Focus', 'Invalid', 'Disabled'],
      rows: [['Placeholder', undefined], ['Chosen', 'b']].map(([name, v]) => ({
        name: name as string,
        cell: (c) => (
          <Select value={v} disabled={off(c)}>
            <SelectTrigger width="sm" {...bad(c)}><SelectValue placeholder="Choose a class" /></SelectTrigger>
            <SelectContent><SelectItem value="b">DEMO 100</SelectItem></SelectContent>
          </Select>
        ),
      })),
    }),
  },
  {
    id: 'checks', title: 'Checkbox, radio, switch', group: 'Base', wide: true,
    Page: tables(
      { title: 'Checkbox', columns: CHOICE_STATES, rows: [['Off', false], ['On', true]].map(([name, v]) => ({ name: name as string, cell: (c) => <Checkbox checked={v as boolean} disabled={off(c)} aria-label="Check" {...bad(c)} /> })) },
      { title: 'Radio', columns: CHOICE_STATES, rows: [['Off', ''], ['On', 'a']].map(([name, v]) => ({ name, cell: (c) => <RadioGroup value={v} disabled={off(c)}><RadioGroupItem value="a" aria-label="Choice" data-held {...bad(c)} /></RadioGroup> })) },
      { title: 'Switch', columns: CHOICE_STATES, rows: [['Off', false], ['On', true]].map(([name, v]) => ({ name: name as string, cell: (c) => <Switch checked={v as boolean} disabled={off(c)} aria-label="Switch" {...bad(c)} /> })) },
    ),
  },
  {
    id: 'choice-row', title: 'Choice row', group: 'Base', wide: true,
    Page: tables({
      columns: ['Rest', 'Hover', 'Pressed', 'Focus', 'Disabled'],
      rows: [
        ...(['default', 'sm'] as const).map((size) => ({
          name: size === 'sm' ? 'Small' : 'Default',
          cell: (c: string) => <ChoiceRow value="a" size={size} disabled={off(c)} aria-label="View"><ChoiceRowItem value="a">Day</ChoiceRowItem><ChoiceRowItem value="b" data-held {...pressed(c)}>Week</ChoiceRowItem></ChoiceRow>,
        })),
      ],
    }),
  },
  {
    id: 'chip', title: 'Chip, count, progress', group: 'Base', wide: true,
    Page: tables(
      {
        title: 'Chip', columns: ['neutral', 'info', 'ok', 'warn', 'bad', 'thm', 'ex'],
        rows: [
          { name: 'Soft', cell: (c) => <Chip tone={c as ChipTone}>job-2</Chip> },
          { name: 'Outline', cell: (c) => <Chip tone={c as ChipTone} variant="outline">job-2</Chip> },
          { name: 'Small', cell: (c) => <Chip tone={c as ChipTone} size="sm">job-2</Chip> },
          { name: 'Struck', cell: (c) => <Chip tone={c as ChipTone} struck>dropped</Chip> },
        ],
      },
      { title: 'Count', columns: TONES, rows: [{ name: 'One', cell: (c) => <Count tone={c as ChipTone} value={3} /> }, { name: 'Many', cell: (c) => <Count tone={c as ChipTone} value={128} /> }, { name: 'Small', cell: (c) => <Count tone={c as ChipTone} value={8} size="sm" /> }] },
      { title: 'Progress', columns: ['Primary', ...TONES], rows: [0, 40, 100].map((v) => ({ name: `${v}%`, cell: (c) => <Progress className="w-24" value={v} tone={c === 'Primary' ? undefined : (c as 'ok')} aria-label={`${v}%`} /> })) },
    ),
  },
  {
    id: 'inputs', title: 'Number, date, time, password', group: 'Derived', wide: true,
    Page: tables({
      columns: ['Rest', 'Hover', 'Focus', 'Invalid', 'Disabled'],
      rows: [
        { name: 'Number', cell: (c) => <NumberField aria-label="Days" value={30} onValueChange={() => undefined} suffix="days" disabled={off(c)} data-held {...bad(c)} /> },
        { name: 'Password', cell: (c) => <PasswordField className="w-36" aria-label="Password" defaultValue="hunter22" disabled={off(c)} data-held {...bad(c)} /> },
        { name: 'Date, empty', cell: (c) => <DatePicker aria-label="Due" value="" onValueChange={() => undefined} disabled={off(c)} {...bad(c)} /> },
        { name: 'Date', cell: (c) => <DatePicker aria-label="Due" value="2026-12-01" onValueChange={() => undefined} disabled={off(c)} {...bad(c)} /> },
        { name: 'Time', cell: (c) => <TimePicker aria-label="At" value="09:30" onValueChange={() => undefined} disabled={off(c)} /> },
      ],
    }),
  },
  {
    id: 'confirm', title: 'Confirm button', group: 'Derived', wide: true,
    Page: tables({
      columns: ['Rest', 'Hover', 'Pressed', 'Focus', 'Disabled', 'Busy'],
      rows: (['outline', 'ghost', 'secondary'] as const).map((v) => ({
        name: v[0].toUpperCase() + v.slice(1),
        cell: (c) => <ConfirmButton variant={v} confirmLabel="Confirm reject" onConfirm={() => undefined} disabled={off(c)} busy={c === 'Busy'} {...pressed(c)}>{c === 'Busy' ? 'Rejecting…' : 'Reject'}</ConfirmButton>,
      })),
    }),
  },
  {
    id: 'tabs', title: 'Tabs', group: 'Derived', wide: true,
    Page: tables({
      columns: ['Rest', 'Hover', 'Focus', 'Selected', 'Selected, hover', 'Disabled'],
      rows: [{
        name: 'Line',
        cell: (c) => (
          <Tabs value={on(c) ? 'a' : 'none'}>
            <TabsList><TabsTrigger value="a" disabled={off(c)} data-held>Lessons</TabsTrigger></TabsList>
          </Tabs>
        ),
      }],
    }),
  },
  {
    id: 'filter-chips', title: 'Filter chips', group: 'Derived', wide: true,
    Page: tables({
      columns: ['Rest', 'Hover', 'Pressed', 'Focus', 'Disabled'],
      rows: [['Off', ''], ['On', 'a']].flatMap(([name, v]) => [
        { name, cell: (c: string) => <FilterChips type="single" value={v} disabled={off(c)}><FilterChip value="a" data-held {...pressed(c)}>Failing</FilterChip></FilterChips> },
        { name: `${name}, count`, cell: (c: string) => <FilterChips type="single" value={v} disabled={off(c)}><FilterChip value="a" count={12} data-held {...pressed(c)}>Failing</FilterChip></FilterChips> },
      ]),
    }),
  },
  {
    // the base surface and the derived card on it: each case is one height without saying so, the base sets it
    id: 'card', title: 'Card', group: 'Derived', wide: true,
    Page: tables(
      {
        title: 'Card base', align: 'start', columns: ['Plain', 'Raised', 'Quiet', 'Dashed'],
        rows: [
          { name: 'Alone', cell: (c: string) => <CardBase tone={c.toLowerCase() as 'plain'}><p className="text-sm">{c}</p></CardBase> },
          { name: 'Interactive', cell: (c: string) => <CardBase tone={c.toLowerCase() as 'plain'} interactive><p className="text-sm">{c}, pressed as a whole</p></CardBase> },
        ],
      },
      {
        title: 'Card base: edge and tint', align: 'start', columns: TONES,
        rows: [
          { name: 'Edge', cell: (c: string) => <CardBase edge={c as 'ok'}><p className="text-sm">A side edge, {c}</p></CardBase> },
          { name: 'Tint', cell: (c: string) => <CardBase tint={c as 'ok'}><p className="text-sm">A soft fill, {c}</p></CardBase> },
        ],
      },
      {
        title: 'Card', align: 'start', columns: ['Title alone', 'Everything', 'Long title', 'Failed', 'Empty slot'],
        rows: [{
          name: 'Item card',
          cell: (c: string) => c === 'Title alone' ? <ItemCard title="Planner" />
            : c === 'Everything' ? <ItemCard icon={<Star />} title="Planner" subtitle="atlas · 3 repos" state={<StateWord tone="ok">Up</StateWord>}
                actions={<Button size="icon-sm" variant="ghost" aria-label="More"><Plus /></Button>} footer={<><Button size="sm">Open</Button><Button size="sm" variant="ghost">Stop</Button></>}>
                <p className="text-muted-foreground">Two previews running, the last merged 3 h ago.</p></ItemCard>
            : c === 'Long title' ? <ItemCard icon={<Star />} title="A much longer name for a thing that the page has to show in full on a phone, wrapping its words" subtitle="atlas" state={<StateWord tone="info">Running</StateWord>} footer={<Button size="sm" variant="outline">Open</Button>} />
            : c === 'Failed' ? <ItemCard edge="bad" icon={<Star />} title="Preview #119" subtitle="Built Ahead Docs" state={<StateWord tone="bad">Failed</StateWord>} footer={<Button size="sm" variant="outline">Show the log</Button>}>
                <p className="text-muted-foreground">The web part did not start.</p></ItemCard>
            : <ItemCard tone="dashed" title="Add an App" subtitle="Group repos that ship together" footer={<Button size="sm" variant="outline"><Plus />New App</Button>} />,
        }],
      },
    ),
  },
  ...CHAT_STATES,
  ...AREA_STATES,
  {
    id: 'status', title: 'Status dot, mark', group: 'Derived', wide: true,
    Page: tables(
      {
        title: 'Status dot', columns: TONES,
        rows: [
          { name: 'With words', cell: (c) => <StatusDot tone={c as 'ok'}>Online</StatusDot> },
          { name: 'Small', cell: (c) => <StatusDot tone={c as 'ok'} aria-label={c} /> },
          { name: 'Medium', cell: (c) => <StatusDot tone={c as 'ok'} size="md" aria-label={c} /> },
          { name: 'Working', cell: (c) => <StatusDot tone={c as 'ok'} size="md" working aria-label={c} /> },
        ],
      },
      {
        title: 'Mark', columns: ['neutral', 'info', 'ok', 'warn', 'bad', 'thm', 'ex'],
        rows: [
          { name: 'Soft', cell: (c) => <Mark tone={c as MarkTone} icon={<Star />} label={c} /> },
          { name: 'Solid', cell: (c) => <Mark tone={c as MarkTone} icon={<Star />} label={c} solid /> },
          { name: 'Counted', cell: (c) => <Mark tone={c as MarkTone} icon={<Star />} label={c} count={4} /> },
        ],
      },
    ),
  },
];
