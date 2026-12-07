// The playground's component pages (Foundations › Motion, Base, Derived), apart from App.tsx so the first
// page drawn does not wait for them: App fetches this file when one of them is opened.
import * as React from 'react';
import { notify } from '../../src/derived/notify';
import { ArrowRight, Bell, BookOpen, Bot, Check, CircleAlert, CircleCheck, Clock, Columns2, Eye, Hourglass, Info, Layers, Lightbulb, Inbox, Loader2, NotebookPen, Pause, Pencil, RefreshCw, Search, Sparkles, Tag, Trash2, TriangleAlert, Upload, X } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '../../src/base/accordion';
import { Fold, FoldContent, FoldTrigger } from '../../src/base/fold';
import { Alert, AlertDescription, AlertTitle } from '../../src/derived/alert';
import { Avatar, AvatarFallback } from '../../src/base/avatar';
import { Button } from '../../src/base/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../../src/derived/card';
import { Checkbox } from '../../src/base/checkbox';
import { Chip, type ChipTone } from '../../src/base/chip';
import { CopyField } from '../../src/derived/copy-field';
import { Empty } from '../../src/derived/empty';
import { Field, FieldCheck, FieldGroup } from '../../src/derived/field';
import { FilterChip, FilterChips } from '../../src/derived/filter-chips';
import { SearchInput } from '../../src/derived/search-input';
import { Combobox } from '../../src/derived/combobox';
import { SkeletonDemo, LoadingDemo } from '../SkeletonDemo';
import { ServerDemo } from '../ServerDemo';
import { ChoiceRow, ChoiceRowItem } from '../../src/base/choice-row';
import { Stat, StatGroup } from '../../src/derived/stat';
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '../../src/base/table';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '../../src/base/dialog';
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuShortcut,
  DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from '../../src/base/dropdown-menu';
import { Input } from '../../src/base/input';
import { Keys } from '../../src/keys';
import { Label } from '../../src/base/label';
import { Mark, type MarkTone } from '../../src/derived/mark';
import { Popover, PopoverContent, PopoverTrigger } from '../../src/base/popover';
import { Progress } from '../../src/base/progress';
import { RadioGroup, RadioGroupItem } from '../../src/base/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../src/base/select';
import { Row, Section } from '../parts';
import { Separator } from '../../src/base/separator';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '../../src/base/sheet';
import { Skeleton } from '../../src/base/skeleton';
import { Switch } from '../../src/base/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../src/derived/tabs';
import { Textarea } from '../../src/base/textarea';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../src/base/tooltip';
import { landing, project, useDrag, useSpring } from '../../src/lib/motion';
import { Callout } from '../../src/derived/widgets/callout';
import { DataTable, Figure, KeyPoints, MathCard, Solution } from '../../src/derived/widgets/blocks';
import { CodeBlock } from '../../src/base/code-block';
import { Question } from '../../src/derived/widgets/question';


function MotionDemo() {
  const track = React.useRef<HTMLDivElement>(null);
  const puck = React.useRef<HTMLDivElement>(null);
  const [said, setSaid] = React.useState('Drag the puck, or flick it.');
  const x = useSpring(0, (v) => puck.current?.style.setProperty('translate', `${v}px 0`));
  const base = React.useRef(0);
  const snaps = () => { const w = (track.current?.clientWidth ?? 300) - (puck.current?.offsetWidth ?? 40) - 8; return [0, w / 2, w]; };
  const drag = useDrag({
    axis: 'x',
    threshold: 2,
    onStart: () => { base.current = x.value; },
    onMove: (d) => x.set(base.current + d),
    onEnd: (d, velocity) => {
      const at = base.current + d;
      const end = landing(at, velocity, snaps());
      setSaid(`Let go at ${Math.round(velocity)} px/s: it would carry to ${Math.round(project(at, velocity))} px, so it lands on stop ${snaps().indexOf(end) + 1}.`);
      x.to(end, { velocity });
    },
  });
  return (
    <div className="grid grid-cols-1 gap-3">
      <div ref={track} className="relative h-12 rounded-full bg-muted">
        {[0, 1, 2].map((i) => <span key={i} aria-hidden className="absolute top-1/2 size-1.5 -translate-y-1/2 rounded-full bg-mark" style={{ left: ['21px', 'calc(50% - 3px)', 'calc(100% - 27px)'][i] }} />)}
        <div ref={puck} {...drag} role="presentation" className="absolute top-1 left-1 size-10 cursor-grab touch-none rounded-full bg-foreground shadow-md active:cursor-grabbing" />
      </div>
      <p className="text-xs text-muted-foreground">{said} Sheets, the dialog's top edge, the switch, the tab pill, notifications and the phone's page bar all move this way.</p>
    </div>
  );
}


const LESSONS = ['Continuity', 'Epsilon–delta', 'One-sided limits', 'What a limit is', 'Rate of change'];
let published = 0;

