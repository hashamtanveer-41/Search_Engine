// Inputs: the fields that take more than text: a password and a stored secret, a number, a date and a
// time, files, pairs of names and values, several things from a list, tags, a quick-add line, and a
// button that asks twice.
import { Keys } from '../../src/keys';
import * as React from 'react';
import { Button } from '../../src/base/button';
import { Field } from '../../src/derived/field';
import { PasswordField, SecretField } from '../../src/derived/password-field';
import { NumberField } from '../../src/derived/number-field';
import { DatePicker } from '../../src/derived/date-picker';
import { MonthGrid, todayIso } from '../../src/derived/month-grid';
import { TimePicker } from '../../src/derived/time-picker';
import { DropZone, FileInput, type RejectedFile } from '../../src/derived/file-input';
import { KeyValueEditor, type KeyValueRow } from '../../src/derived/key-value-editor';
import { Listbox } from '../../src/derived/listbox';
import { MultiSelect, TagInput } from '../../src/derived/multi-select';
import { QuickAddField, type QuickAddParse } from '../../src/derived/quick-add-field';
import { ConfirmButton } from '../../src/derived/confirm-button';
import { StatusDot } from '../../src/derived/status-dot';
import { notify } from '../../src/derived/notify';
import { Row, Section } from '../parts';

