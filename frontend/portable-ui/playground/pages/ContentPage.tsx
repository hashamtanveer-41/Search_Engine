// Content: what people read and look at: written text, a change to code, output as it runs, pictures
// and files, a calendar of what is scheduled, how much of a limit is used, a code to scan.
import * as React from 'react';
import { Button } from '../../src/base/button';
import { Markdown } from '../../src/derived/markdown';
import { DiffView } from '../../src/derived/diff-view';
import { LogViewer } from '../../src/derived/log-viewer';
import { ImageFrame } from '../../src/derived/image-frame';
import { AttachmentGallery } from '../../src/derived/lightbox';
import { Calendar, type CalendarEvent } from '../../src/derived/calendar';
import { Battery, UsageMeter } from '../../src/derived/usage-meter';
import { QRCode } from '../../src/derived/qr-code';
import { todayIso, addMonths } from '../../src/derived/month-grid';
import { ChoiceRow, ChoiceRowItem } from '../../src/base/choice-row';
import { CodeBlock } from '../../src/base/code-block';
import { Diff } from '../../src/base/diff';
import { Row, Section } from '../parts';

const TEXT = `## Release 0.6

The archive is **done**, and runs keep their history. See the [guide](#) or https://example.com.

- Ship the archive
  - with \`--keep 30\`
- ~~Old filter~~ replaced
- [x] Tests recorded
- [ ] Video

> Pushes to \`main\` are refused: open a merge request.

| Part | Status | Time |
| --- | :---: | ---: |
| web | ok | 2 min |
| api | failed | 4 min |

\`\`\`bash
npm run deploy --only web
\`\`\`

<script>alert('not run')</script> is shown as text.`;

const DIFF = `diff --git a/src/runs.ts b/src/runs.ts
index 3b1..9c2 100644
--- a/src/runs.ts
+++ b/src/runs.ts
@@ -1,12 +1,13 @@
 import { db } from './db';
 
 export function keep(days: number) {
-  return db.runs.where('age', '<', days);
+  return db.runs.where('age', '<=', days);
 }
 
 // a long stretch nobody changed
 const a = 1;
 const b = 2;
 const c = 3;
 const d = 4;
+export const archive = true;
diff --git a/README.md b/README.md
--- a/README.md
+++ b/README.md
@@ -3,2 +3,3 @@
 Runs keep their history.
-Old runs are deleted.
+Old runs are archived, not deleted.
+See \`keep()\`.`;

// A picture with a transparent ground, drawn here so the page needs no file.
const PICTURE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect x="20" y="30" width="120" height="140" rx="14" fill="#2563eb"/><circle cx="220" cy="100" r="64" fill="#059669" fill-opacity=".85"/><path d="M150 170 L210 60 L270 170 Z" fill="#d97706" fill-opacity=".9"/></svg>')}`;

const LOG = ['$ npm ci', 'added 812 packages in 14s', 'npm WARN deprecated inflight@1.0.6', '$ npm run build', 'vite v7.1.7 building for production...', '✓ 1204 modules transformed.', 'ERROR: Could not resolve "./missing" from src/main.ts', 'DEBUG cache hit 92%'];

// A stand-in encoder for the demo (an app passes qrcode-generator's): a fixed pattern from the text.
const fakeQr = (v: string) => Array.from({ length: 25 }, (_, y) => Array.from({ length: 25 }, (_, x) => {
  const finder = (cx: number, cy: number) => x >= cx && x < cx + 7 && y >= cy && y < cy + 7 && !(x > cx && x < cx + 6 && y > cy && y < cy + 6 && !(x > cx + 1 && x < cx + 5 && y > cy + 1 && y < cy + 5));
  if (finder(0, 0) || finder(18, 0) || finder(0, 18)) return true;
  if ((x < 8 && y < 8) || (x > 16 && y < 8) || (x < 8 && y > 16)) return false;
  return ((x * 31 + y * 17 + v.length * 7 + x * y) % 5) < 2;
}));

const CODE_TS = `// How long a run is kept, by plan.\nexport function keep(runs: Run[], plan: Plan) {\n  const days = 30;\n  const cutoff = Date.now() - days * DAY;\n  return runs.filter((r) => r.at > cutoff);\n}\n`;

/** The base CodeBlock and Diff, on the highlighter they share. */
export function CodePage() {
  const [layout, setLayout] = React.useState<'unified' | 'split'>('unified');
  return (
    <>
      <Section title="Code block" layer="base">
        <div className="grid gap-3 md:grid-cols-2">
          <CodeBlock title="retention.ts" language="ts" highlightLines={[3]} code={CODE_TS} />
          <div className="grid content-start gap-3">
            <CodeBlock language="bash" code={'npm run deploy --only atlas/portable-ui'} />
            <CodeBlock language="json" bare code={'{ "days": 90, "plan": "paid" }'} />
          </div>
        </div>
      </Section>

      <Section title="Two texts compared" layer="base">
        <div className="grid gap-3">
          <ChoiceRow value={layout} onValueChange={(v) => setLayout(v as 'unified')} aria-label="Layout" size="sm"><ChoiceRowItem value="unified">Unified</ChoiceRowItem><ChoiceRowItem value="split">Split</ChoiceRowItem></ChoiceRow>
          <Diff title="retention.ts" language="ts" layout={layout} before={CODE_TS} after={CODE_TS.replace('days = 30', 'days = plan === \'paid\' ? 90 : 30').replace('  return runs.filter', '  log.info(`keeping ${days} days`);\n  return runs.filter')} />
        </div>
      </Section>

    </>
  );
}