const MARKS: { tone: MarkTone; icon: React.ReactElement; label: string; detail?: string; count?: number; solid?: boolean }[] = [
  { tone: 'ok', icon: <Check />, label: 'Done', detail: 'Finished in 2 min' },
  { tone: 'info', icon: <RefreshCw />, label: 'Running', detail: 'Started 40 s ago' },
  { tone: 'neutral', icon: <Clock />, label: 'Queued', detail: '2 jobs ahead' },
  { tone: 'warn', icon: <Pause />, label: 'Paused', detail: 'Waiting for a worker' },
  { tone: 'bad', icon: <X />, label: 'Failed', detail: 'Worker lost connection', solid: true },
  { tone: 'info', icon: <Sparkles />, label: 'New', detail: 'Added today', solid: true },
  { tone: 'warn', icon: <Pencil />, label: 'Draft', detail: 'Not published yet' },
  { tone: 'thm', icon: <Bot />, label: 'Agent-assisted', detail: 'Drafted with an AI agent, reviewed by staff' },
  { tone: 'info', icon: <Eye />, label: 'In review' },
  { tone: 'ok', icon: <Upload />, label: 'Published', detail: 'Students can read it' },
  { tone: 'neutral', icon: <Tag />, label: 'Version 0.6.3' },
  { tone: 'ok', icon: <BookOpen />, label: 'Read' },
  { tone: 'info', icon: <BookOpen />, label: 'Reading · 60%', detail: 'Stopped at “Choosing δ”' },
  { tone: 'warn', icon: <Layers />, label: 'Review cards due', detail: 'Oldest from Tuesday', count: 8 },
  { tone: 'info', icon: <NotebookPen />, label: 'Questions left', count: 12 },
  { tone: 'neutral', icon: <Hourglass />, label: 'Coming soon' },
  { tone: 'ok', icon: <Check />, label: 'Correct' },
  { tone: 'bad', icon: <CircleAlert />, label: 'Not quite', solid: true },
  { tone: 'warn', icon: <Lightbulb />, label: 'Hint available' },
  { tone: 'ok', icon: <RefreshCw />, label: 'Synced', detail: 'Progress saved to your account' },
];

const TAGS_IN_USE = ['Backend', 'Database', 'Design', 'Frontend', 'Testing'];

/** More rows than fit: open, the list scrolls, and an edge with more past it shows an arrow. */
export const TIME_ZONES = [
  'Pacific/Honolulu', 'America/Anchorage', 'America/Los_Angeles', 'America/Denver', 'America/Phoenix', 'America/Chicago', 'America/Mexico_City',
  'America/New_York', 'America/Toronto', 'America/Bogota', 'America/Lima', 'America/Caracas', 'America/Santiago', 'America/Sao_Paulo',
  'America/Buenos_Aires', 'Atlantic/Azores', 'Atlantic/Reykjavik', 'Europe/London', 'Europe/Dublin', 'Europe/Lisbon', 'Africa/Lagos',
  'Europe/Madrid', 'Europe/Paris', 'Europe/Amsterdam', 'Europe/Berlin', 'Europe/Rome', 'Europe/Warsaw', 'Africa/Cairo', 'Europe/Athens',
  'Africa/Johannesburg', 'Europe/Istanbul', 'Europe/Moscow', 'Asia/Dubai', 'Asia/Karachi', 'Asia/Kolkata', 'Asia/Dhaka', 'Asia/Bangkok',
  'Asia/Jakarta', 'Asia/Singapore', 'Asia/Shanghai', 'Asia/Manila', 'Australia/Perth', 'Asia/Seoul', 'Asia/Tokyo', 'Australia/Brisbane',
  'Australia/Sydney', 'Pacific/Auckland',
];

/** Field, FieldGroup, FieldCheck, SearchInput, Combobox and CopyField: a label, hint and error wired
 *  to each control with no ids written by hand. */
/** Base fields: the controls alone, each with a plain label (the Field that wires label, hint and error
 *  to a control is derived: FormsDemo). */
function BaseFieldsDemo() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="grid gap-1.5"><Label htmlFor="pg-email">Email</Label><Input id="pg-email" type="email" placeholder="you@example.com" /></div>
      <div className="grid gap-1.5"><Label htmlFor="pg-password">Password</Label><Input id="pg-password" type="password" defaultValue="correct horse" /></div>
      <div className="grid gap-1.5"><Label htmlFor="pg-code">Invite code (invalid)</Label><Input id="pg-code" defaultValue="AB-41X" aria-invalid /></div>
      <div className="grid gap-1.5"><Label>Class</Label>
        <Select defaultValue="demo"><SelectTrigger width="full" aria-label="Class"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="demo">DEMO 100 · Fall 2026</SelectItem><SelectItem value="math">MATH 232 · Fall 2026</SelectItem><SelectItem value="old" disabled>DEMO 100 · Spring 2026 (ended)</SelectItem></SelectContent>
        </Select>
      </div>
      <div className="grid gap-1.5"><Label>Time zone (a long list)</Label>
        <Select defaultValue="Europe/Berlin"><SelectTrigger width="full" aria-label="Time zone"><SelectValue /></SelectTrigger>
          <SelectContent>{TIME_ZONES.map((z) => <SelectItem key={z} value={z}>{z.replace(/_/g, ' ')}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="grid gap-1.5"><Label htmlFor="pg-section">Section</Label><Input id="pg-section" placeholder="A, B or C" /></div>
      <div className="grid gap-1.5 sm:col-span-2"><Label htmlFor="pg-note">Note to the reviewer</Label><Textarea id="pg-note" placeholder="What changed since the last draft" /></div>
    </div>
  );
}