const PEOPLE = [
  { value: 'priya', label: 'Priya Shah', detail: 'priya@example.com' },
  { value: 'omar', label: 'Omar Khan', detail: 'omar@example.com' },
  { value: 'lena', label: 'Lena Fischer', detail: 'lena@example.com' },
  { value: 'sam', label: 'Sam Lee', detail: 'sam@example.com' },
];
const KNOWN = new Map([['@priya', 'Priya'], ['@omar', 'Omar'], ['!high', 'High priority'], ['!low', 'Low priority'], ['#docs', 'Docs']]);
function readTask(text: string): QuickAddParse {
  const words = text.split(/\s+/).filter((w) => /^[@!#]\w+/.test(w));
  return {
    tokens: words.filter((w) => KNOWN.has(w)).map((w) => ({ key: w, label: KNOWN.get(w)! })),
    unknown: words.filter((w) => !KNOWN.has(w)).map((w) => ({ key: w, label: w.startsWith('@') ? `No one called ${w}` : `Unknown ${w}` })),
  };
}
const said = (r: RejectedFile[]) => notify({ tone: 'warning', title: `${r.length} file${r.length > 1 ? 's' : ''} refused`, description: r.map((x) => `${x.file.name}: ${x.reason === 'size' ? 'too big' : x.reason === 'type' ? 'not a type it takes' : 'one too many'}`).join(', ') });

export function InputsPage() {
  const [pw, setPw] = React.useState('');
  const [secret, setSecret] = React.useState('');
  const [removed, setRemoved] = React.useState(false);
  const [days, setDays] = React.useState<number | null>(30);
  const [ratio, setRatio] = React.useState<number | null>(0.5);
  const [due, setDue] = React.useState('');
  const [day, setDay] = React.useState(todayIso());
  const [at, setAt] = React.useState('09:30');
  const [vars, setVars] = React.useState<KeyValueRow[]>([{ key: 'NODE_ENV', value: 'production' }, { key: 'PORT', value: '8080' }]);
  const [who, setWho] = React.useState<string[]>(['priya']);
  const [stage, setStage] = React.useState('review');
  const [labels, setLabels] = React.useState<string[]>(['bug', 'docs']);
  const [tags, setTags] = React.useState<string[]>(['ui']);
  const [task, setTask] = React.useState('Ship the archive @priya !high @sam');
  const [files, setFiles] = React.useState<string[]>([]);
  return (
    <>
      <Section title="Password, secret" layer="derived">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Password" hint="At least 12 characters."><PasswordField value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></Field>
          <Field label="API key" hint="A saved key can’t be shown again, only replaced."><SecretField stored savedAt="3 days ago" value={secret} onValueChange={setSecret} removed={removed} onRemovedChange={setRemoved} /></Field>
        </div>
      </Section>

      <Section title="Number, date, time" layer="derived">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Keep logs for" hint={<>1 to 365 days. <Keys combo="Up" /> <Keys combo="Down" /> step it; <Keys combo="Shift+Up" /> by ten.</>}><NumberField value={days} onValueChange={setDays} min={1} max={365} suffix="days" /></Field>
          <Field label="Sample rate" optional><NumberField value={ratio} onValueChange={setRatio} min={0} max={1} step={0.05} allowEmpty steppers={false} /></Field>
          <Field label="Due"><DatePicker value={due} onValueChange={setDue} min={todayIso()} clearable /></Field>
          <Field label="Starts at" hint="Type it (930, 9:30 pm) or pick it."><TimePicker value={at} onValueChange={setAt} /></Field>
        </div>
        <div className="mt-4 flex flex-wrap items-start gap-6">
          <MonthGrid value={day} onSelect={setDay} className="rounded-lg border bg-card p-2" />
          <p className="text-sm text-muted-foreground">The month on its own: {day}. Arrows move a day or a week, Page Up and Down a month.</p>
        </div>
      </Section>

      <Section title="Files" layer="derived">
        <Row label="Button">
          <FileInput multiple accept={['image/*', '.pdf']} maxSize={5_000_000} onFiles={(f) => setFiles((x) => [...x, ...f.map((y) => y.name)])} onReject={said}>Upload slides</FileInput>
          <FileInput directory onFiles={(f) => setFiles((x) => [...x, `${f.length} files from a folder`])} onReject={said} />
          <FileInput busy onFiles={() => undefined}>Uploading…</FileInput>
        </Row>
        <DropZone multiple maxFiles={3} onFiles={(f) => setFiles((x) => [...x, ...f.map((y) => y.name)])} onReject={said} hint="Drop up to three files here, or" />
        {files.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Taken: {files.join(', ')}</p>}
      </Section>

      <Section title="Names and values" layer="derived">
        <KeyValueEditor rows={vars} onRowsChange={setVars} keyPattern={/^[A-Z_][A-Z0-9_]*$/} />
      </Section>

      <Section title="Several from a list, tags, a list to pick from" layer="derived">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Assignees"><MultiSelect values={who} onValuesChange={setWho} options={PEOPLE} /></Field>
          <Field label="Labels" hint="At most three."><MultiSelect values={labels} onValuesChange={setLabels} maxSelected={3} options={['bug', 'docs', 'ui', 'backend', 'urgent'].map((v) => ({ value: v, label: v }))} /></Field>
          <Field label="Tags" hint="Enter or a comma adds one; lower case, no spaces."><TagInput tags={tags} onTagsChange={setTags} lower suggestions={['ui', 'design', 'docs', 'release']} validate={(t) => (/\s/.test(t) ? 'A tag has no spaces' : null)} /></Field>
          <div className="grid gap-1.5">
            <span className="text-sm font-medium">Stage</span>
            <Listbox label="Stage" className="rounded-lg border bg-card" value={stage} onSelect={setStage} options={[
              { value: 'todo', label: 'To do', leading: <StatusDot tone="neutral" decorative />, hint: 12, group: 'Open' },
              { value: 'doing', label: 'In progress', leading: <StatusDot tone="info" decorative />, hint: 4, group: 'Open' },
              { value: 'review', label: 'In review', leading: <StatusDot tone="warn" decorative />, hint: 2, group: 'Open' },
              { value: 'done', label: 'Done', leading: <StatusDot tone="ok" decorative />, hint: 31, group: 'Closed' },
              { value: 'dropped', label: 'Dropped', leading: <StatusDot tone="neutral" subdued decorative />, description: 'Not to be done', group: 'Closed', disabled: true },
            ]} />
          </div>
        </div>
      </Section>

      <Section title="Quick add, confirm" layer="derived">
        <QuickAddField aria-label="Add a task" value={task} onValueChange={setTask} parse={readTask} context="Under “Ship the archive”"
          onSubmit={(t) => { notify({ tone: 'success', title: 'Task added', description: t }); setTask(''); }} onMore={() => notify({ title: 'The full form opens here' })} />
        <Row label="Ask twice">
          <ConfirmButton confirmLabel="Confirm reject" onConfirm={() => notify({ tone: 'error', title: 'Job 12 rejected' })}>Reject</ConfirmButton>
          <ConfirmButton variant="ghost" confirmLabel="Remove access?" onConfirm={() => notify({ title: 'Access removed' })}>Remove access</ConfirmButton>
          <ConfirmButton busy confirmLabel="" onConfirm={() => undefined}>Rejecting…</ConfirmButton>
          <Button variant="ghost" disabled>Not yet</Button>
        </Row>
      </Section>
    </>
  );
}
