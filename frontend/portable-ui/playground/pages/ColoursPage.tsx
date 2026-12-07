// Colours: the standard (lib/palette.ts: the only colours a widget may use, and the contrast they keep in light and dark, drawn in both
// themes side by side; 2 Dec 2026), then the semantic tones (lib/tone.ts) and every widget that says a state in them, so a tone
// reads the same in a dot, a chip, a bar, a button and a banner.
import * as React from 'react';
import { Check, ChevronDown, ListChecks, CircleAlert, CircleCheck, Info, RotateCcw, Trash2, TriangleAlert, X } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '../../src/derived/alert';
import { Button } from '../../src/base/button';
import { Checkbox } from '../../src/base/checkbox';
import { Chip } from '../../src/base/chip';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '../../src/base/dropdown-menu';
import { Input } from '../../src/base/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '../../src/base/sheet';
import { Switch } from '../../src/base/switch';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../src/derived/card';
import { Tabs, TabsList, TabsTrigger } from '../../src/derived/tabs';
import { Count } from '../../src/base/count';
import { Progress } from '../../src/base/progress';
import { TONES, type Tone } from '../../src/lib/tone';
import { EDGES, INKS, LABEL_TOKENS, MEDIA_TOKENS, SERIES_TOKENS, SURFACES, WHO_TOKENS, checkContrast, themeTokens, type PaletteToken } from '../../src/lib/palette';
import STYLES from '../../src/styles.css?raw';
import { Row, Section } from '../parts';

const MEANS: Record<Tone, string> = {
  neutral: 'No state worth a colour',
  info: 'Running, new, for your information',
  ok: 'Done, healthy, approved',
  warn: 'Needs a look, paused, near a limit',
  bad: 'Failed, refused, can’t be undone',
};
const VAR: Record<Tone, string> = { neutral: 'neutral', info: 'info', ok: 'ok', warn: 'warn', bad: 'bad' };

const THEMES = themeTokens(STYLES);

/** The page's theme, as the switch at the top sets it: the standard is shown in one theme at a time (2 Dec 2026: "no need for
 *  themes side by side, theme is switchable from above"). */
function usePageTheme(): 'light' | 'dark' {
  const read = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  const [theme, setTheme] = React.useState<'light' | 'dark'>(read);
  React.useEffect(() => {
    const watch = new MutationObserver(() => setTheme(read()));
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => watch.disconnect();
  }, []);
  return theme;
}

/** The ladder drawn with the kit's own widgets (2 Dec 2026: "make this using the actual widgets themselves"), each taking its
 *  colours from the page's theme: the page, a card on it, a well, a field, tabs, buttons, a menu, a bar, a state. */
function Ladder({ theme }: { theme: 'light' | 'dark' }) {
  const [tab, setTab] = React.useState('runs');
  return (
    <div data-slot="palette-ladder" className="grid gap-2 rounded-lg border bg-background p-3 text-foreground">
      <span className="text-xs text-muted-foreground">background · the page</span>
      <Card className="gap-3 py-4">
        <CardHeader className="px-4">
          <CardTitle>card · on the page</CardTitle>
          <CardDescription>muted-foreground · said quietly</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 px-4">
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList aria-label={`${theme} tabs`}><TabsTrigger value="runs">selected</TabsTrigger><TabsTrigger value="logs">tab</TabsTrigger></TabsList>
          </Tabs>
          <div className="rounded-md bg-muted px-3 py-2 font-mono text-xs text-muted-foreground">muted · a well: code, a table’s head</div>
          <Input aria-label={`${theme} field`} placeholder="field · input" />
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm">primary</Button>
            <Button size="sm" variant="secondary">secondary</Button>
            <Button size="sm" variant="outline">outline</Button>
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild><Button size="sm" variant="ghost">popover <ChevronDown /></Button></DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuLabel>popover · floats</DropdownMenuLabel>
                <DropdownMenuItem>accent · pointed at</DropdownMenuItem>
                <DropdownMenuItem>another row</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Switch aria-label={`${theme} switch`} defaultChecked /><Checkbox aria-label={`${theme} box`} defaultChecked />
            {TONES.map((t) => <Chip key={t} tone={t}>{t}</Chip>)}
          </div>
          <Progress value={64} aria-label={`${theme} bar`} />
          <Alert variant="warn"><TriangleAlert /><AlertTitle>warn · soft fill, line, ink</AlertTitle></Alert>
        </CardContent>
      </Card>
    </div>
  );
}