/** Forms, derived: Field wires a label, hint and error to its control; search, combobox and copy field
 *  are each a control composed with others. */
function FormsDemo() {
  const [code, setCode] = React.useState('AB-41X');
  const [query, setQuery] = React.useState('');
  const [tag, setTag] = React.useState('');
  const [tags, setTags] = React.useState<string[]>(['Frontend']);
  const found = LESSONS.filter((l) => l.toLowerCase().includes(query.trim().toLowerCase()));
  const codeError = !code.trim() ? 'Enter the code your teacher gave you.' : code.trim().toUpperCase() === 'AB-41X' ? 'That code has expired.' : null;
  return (
    <div className="grid grid-cols-1 gap-5">
      <FieldGroup>
        <Field label="Email" hint="We send the sign-in link here."><Input type="email" placeholder="you@example.com" /></Field>
        <Field label="Password" hint="Click in: the outline grows."><Input type="password" defaultValue="correct horse" /></Field>
      </FieldGroup>
      <FieldGroup>
        <Field label="Invite code" hint="Type another code to clear the error." error={codeError}><Input value={code} onChange={(e) => setCode(e.target.value)} /></Field>
        <Field label="Class">
          <Select defaultValue="demo"><SelectTrigger width="full"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="demo">DEMO 100 · Fall 2026</SelectItem><SelectItem value="math">MATH 232 · Fall 2026</SelectItem><SelectItem value="old" disabled>DEMO 100 · Spring 2026 (ended)</SelectItem></SelectContent>
          </Select>
        </Field>
      </FieldGroup>
      <Field label="Note to the reviewer" optional><Textarea placeholder="What changed since the last draft" /></Field>
      <div className="grid grid-cols-1 gap-2.5">
        <FieldCheck label="Email me when a lesson is added" hint="At most one email a day, with every new lesson in it."><Switch defaultChecked /></FieldCheck>
        <FieldCheck label="Show worked solutions"><Checkbox /></FieldCheck>
      </div>
      <Field label="Search lessons" hint={query ? `${found.length} of ${LESSONS.length}: ${found.join(', ') || 'none'}` : 'Type to narrow the list; Escape clears.'}>
        <SearchInput placeholder="Continuity, limits…" value={query} onValueChange={setQuery} />
      </Field>
      <Field label="Add a tag" hint={`Tags: ${tags.join(', ')}. Type to narrow the suggestions, ↑ ↓ and Enter, or a new one and Enter.`}>
        <Combobox value={tag} onValueChange={setTag} allowCreate placeholder="Backend, Design…"
          options={TAGS_IN_USE.filter((t) => !tags.includes(t))} onChoose={(t) => { setTags((x) => [...x, t]); setTag(''); }} />
      </Field>
      <Field label="Invite link" hint="Anyone with the link can join DEMO 100 · Fall 2026.">
        <CopyField value="https://app.example/join/DEMO100-F26"
          onCopied={(ok) => notify(ok ? { tone: 'success', title: 'Invite link copied' } : { tone: 'warning', title: 'Copy it by hand', description: 'The browser did not let the page use the clipboard; the link is selected.' })} />
      </Field>
    </div>
  );
}

const KIND_FILTERS = [
  { value: 'all', label: 'All', count: 27 },
  { value: 'lesson', label: 'Lessons', count: 18 },
  { value: 'practice', label: 'Practice', count: 9 },
];

/** ChoiceRow: one view of a few, cannot be emptied, its bar slides on springs. */
function ChoiceRowDemo() {
  const [view, setView] = React.useState('lesson');
  return (
    <div className="grid grid-cols-1 gap-1">
      <Row label="ChoiceRow">
        <ChoiceRow aria-label="View" value={view} onValueChange={setView}>
          <ChoiceRowItem value="lesson">As readers see it</ChoiceRowItem>
          <ChoiceRowItem value="text">Text and comments</ChoiceRowItem>
          <ChoiceRowItem value="changes" count={3}>What changed</ChoiceRowItem>
        </ChoiceRow>
      </Row>
      <Row label="Small">
        <ChoiceRow size="sm" aria-label="Period" defaultValue="week">
          <ChoiceRowItem value="week">Week</ChoiceRowItem><ChoiceRowItem value="term">Term</ChoiceRowItem><ChoiceRowItem value="all">All time</ChoiceRowItem>
        </ChoiceRow>
      </Row>
      <p className="text-xs text-muted-foreground">Showing {view === 'lesson' ? 'the lesson' : view === 'text' ? 'its source' : 'the changes'}.</p>
    </div>
  );
}

