// Status: the small widgets that say a state (a dot, a spinner, a connection, a moment, a due date),
// and the banners that say what went wrong or what to know, with the errors they word.
import * as React from 'react';
import { Mail } from 'lucide-react';
import { Button } from '../../src/base/button';
import { Banner } from '../../src/derived/banner';
import { ConnectionStatus, type ConnectionState } from '../../src/derived/connection-status';
import { CopyButton } from '../../src/derived/copy-button';
import { DeadlineBadge } from '../../src/derived/deadline-badge';
import { ErrorBanner } from '../../src/derived/error-banner';
import { PermissionRequired } from '../../src/derived/permission-required';
import { Spinner } from '../../src/derived/spinner';
import { StatusDot } from '../../src/derived/status-dot';
import { Timestamp } from '../../src/derived/timestamp';
import { Row, Section } from '../parts';

const iso = (daysAhead: number) => { const d = new Date(); d.setDate(d.getDate() + daysAhead); return d.toISOString().slice(0, 10); };

export function StatusPage() {
  const [saving, setSaving] = React.useState(false);
  const [state, setState] = React.useState<ConnectionState>('live');
  const opened = React.useRef(Date.now());
  return (
    <>
      <Section title="Status dot" layer="derived">
        <Row label="With words"><StatusDot tone="ok">Online</StatusDot><StatusDot tone="info" working>Running</StatusDot><StatusDot tone="warn">Paused</StatusDot><StatusDot tone="bad">Failed</StatusDot><StatusDot tone="neutral" subdued>Off</StatusDot></Row>
        <Row label="Alone"><StatusDot tone="ok" aria-label="Online" /><StatusDot tone="info" working size="md" aria-label="Running" /><StatusDot tone="bad" size="md" aria-label="Failed" /></Row>
        <Row label="In a list">
          <ul className="grid w-full max-w-sm divide-y rounded-lg border text-sm">
            {([['ok', 'worker-1', 'Online'], ['info', 'worker-2', 'Building #214'], ['bad', 'worker-3', 'Lost 4 min ago']] as const).map(([t, n, s]) => (
              <li key={n} className="flex items-center gap-2.5 px-3 py-2"><StatusDot tone={t} working={t === 'info'} decorative /><span className="font-medium">{n}</span><span className="ml-auto text-xs text-muted-foreground">{s}</span></li>
            ))}
          </ul>
        </Row>
      </Section>

      <Section title="Spinner, connection" layer="derived">
        <Row label="Spinner"><Spinner /><Spinner size={20} className="text-info" label="Loading the chat" /><Spinner size={24} className="text-muted-foreground" /></Row>
        <Row label="In a button">
          <Button disabled={saving} onClick={() => { setSaving(true); setTimeout(() => setSaving(false), 1500); }}>{saving && <Spinner />}{saving ? 'Saving…' : 'Save'}</Button>
          <Button variant="outline" disabled><Spinner />Deploying</Button>
        </Row>
        <Row label="Connection">
          {(['live', 'polling', 'reconnecting', 'offline'] as const).map((s) => <ConnectionStatus key={s} state={s} />)}
        </Row>
        <Row label="As a pill">
          <ConnectionStatus state={state} variant="pill" />
          <Button size="xs" variant="outline" onClick={() => setState((s) => (['live', 'polling', 'reconnecting', 'offline'] as const)[(['live', 'polling', 'reconnecting', 'offline'].indexOf(s) + 1) % 4])}>Next state</Button>
        </Row>
      </Section>

      <Section title="Timestamp, deadline" layer="derived">
        <div className="text-sm">
        <Row label="Relative"><Timestamp value={opened.current} /><Timestamp value={Date.now() - 3 * 60_000} /><Timestamp value={Date.now() - 26 * 3_600_000} /><Timestamp value={Date.now() + 2 * 86_400_000} /></Row>
        <Row label="Formats"><Timestamp value={Date.now()} format="date" /><Timestamp value={Date.now()} format="datetime" /><Timestamp value={Date.now()} format="time" /><Timestamp value={Date.now()} format="seconds" /><Timestamp value="not a date" /></Row>
        <Row label="Deadlines"><DeadlineBadge deadline={iso(-3)} /><DeadlineBadge deadline={iso(0)} /><DeadlineBadge deadline={iso(1)} /><DeadlineBadge deadline={iso(3)} /><span className="text-xs text-muted-foreground">(a week off, or done: nothing)</span><DeadlineBadge deadline={iso(7)} /></Row>
        </div>
      </Section>

      <Section title="Banners" layer="derived">
        <div className="grid gap-3">
          <Banner tone="info" title="Deploying preview #42" onDismiss={() => undefined}>Two of three parts are up.</Banner>
          <Banner tone="ok" title="Migration finished">1,204 rows moved.</Banner>
          <Banner tone="warn" title="Quota at 88%" hint="Builds stop at 100%." actions={<Button size="sm" variant="outline">See usage</Button>} />
          <Banner tone="bad" title="Push refused" code="remote: main is protected · git push origin main">Pushes to protected branches are refused.</Banner>
          <Banner tone="neutral" icon={<Mail />} title="Invites go out by email" onDismiss={() => undefined} />
        </div>
      </Section>

      <Section title="Errors, worded" layer="derived">
        <div className="grid gap-3">
          <ErrorBanner error={{ status: 502, method: 'GET', url: '/workspaces/12/chat/' }} action="load the chat" onRetry={() => new Promise((r) => setTimeout(r, 1200))} />
          <ErrorBanner error={{ status: 403, method: 'POST', url: '/deploy/' }} action="start the deploy" dismissible />
          <ErrorBanner error={{ status: 422, message: 'The branch name has a space in it.' }} action="rename the branch" />
          <ErrorBanner error={new TypeError('Failed to fetch')} action="refresh the runs" variant="stale" onRetry={() => undefined} dismissible />
          <ErrorBanner error="The file is over 50 MB." />
        </div>
      </Section>

      <Section title="A page that failed, a page you can't open" layer="derived">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border"><ErrorBanner variant="page" error={{ status: 503, url: '/runs/' }} action="load the runs" onRetry={() => undefined} /></div>
          <div className="rounded-lg border"><PermissionRequired what="Cloud accounts" permission="Can manage deployments" /></div>
        </div>
      </Section>

      <Section title="Copy button" layer="derived">
        <Row label="Labelled"><CopyButton text="git checkout 7e5905b" /><CopyButton text="https://example.com/i/42" label="Copy link" variant="ghost" /></Row>
        <Row label="Icon only"><CopyButton text="7e5905b2d" label="Copy commit id" iconOnly variant="ghost" /><CopyButton text={() => `made when pressed`} label="Copy" iconOnly /></Row>
      </Section>
    </>
  );
}