function Rules({ theme }: { theme: 'light' | 'dark' }) {
  const results = checkContrast(THEMES[theme], theme);
  return (
    <table className="w-full text-xs" data-slot="palette-rules">
      <tbody>
        {results.map((r) => (
          <tr key={`${r.rule.over}-${r.on}`} className="border-t first:border-t-0">
            <td className="py-1 pe-2"><code className="font-mono">{r.rule.over}</code> <span className="text-muted-foreground">on</span> <code className="font-mono">{r.on}</code></td>
            <td className="py-1 pe-2 text-end font-mono tabular-nums">{r.got.toFixed(2)}</td>
            <td className="py-1 pe-2 text-end font-mono text-muted-foreground tabular-nums">≥ {r.rule.min}</td>
            <td className="w-5 py-1">{r.holds ? <Check aria-label="holds" className="size-3.5 text-ok" /> : <X aria-label="fails" className="size-3.5 text-bad" />}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function TokenList({ title, tokens }: { title: string; tokens: PaletteToken[] }) {
  return (
    <div className="grid content-start gap-1.5">
      <h3 className="text-sm font-medium">{title}</h3>
      {tokens.map((t) => (
        <div key={t.token} className="flex items-start gap-2 text-xs">
          <span aria-hidden className="mt-0.5 size-4 shrink-0 rounded border" style={{ background: `var(--${t.token})` }} />
          <code className="w-32 shrink-0 font-mono">{t.token}</code>
          <span className="text-muted-foreground">{t.use}</span>
        </div>
      ))}
    </div>
  );
}

function Swatches({ title, tokens, note }: { title: string; tokens: readonly string[]; note: string }) {
  return (
    <div className="grid content-start gap-1.5">
      <h3 className="text-sm font-medium">{title}</h3>
      <div className="flex flex-wrap gap-1">
        {tokens.map((t) => (
          <span key={t} title={t} className="size-5 rounded border" style={{ background: `var(--${t})` }} />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

/** The standard in full, kept off the page (2 Dec 2026: "hide verbose info under a side sheet"): every rule with its number in
 *  the page's theme, what is allowed and for what, and what is not. */
function StandardSheet({ theme }: { theme: 'light' | 'dark' }) {
  const results = checkContrast(THEMES[theme], theme);
  const holding = results.filter((r) => r.holds).length;
  return (
    <Sheet>
      <SheetTrigger asChild><Button variant="outline" size="sm" className="justify-self-start"><ListChecks />Rules and numbers · {holding} of {results.length} hold</Button></SheetTrigger>
      <SheetContent side="right" className="w-full gap-0 sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>The colour standard</SheetTitle>
          <SheetDescription>In the {theme} theme: switch it at the top to see the other. A test (lib/palette.test.ts) holds every number in both themes and fails on any colour from outside the list.</SheetDescription>
        </SheetHeader>
        <div className="grid min-h-0 gap-6 overflow-y-auto px-4 pb-6" data-slot="palette-sheet">
          <div className="grid gap-2"><h3 className="text-sm font-medium">Contrast</h3><Rules theme={theme} /></div>
          <TokenList title="Surfaces" tokens={SURFACES} />
          <TokenList title="Words and icons" tokens={INKS} />
          <TokenList title="Edges" tokens={EDGES} />
          <Swatches title="States" tokens={TONES.flatMap((t) => [VAR[t], `${VAR[t]}-soft`, `${VAR[t]}-line`])} note="An ink, a soft fill and a line each." />
          <Swatches title="Who said it" tokens={WHO_TOKENS} note="The chat's rail: the team, you, an agent, a message passed on." />
          <Swatches title="Labels" tokens={LABEL_TOKENS} note="What a person picks for a pane or a tab, strong and soft." />
          <Swatches title="Charts" tokens={SERIES_TOKENS} note="A chart's series, in order, and nowhere else." />
          <Swatches title="Pictures and paper" tokens={MEDIA_TOKENS} note="Behind and over a picture or a video; black on white for a QR code or a PDF. Not themed." />
          <div className="grid gap-2">
            <h3 className="text-sm font-medium">Not allowed</h3>
            <ul className="grid list-disc gap-1.5 ps-5 text-sm" data-slot="palette-forbidden">
              <li>A palette colour: <code className="font-mono">bg-violet-500</code>, <code className="font-mono">text-white</code>, <code className="font-mono">bg-black</code>.</li>
              <li>A value: <code className="font-mono">bg-[#16181f]</code>, <code className="font-mono">{"style={{ color: '#f00' }}"}</code>, <code className="font-mono">rgb(…)</code>.</li>
              <li>A see-through token: <code className="font-mono">bg-muted/40</code>, <code className="font-mono">border-foreground/25</code>. Only a ring (focus, an error) may be see-through.</li>
              <li>A second card on a card: inside a card, a group is a <code className="font-mono">muted</code> well, and what floats is a <code className="font-mono">popover</code>.</li>
            </ul>
            <p className="text-xs text-muted-foreground">Left out on purpose: the image editor’s pens, Google’s logo, the playground’s sample pictures.</p>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** The standard as the widgets draw it, in the page's theme; the rules and lists in a sheet. */
function StandardIn() {
  const theme = usePageTheme();
  return (
    <div className="grid max-w-2xl gap-3" data-slot="palette-standard" data-theme-shown={theme}>
      <Ladder theme={theme} />
      <StandardSheet theme={theme} />
    </div>
  );
}

export function ColoursPage() {
  return (
    <>
      <Section title="The standard: these colours, and no others" layer="tokens">
        <p className="mb-4 max-w-3xl text-sm text-muted-foreground">Every widget below takes its colours from the standard, in the theme switched at the top.</p>
        <StandardIn />
      </Section>

      <Section title="Tones" layer="tokens">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TONES.map((t) => (
            <div key={t} data-tone={t} className="grid gap-2 rounded-lg border p-3">
              <div className="flex items-center gap-2">
                {(['', '-soft', '-line'] as const).map((k) => (
                  <span key={k} aria-hidden className="size-7 rounded-md border" style={{ background: `var(--${VAR[t]}${k})` }} />
                ))}
                <code className="ml-auto font-mono text-xs text-muted-foreground">--{VAR[t]}</code>
              </div>
              <p className="text-sm font-medium">{t}</p>
              <p className="text-xs text-muted-foreground">{MEANS[t]}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Each tone is an ink, a soft surface and an edge, in light and dark. Widgets take them by name (<code className="font-mono">tone="warn"</code>), never as a colour.</p>
      </Section>

      <Section title="The same tone, everywhere" layer="tokens">
        <Row label="Chips">{TONES.map((t) => <Chip key={t} tone={t}>{t}</Chip>)}</Row>
        <Row label="Counts">{TONES.map((t) => <Count key={t} tone={t} value={TONES.indexOf(t) + 3} />)}</Row>
        <Row label="Bars">
          <div className="grid w-full max-w-sm gap-2">
            {(['info', 'ok', 'warn', 'bad'] as const).map((t, i) => <Progress key={t} tone={t} value={[40, 100, 88, 64][i]} aria-label={`${t} bar`} />)}
          </div>
        </Row>
        <Row label="Quiet buttons">
          <Button variant="outline" tone="info"><RotateCcw />Retry</Button>
          <Button variant="ghost" tone="ok"><CircleCheck />Mark done</Button>
          <Button variant="ghost" tone="warn"><TriangleAlert />Override</Button>
          <Button variant="ghost" tone="bad"><Trash2 />Delete</Button>
          <Button variant="link" tone="bad">Remove access</Button>
        </Row>
        <Row label="Solid buttons">
          <Button variant="success">Approve</Button><Button variant="warning">Force push</Button><Button variant="destructive">Delete workspace</Button>
        </Row>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Alert variant="info"><Info /><AlertTitle>Deploying</AlertTitle><AlertDescription>Two of three parts are up.</AlertDescription></Alert>
          <Alert variant="ok"><CircleCheck /><AlertTitle>Tests pass</AlertTitle><AlertDescription>601 of 601.</AlertDescription></Alert>
          <Alert variant="warn"><TriangleAlert /><AlertTitle>Quota at 88%</AlertTitle><AlertDescription>Builds stop at 100%.</AlertDescription></Alert>
          <Alert variant="bad"><CircleAlert /><AlertTitle>Push refused</AlertTitle><AlertDescription>main is protected.</AlertDescription></Alert>
        </div>
      </Section>
    </>
  );
}