/** FilterChips: one kind, or any of several. */
function FiltersDemo() {
  const [kind, setKind] = React.useState('all');
  const [news, setNews] = React.useState<string[]>(['lesson', 'fix']);
  return (
    <div className="grid grid-cols-1 gap-1">
      <Row label="Filter: one">
        <FilterChips aria-label="Lesson kinds" value={kind} onValueChange={setKind}>
          {KIND_FILTERS.map((k) => <FilterChip key={k.value} value={k.value} count={k.count}>{k.label}</FilterChip>)}
        </FilterChips>
      </Row>
      <Row label="Filter: any">
        <FilterChips type="multiple" aria-label="What's new kinds" value={news} onValueChange={setNews}>
          <FilterChip value="lesson" count={6}>New lessons</FilterChip>
          <FilterChip value="fix" count={2}>Fixes</FilterChip>
          <FilterChip value="practice" count={4}>Practice</FilterChip>
        </FilterChips>
      </Row>
      <p className="text-xs text-muted-foreground">{kind === 'all' ? 'Every kind' : KIND_FILTERS.find((k) => k.value === kind)?.label}; What's new: {news.length ? news.join(', ') : 'nothing picked'}.</p>
    </div>
  );
}

type LectureRow = { id: string; title: string; offering: string; lessons: number; state: 'published' | 'review' | 'draft'; updated: string };
const LECTURE_ROWS: LectureRow[] = [
  { id: 'limits', title: 'Limits and continuity', offering: 'DEMO 100 · Fall 2026', lessons: 6, state: 'published', updated: '12 Nov' },
  { id: 'derivative', title: 'The derivative', offering: 'DEMO 100 · Fall 2026', lessons: 4, state: 'review', updated: '14 Nov' },
  { id: 'plane', title: 'Complex numbers and the plane', offering: 'MATH 232 · Fall 2026', lessons: 5, state: 'draft', updated: '15 Nov' },
  { id: 'contours', title: 'Contour integrals', offering: 'MATH 232 · Fall 2026', lessons: 0, state: 'draft', updated: '' },
];
const STATE_CHIP: Record<LectureRow['state'], { tone: ChipTone; label: string }> = {
  published: { tone: 'ok', label: 'Published' },
  review: { tone: 'info', label: 'In review' },
  draft: { tone: 'warn', label: 'Draft' },
};

/** Stat tiles, a Table (stacked into cards at phone width; try the size picker) and Empty. */
function TablesDemo() {
  const [rows, setRows] = React.useState(LECTURE_ROWS);
  const [stack, setStack] = React.useState(true);
  return (
    <div className="grid grid-cols-1 gap-5">
      {/* (stats and empty states are derived: StatsDemo) */}
      <Label className="font-normal"><Switch checked={stack} onCheckedChange={setStack} />Stack rows into cards on a phone (below md; off, the table scrolls sideways)</Label>
      {rows.length ? (
        <Table stack={stack}>
          <TableCaption>Lectures in your offerings. Remove one to see the rows close up.</TableCaption>
          <TableHeader>
            <TableRow><TableHead>Lecture</TableHead><TableHead>Offering</TableHead><TableHead className="text-right">Lessons</TableHead><TableHead>State</TableHead><TableHead>Updated</TableHead><TableHead><span className="sr-only">Actions</span></TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.title}</TableCell>
                <TableCell label="Offering" className="text-muted-foreground">{r.offering}</TableCell>
                <TableCell label="Lessons" className="text-right tabular-nums max-md:text-left">{r.lessons || ''}</TableCell>
                <TableCell><Chip tone={STATE_CHIP[r.state].tone}>{STATE_CHIP[r.state].label}</Chip></TableCell>
                <TableCell label="Updated" className="whitespace-nowrap text-muted-foreground">{r.updated}</TableCell>
                <TableCell className="text-right max-md:text-left">
                  <Button variant="ghost" size="sm" onClick={() => setRows((all) => all.filter((x) => x.id !== r.id))}><Trash2 />Remove</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="text-sm text-muted-foreground">No lectures. <Button size="sm" variant="link" onClick={() => setRows(LECTURE_ROWS)}>Put them back</Button></p>
      )}
    </div>
  );
}

/** Stats and empty states, derived: each composed of base parts. */
function StatsDemo() {
  return (
    <div className="grid grid-cols-1 gap-5">
      <StatGroup aria-label="This term at a glance">
        <Stat label="Lectures" value={LECTURE_ROWS.length} hint="in 2 offerings" />
        <Stat label="Published" value={LECTURE_ROWS.filter((r) => r.state === 'published').length} tone="ok" />
        <Stat label="In review" value={LECTURE_ROWS.filter((r) => r.state === 'review').length} tone="info" />
        <Stat label="Drafts" value={LECTURE_ROWS.filter((r) => r.state === 'draft').length} tone="warn" />
        <Stat label="Failed jobs" value={1} tone="bad" hint="since Monday" />
      </StatGroup>
      <Empty icon={<BookOpen />} title="No lectures yet" className="rounded-xl border border-dashed">
        Lectures you add appear here, in the order students read them.
      </Empty>
      <Empty icon={<Inbox />} title="No requests waiting" className="rounded-xl border">
        When a student asks to contribute a lesson to DEMO 100, it waits here for you.
      </Empty>
    </div>
  );
}