export function ContentPage() {
  const [layout, setLayout] = React.useState<'unified' | 'split'>('unified');
  const [log, setLog] = React.useState(LOG.slice(0, 4));
  const today = todayIso();
  const [day, setDay] = React.useState(today);
  const d = (n: number) => { const t = new Date(); t.setDate(t.getDate() + n); return t.toISOString().slice(0, 10); };
  const events: CalendarEvent[] = [
    { key: 'a', date: d(0), time: '07:00', title: 'Site audit', tone: 'ok', description: 'Completed' },
    { key: 'b', date: d(0), time: '09:30', title: 'Nightly build', tone: 'info', description: 'Running' },
    { key: 'c', date: d(0), time: '12:00', title: 'Backup', tone: 'ok' },
    { key: 'd', date: d(0), time: '18:00', title: 'Report', tone: 'neutral' },
    { key: 'e', date: d(-2), time: '07:00', title: 'Site audit', tone: 'bad', description: 'Failed' },
    { key: 'f', date: d(-5), time: '07:00', title: 'Site audit', tone: 'neutral', dashed: true, description: 'Did not run' },
    { key: 'g', date: d(3), title: 'Release 0.6', tone: 'warn', description: 'Due' },
  ];
  return (
    <>
      <Section title="Markdown" layer="derived">
        <div className="grid gap-5 md:grid-cols-2">
          <Markdown source={TEXT} variant="chat" />
          <pre className="overflow-x-auto rounded-lg border bg-muted p-3 font-mono text-[11.5px] leading-5 text-muted-foreground">{TEXT}</pre>
        </div>
      </Section>

      <Section title="Diff" layer="derived">
        <ChoiceRow value={layout} onValueChange={(v) => setLayout(v as 'unified')} aria-label="Layout" size="sm" className="mb-3"><ChoiceRowItem value="unified">Unified</ChoiceRowItem><ChoiceRowItem value="split">Split</ChoiceRowItem></ChoiceRow>
        <DiffView diff={DIFF} layout={layout} contextLines={1} />
      </Section>

      <Section title="Log" layer="derived">
        <div className="grid gap-3">
        <LogViewer label="Log of build 214" text={log.join('\n')} maxHeight={180} />
        <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={log.length >= LOG.length} onClick={() => setLog(LOG.slice(0, log.length + 1))}>Next line</Button><Button size="sm" variant="ghost" onClick={() => setLog(LOG.slice(0, 4))}>Start again</Button></div>
        </div>
      </Section>

      <Section title="Pictures and files" layer="derived">
        <div className="grid gap-4 sm:grid-cols-[14rem_1fr]">
          <ImageFrame src={PICTURE} alt="The kit's mark" checker zoomable className="h-40" />
          <AttachmentGallery items={[
            { name: 'board.svg', kind: 'image', url: PICTURE, size: 2_400, caption: 'The run board, drawn.' },
            { name: 'missing.png', kind: 'image', url: '/nothing-here.png', size: 81_000 },
            { name: 'release-notes.pdf', kind: 'pdf', url: '#', size: 1_240_000 },
            { name: 'walkthrough.mp4', kind: 'video', url: '#', size: 12_400_000 },
            { name: 'export.csv', kind: 'file', url: '#', size: 840 },
            { name: 'upload.zip', kind: 'file' },
          ]} />
        </div>
      </Section>

      <Section title="Calendar" layer="derived" wide>
        <div className="grid gap-4">
          <Calendar label="Automation schedule" anchor={today} events={events} selected={day} onSelectDay={setDay} />
          <Calendar label="Automation schedule" scale="agenda" anchor={addMonths(today, 0)} events={events} selected={day} onSelectDay={setDay} className="max-w-md" />
        </div>
      </Section>

      <Section title="Usage, battery, QR code" layer="derived">
        <div className="grid gap-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <UsageMeter label="CI minutes used" used={1_240} limit={2_000} unit="minutes" />
          <UsageMeter label="Storage used" used={9.1} limit={10} unit="GB" format={(n) => n.toFixed(1)} />
          <UsageMeter label="Seats used" used={12} limit={12} unit="seats" />
          <UsageMeter label="Previews" used={48} limit={null} unit="previews" />
        </div>
        <Row label="Battery"><Battery percent={86} /><Battery percent={15} /><Battery percent={6} /><Battery percent={40} charging /></Row>
        <Row label="QR code"><QRCode value="https://kfcahm03tqu58uql.instant.preview.example.com/" label="Opens the preview on your phone" size={120} encode={fakeQr} /><span className="text-xs text-muted-foreground">The demo draws a stand-in pattern; an app passes a real encoder.</span></Row>
        </div>
      </Section>
    </>
  );
}