export function MotionPage() {
  return (
    <>
      <Section title="Motion" layer="base">
        <MotionDemo />
      </Section>
    </>
  );
}

export function ButtonsPage() {
  const [saving, setSaving] = React.useState(false);
  return (
    <>
      <Section title="Buttons" layer="base">
        <Row label="Variants"><Button>Start reading</Button><Button variant="secondary">Secondary</Button><Button variant="outline">Outline</Button><Button variant="ghost">Ghost</Button><Button variant="link">Link</Button></Row>
        <Row label="Meaning"><Button variant="destructive"><Trash2 />Delete lecture</Button><Button variant="success"><Check />Approve</Button></Row>
        <Row label="Sizes"><Button size="xs">Extra small</Button><Button size="sm">Small</Button><Button>Default</Button><Button size="lg">Large</Button><Button size="icon" variant="outline" aria-label="Search"><Search /></Button></Row>
        <Row label="States">
          <Button disabled={saving} onClick={() => { setSaving(true); setTimeout(() => setSaving(false), 1500); }}>{saving ? <><Loader2 className="animate-spin" />Saving…</> : 'Click to save'}</Button>
          <Button disabled>Disabled</Button><Button variant="outline">Next lesson <ArrowRight /></Button>
        </Row>
      </Section>
    </>
  );
}

export function FieldsPage() {
  return (
    <>
      <Section title="Fields" layer="base">
        <BaseFieldsDemo />
      </Section>
    </>
  );
}

export function ChoicesPage() {
  const [progress, setProgress] = React.useState(58);
  return (
    <>
      <Section title="Choices" layer="base">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div className="grid grid-cols-1 gap-3">
            <Label className="font-normal"><Checkbox defaultChecked />Show worked solutions</Label>
            <Label className="font-normal"><Checkbox />Email me when a lesson is added</Label>
            <RadioGroup defaultValue="a" className="mt-1">
              <Label className="font-normal"><RadioGroupItem value="a" />Every lesson</Label>
              <Label className="font-normal"><RadioGroupItem value="b" />Only practice</Label>
            </RadioGroup>
          </div>
          <div className="grid grid-cols-1 content-start gap-3">
            <Label className="font-normal"><Switch defaultChecked />Show progress</Label>
            <Label className="font-normal"><Switch />Reduce motion</Label>
            <div className="grid grid-cols-1 gap-1.5"><div className="flex justify-between text-sm">Chapter progress <span className="font-mono text-xs">{Math.round(progress / 100 * 12)} / 12</span></div>
              <Progress value={progress} tone="ok" aria-label="Chapter progress" />
              <div className="flex gap-2"><Button size="xs" variant="outline" onClick={() => setProgress((p) => Math.max(0, p - 10))}>−</Button><Button size="xs" variant="outline" onClick={() => setProgress((p) => Math.min(100, p + 10))}>+</Button></div></div>
          </div>
        </div>
      </Section>
    </>
  );
}

export function ChoiceRowPage() {
  return (
    <>
      <Section title="Choice row" layer="base">
        <ChoiceRowDemo />
      </Section>
      <Section title="Accordion" layer="base">
        <Accordion type="single" collapsible>
          <AccordionItem value="a"><AccordionTrigger>How is progress saved?</AccordionTrigger><AccordionContent className="pe-2 pb-3 ps-8">On your account, as you read.</AccordionContent></AccordionItem>
          <AccordionItem value="b"><AccordionTrigger>Can I read offline?</AccordionTrigger><AccordionContent className="pe-2 pb-3 ps-8">Lessons you opened stay in the browser.</AccordionContent></AccordionItem>
        </Accordion>
      </Section>
      <Section title="Fold (the accordion, one item, your own trigger)" layer="base">
        <Fold>
          <FoldTrigger><Button size="sm" variant="ghost">Output</Button></FoldTrigger>
          <FoldContent className="pt-2"><pre className="rounded-md bg-muted p-2 font-mono text-xs">npm test{'\n'}  73 passed</pre></FoldContent>
        </Fold>
      </Section>
    </>
  );
}

export function TabsPage() {
  return (
    <>
      <Section title="Tabs" layer="derived">
        <Tabs defaultValue="questions">
          <TabsList><TabsTrigger value="questions">Questions</TabsTrigger><TabsTrigger value="practice">Practice</TabsTrigger><TabsTrigger value="assignments">Assignments</TabsTrigger></TabsList>
          <TabsContent value="questions" className="pt-2 text-sm text-muted-foreground">Every question in the course. Arrow keys move between tabs.</TabsContent>
          <TabsContent value="practice" className="pt-2 text-sm text-muted-foreground">Chapter practice sets.</TabsContent>
          <TabsContent value="assignments" className="pt-2 text-sm text-muted-foreground">Graded work, with due dates.</TabsContent>
        </Tabs>
        <Tabs defaultValue="overview" className="mt-5">
          <TabsList><TabsTrigger value="overview">Overview</TabsTrigger><TabsTrigger value="lessons">Lessons</TabsTrigger><TabsTrigger value="members">Members</TabsTrigger></TabsList>
        </Tabs>
      </Section>
      <Section title="Filter chips" layer="derived">
        <FiltersDemo />
      </Section>
    </>
  );
}

export function OverlaysPage() {
  return (
    <>
      <Section title="Overlays: menu, dialog, sheet, popover, tooltip" layer="base">
        <Row>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="outline">Lesson menu</Button></DropdownMenuTrigger>
            <DropdownMenuContent className="w-56">
              <DropdownMenuLabel>Continuity</DropdownMenuLabel>
              <DropdownMenuItem><Columns2 />Open beside<DropdownMenuShortcut><Keys combo="Shift+Click" /></DropdownMenuShortcut></DropdownMenuItem>
              <DropdownMenuItem><Layers />New tab here<DropdownMenuShortcut><Keys combo="Alt+Click" /></DropdownMenuShortcut></DropdownMenuItem>
              <DropdownMenuSub><DropdownMenuSubTrigger>Move to</DropdownMenuSubTrigger>
                <DropdownMenuSubContent><DropdownMenuItem>Left pane</DropdownMenuItem><DropdownMenuItem>Right pane</DropdownMenuItem></DropdownMenuSubContent></DropdownMenuSub>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem checked>Show solutions</DropdownMenuCheckboxItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive"><X />Close<DropdownMenuShortcut><Keys combo="Delete" /></DropdownMenuShortcut></DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Dialog>
            <DialogTrigger asChild><Button variant="outline">Dialog</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Delete “Lecture 04”?</DialogTitle><DialogDescription>Its 3 lessons stay published; their citations to it stop working.</DialogDescription></DialogHeader>
              <DialogFooter><DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose><DialogClose asChild><Button variant="destructive">Delete</Button></DialogClose></DialogFooter>
            </DialogContent>
          </Dialog>
          <Sheet>
            <SheetTrigger asChild><Button variant="outline">Sheet</Button></SheetTrigger>
            <SheetContent><SheetHeader><SheetTitle>Sources</SheetTitle><SheetDescription>Slides 12–18 of Lecture 04. Drag it back toward the edge, or flick it.</SheetDescription></SheetHeader></SheetContent>
          </Sheet>
          <Sheet edgeSwipe="left">
            <SheetTrigger asChild><Button variant="outline">Left sheet</Button></SheetTrigger>
            <SheetContent side="left"><SheetHeader><SheetTitle>Chapters</SheetTitle><SheetDescription>On a phone, drag in from the left edge of the window to pull this out.</SheetDescription></SheetHeader></SheetContent>
          </Sheet>
          <Sheet>
            <SheetTrigger asChild><Button variant="outline">Bottom sheet</Button></SheetTrigger>
            <SheetContent side="bottom"><SheetHeader><SheetTitle>Open pages</SheetTitle><SheetDescription>Drag it down to close it; let go early and it springs back.</SheetDescription></SheetHeader></SheetContent>
          </Sheet>
          <Popover>
            <PopoverTrigger asChild><Button variant="outline">Popover</Button></PopoverTrigger>
            <PopoverContent className="text-sm">Cited from slide 14.</PopoverContent>
          </Popover>
          <Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon" aria-label="Notifications"><Bell /></Button></TooltipTrigger><TooltipContent>Notifications · instant</TooltipContent></Tooltip>
        </Row>
        {/* A persistent pop-up stays open while the page scrolls: the rest greyed, its trigger outlined on top with a hint, hidden only
            while the trigger is off the screen (2 Dec 2026). An extreme edge case, and said so here and in development. */}
        <Row label="Persistent">
          <div className="grid max-w-xl gap-3" data-slot="persistent-demo">
            <Alert variant="warn"><TriangleAlert /><AlertTitle>Almost never the right widget</AlertTitle>
              <AlertDescription>A pop-up that stays open while the page scrolls is an extreme edge case. A form, a sheet or a dialog almost always fits better: use one unless nothing else can.</AlertDescription></Alert>
            {/* any pop-up can be: a popover, a menu, a select (2 Dec 2026: "any menu can be made persistent as well") */}
            <div className="flex flex-wrap items-center gap-2">
              <Popover>
                <PopoverTrigger asChild><Button variant="outline">Persistent popover</Button></PopoverTrigger>
                <PopoverContent persistent className="text-sm">Stays open while the page scrolls. Esc or a click outside closes it.</PopoverContent>
              </Popover>
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button variant="outline">Persistent menu</Button></DropdownMenuTrigger>
                <DropdownMenuContent persistent className="w-48">
                  <DropdownMenuItem><Columns2 />Open beside</DropdownMenuItem>
                  <DropdownMenuItem><Layers />New tab here</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Select defaultValue="week">
                <SelectTrigger width="sm" aria-label="Persistent select"><SelectValue /></SelectTrigger>
                <SelectContent persistent>
                  <SelectItem value="day">Today</SelectItem><SelectItem value="week">This week</SelectItem><SelectItem value="month">This month</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </Row>
        <Row label="Keys, avatar"><Keys combo="Mod+K" /><Keys combo="Alt+Shift+Right" /><Avatar><AvatarFallback>MA</AvatarFallback></Avatar><Skeleton className="h-4 w-32" /></Row>
      </Section>
    </>
  );
}

export function TablesPage() {
  return (
    <>
      <Section title="Tables" layer="base" wide>
        <TablesDemo />
      </Section>
    </>
  );
}

export function SkeletonPage() {
  return (
    <>
      <Section title="Skeleton" layer="base">
        <SkeletonDemo />
      </Section>
    </>
  );
}

export function FormsPage() {
  return (
    <>
      <Section title="Forms: field, search, combobox, copy" layer="derived">
        <FormsDemo />
      </Section>
    </>
  );
}

export function NotificationsPage() {
  return (
    <>
      <Section title="Notifications" layer="derived">
        <Row label="With undo"><Button variant="destructive" onClick={() => notify({ tone: 'error', title: 'Lecture deleted', action: { label: 'Undo', onClick: () => notify({ tone: 'success', title: 'Restored' }) } })}><Trash2 />Delete lecture</Button><Button variant="success" onClick={() => notify({ tone: 'success', title: 'Lesson approved' })}><Check />Approve</Button></Row>
        <Row label="Toasts">
          <Button size="sm" variant="outline" onClick={() => notify({ title: 'Closed “Limits”', action: { label: 'Undo', onClick: () => undefined } })}>Neutral</Button>
          <Button size="sm" variant="outline" onClick={() => notify({ tone: 'success', title: 'Lesson published', description: 'Continuity' })}>Success</Button>
          <Button size="sm" variant="outline" onClick={() => notify({ tone: 'info', title: 'Generating 3 lessons' })}>Info</Button>
          <Button size="sm" variant="outline" onClick={() => notify({ tone: 'warning', title: 'Slides 14–16 unreadable' })}>Warning</Button>
          <Button size="sm" variant="outline" onClick={() => notify({ tone: 'error', title: 'Upload failed', description: 'The file is over 50 MB.' })}>Error</Button>
        </Row>
        <Row label="Stacks">
          <Button size="sm" variant="outline" onClick={() => {
            // a new lesson each time (the same one again is the warning beside it), so only that one piles
            const i = published++, round = Math.floor(i / LESSONS.length);
            notify({ tone: 'success', title: 'Lesson published', description: `${LESSONS[i % LESSONS.length]}${round ? ` ${round + 1}` : ''}` });
          }}>Publish a lesson (repeat me)</Button>
          <Button size="sm" variant="outline" onClick={() => ['Lecture 03', 'Lecture 04', 'Lecture 05', 'Lecture 06', 'Lecture 07'].forEach((l, i) => setTimeout(() => notify({ tone: 'error', title: 'Upload failed', description: `${l}: the file is over 50 MB.` }), i * 300))}>Five failures</Button>
          <Button size="sm" variant="outline" onClick={() => notify({ tone: 'warning', title: 'Slides 14–16 unreadable', description: 'Lessons from them cite nothing.' })}>Same one again (repeat me)</Button>
          <Button size="sm" variant="outline" onClick={() => notify({ tone: 'error', title: 'Upload failed', description: 'Click to see it (errors route to the Alerts section).' })}>Clickable</Button>
        </Row>
        <p className="text-xs text-muted-foreground">Each type stacks on its own, errors first. Only the front one counts down; hover a stack to open it and stop its time (on a touch screen, tap it; a tap outside or Show less closes it), and its header says how many there are. The same one again is counted on its icon; press the count to see each. Clicking a notification opens what its type leads to; swipe one sideways to dismiss it.</p>
      </Section>
    </>
  );
}

export function AlertsPage() {
  return (
    <>
      <Section id="alerts" title="Alerts" layer="derived">
        <div className="grid grid-cols-1 gap-3">
          <Alert variant="ok"><CircleCheck /><AlertTitle>Lesson published</AlertTitle><AlertDescription>Students in DEMO 100 can read it now.</AlertDescription></Alert>
          <Alert variant="info"><Info /><AlertTitle>Generating 3 lessons</AlertTitle><AlertDescription>About 4 minutes left.</AlertDescription></Alert>
          <Alert variant="warn"><TriangleAlert /><AlertTitle>Slides 14–16 unreadable</AlertTitle><AlertDescription>Lessons from them cite nothing.</AlertDescription></Alert>
          <Alert variant="bad"><CircleAlert /><AlertTitle>Upload failed</AlertTitle><AlertDescription>The file is over 50 MB.</AlertDescription></Alert>
        </div>
      </Section>
    </>
  );
}

export function MarksPage() {
  return (
    <>
      <Section title="Marks: badges with instant tooltips" layer="derived" wide>
        <div className="flex flex-wrap gap-x-7 gap-y-5">
          {MARKS.map((m) => (
            <div key={m.label} className="grid w-20 justify-items-center gap-2 text-center text-[11px] text-muted-foreground">
              <Mark tone={m.tone} icon={m.icon} label={m.label} detail={m.detail} count={m.count} solid={m.solid} />{m.label}
            </div>
          ))}
        </div>
        <Separator className="my-4" />
        <Card className="gap-0 py-0">
          {[['01', 'What a limit is', <Mark key="m" tone="ok" icon={<BookOpen />} label="Read" />],
            ['02', 'Epsilon–delta', <span key="m" className="flex gap-2"><Mark tone="thm" icon={<Bot />} label="Agent-assisted" /><Mark tone="info" icon={<BookOpen />} label="Reading · 60%" detail="Stopped at “Choosing δ”" /></span>],
            ['03', 'Continuity', <Mark key="m" tone="info" solid icon={<Sparkles />} label="New" detail="Added today" />]].map(([n, t, m]) => (
            <div key={n as string} className="flex items-center gap-4 border-b px-4 py-3 last:border-0">
              <span className="font-mono text-xs text-muted-foreground">{n}</span><span className="flex-1 text-sm font-semibold">{t}</span>{m}
            </div>
          ))}
        </Card>
      </Section>
    </>
  );
}

export function CardsPage() {
  return (
    <>
      <Section title="Card" layer="derived">
        <Card>
          <CardHeader><CardTitle>DEMO 100 · Calculus</CardTitle><CardDescription>Fall 2026 · 18 lessons</CardDescription></CardHeader>
          <CardContent className="text-sm">7 of 18 lessons read.</CardContent>
          <CardFooter className="gap-2"><Button size="sm">Continue</Button><Button size="sm" variant="ghost">Formula sheet</Button></CardFooter>
        </Card>
      </Section>
      <Section title="Stats, empty states" layer="derived" wide>
        <StatsDemo />
      </Section>
    </>
  );
}

export function LoadingPage() {
  return (
    <>
      <Section title="Loading" layer="derived">
        <LoadingDemo />
      </Section>
      <Section title="Waiting on a server" layer="derived">
        <ServerDemo />
      </Section>
    </>
  );
}

export function LessonsPage() {
  return (
    <>
      <Section title="Widgets: callouts" layer="derived">
        <div className="grid grid-cols-1 gap-3">
          <Callout purpose="note">Polynomials are continuous everywhere.</Callout>
          <Callout purpose="intuition">Draw it without lifting your pen.</Callout>
          <Callout purpose="warning">A limit existing does not make f continuous.</Callout>
          <Callout purpose="takeaway">The limit equals the value.</Callout>
        </div>
      </Section>
      <Section title="Widgets: math, solution, key points" layer="derived" wide>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <MathCard kind="definition" name="Continuity" latex="\lim_{x\to a} f(x) = f(a)">f is continuous at a when the limit equals the value.</MathCard>
          <MathCard kind="theorem" name="Squeeze" latex="g \le f \le h,\ g, h \to L \implies f \to L" />
          <Solution><p>Factor and cancel: the limit is 4.</p></Solution>
          <KeyPoints items={['f(a) exists', 'the limit exists', 'they agree']} />
        </div>
      </Section>
      <Section title="Widgets: code, table, figure" layer="derived" wide>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <CodeBlock language="python" code={'def f(x):\n    return (x**2 - 4) / (x - 2)'} />
          <DataTable columns={['x', 'f(x)']} rows={[['1.99', '3.99'], ['2.01', '4.01']]} />
          <Figure caption="A removable gap."><svg viewBox="0 0 120 40" className="h-16 w-full" aria-hidden><path d="M5 35 C 30 30, 45 15, 58 18" stroke="currentColor" strokeWidth="2" fill="none" /><path d="M62 10 C 80 8, 100 20, 115 9" stroke="currentColor" strokeWidth="2" fill="none" /><circle cx="60" cy="18" r="3" fill="var(--background)" stroke="currentColor" strokeWidth="1.5" /></svg></Figure>
        </div>
      </Section>
      <Section title="Widgets: practice question" layer="derived" wide>
        <Question number={1} prompt="Which of these is continuous everywhere?" hint="Think about where each one jumps or blows up."
          options={[{ id: 'a', text: '1/x' }, { id: 'b', text: '|x|' }, { id: 'c', text: 'floor(x)' }]} answer="b" explanation="1/x is undefined at 0; floor jumps at every integer." />
      </Section>
    </>
  );
}

// ------------------------------------------------------------------ pages

/** The playground's pages, in the order of its sidebar: what a component is made of first
 *  (foundations), then each base component, then what is composed from them (derived). */
