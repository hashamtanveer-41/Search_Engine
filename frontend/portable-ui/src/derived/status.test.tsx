// The status widgets: a dot, a spinner, a copy button, banners and the errors they word, a page you
// can't open, a moment, a due date, a connection.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TooltipProvider } from '../base/tooltip';
import { StatusDot } from './status-dot';
import { Spinner } from './spinner';
import { CopyButton } from './copy-button';
import { Banner } from './banner';
import { describeError } from './describe-error';
import { ErrorBanner } from './error-banner';
import { PermissionRequired } from './permission-required';
import { relativeTime, Timestamp } from './timestamp';
import { DeadlineBadge, daysUntil } from './deadline-badge';
import { ConnectionStatus } from './connection-status';

afterEach(() => { cleanup(); vi.useRealTimers(); });
const tip = (ui: React.ReactElement) => render(<TooltipProvider>{ui}</TooltipProvider>);

describe('StatusDot', () => {
  it('says its state in words, by name, or not at all beside words', () => {
    render(<><StatusDot tone="ok">Online</StatusDot><StatusDot tone="bad" aria-label="Failed" /><StatusDot tone="info" decorative /></>);
    expect(screen.getByText('Online').closest('[data-slot=status-dot]')!.getAttribute('data-tone')).toBe('ok');
    expect(screen.getByRole('img', { name: 'Failed' })).toBeTruthy();
    expect(document.querySelectorAll('[data-slot=status-dot][aria-hidden=true]').length).toBe(1);
  });
  it('draws a spinner, in its tone, when working, and a dot otherwise', () => {
    const { container } = render(<><StatusDot tone="info" working aria-label="Running" /><StatusDot tone="ok" aria-label="Online" /></>);
    expect(container.querySelector('[data-slot=status-dot-light]')!.className).toContain('text-info');
    expect(container.querySelectorAll('[data-slot=spinner]').length).toBe(1);
    expect(container.querySelector('[class*=animate-ping], [class*=animate-pulse]')).toBeNull();
  });
});

describe('Spinner', () => {
  it('is a status with a label, decoration without', () => {
    render(<><Spinner label="Loading the chat" /><Spinner /></>);
    expect(screen.getByRole('status').textContent).toBe('Loading the chat');
    expect(document.querySelectorAll('[data-slot=spinner][aria-hidden=true]').length).toBe(1);
  });
  it('keeps its own size inside a button', () => {
    const { container } = render(<Spinner size={24} />);
    expect((container.firstChild as HTMLElement).style.getPropertyValue('--spinner')).toBe('24px');
    expect(container.querySelector('svg')!.getAttribute('class')).toContain('size-(--spinner)');
  });
});

describe('CopyButton', () => {
  const clip = (writeText: (t: string) => Promise<void>) => Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  it('copies the text, says Copied, then goes back', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn(() => Promise.resolve());
    clip(writeText);
    const onCopy = vi.fn();
    render(<CopyButton text="7e5905b" onCopy={onCopy} />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Copy' })); });
    expect(writeText).toHaveBeenCalledWith('7e5905b');
    expect(onCopy).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy();
    await act(async () => { vi.advanceTimersByTime(2000); });
    expect(screen.getByRole('button', { name: 'Copy' })).toBeTruthy();
  });
  it('makes the text when pressed, and says when the clipboard refuses', async () => {
    clip(() => Promise.reject(new Error('denied')));
    const onError = vi.fn();
    render(<CopyButton text={() => 'later'} label="Copy commit id" iconOnly onError={onError} />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Copy commit id' })); });
    expect(onError).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Copy failed' })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('Copy failed');
  });
});

describe('Banner', () => {
  it('draws its tone, hint, actions and a close button when it can be closed', () => {
    const onDismiss = vi.fn();
    render(<Banner tone="warn" title="Quota at 88%" hint="Builds stop at 100%." actions={<button>See usage</button>} onDismiss={onDismiss} />);
    const b = screen.getByRole('alert');
    expect(b.getAttribute('data-tone')).toBe('warn');
    expect(b.textContent).toContain('Builds stop at 100%.');
    expect(screen.getByRole('button', { name: 'See usage' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onDismiss).toHaveBeenCalled();
  });
  it('folds technical details behind Details', () => {
    render(<Banner title="Push refused" code="HTTP 403 · POST /push/" />);
    expect(screen.queryByText('HTTP 403 · POST /push/')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    expect(screen.getByText('HTTP 403 · POST /push/')).toBeTruthy();
  });
  it('has no close button when it stands in for the page', () => {
    render(<Banner variant="page" title="Couldn't load the runs" />);
    expect(screen.getByRole('alert').getAttribute('data-variant')).toBe('page');
    expect(screen.queryByRole('button', { name: 'Dismiss' })).toBeNull();
  });
});

describe('describeError', () => {
  it('words each kind of failure, with what was being done as the title', () => {
    expect(describeError({ status: 502, method: 'GET', url: '/chat/' }, 'load the chat')).toMatchObject({ kind: 'unavailable', title: 'Couldn’t load the chat', code: 'HTTP 502 · GET /chat/', retryable: true });
    expect(describeError({ status: 401 })).toMatchObject({ kind: 'signed_out', retryable: false });
    expect(describeError({ status: 403 })).toMatchObject({ kind: 'forbidden', retryable: false });
    expect(describeError({ status: 429 })).toMatchObject({ kind: 'rate_limited', retryable: true });
    expect(describeError({ status: 500 })).toMatchObject({ kind: 'server' });
    expect(describeError(new TypeError('Failed to fetch'))).toMatchObject({ kind: 'offline' });
  });
  it('keeps a server’s own reason for a refused request, and a plain message as the title', () => {
    expect(describeError({ status: 422, message: 'The name has a space in it.' }, 'rename it').reason).toBe('The name has a space in it.');
    expect(describeError('The file is over 50 MB.')).toMatchObject({ title: 'The file is over 50 MB.', reason: '' });
  });
});

describe('ErrorBanner', () => {
  it('draws nothing without an error', () => {
    const { container } = render(<ErrorBanner error={null} action="load" />);
    expect(container.innerHTML).toBe('');
  });
  it('is warn when waiting will help, bad otherwise, and offers Try again only when it can help', () => {
    render(<><ErrorBanner error={{ status: 503 }} action="load the runs" onRetry={() => undefined} /><ErrorBanner error={{ status: 403 }} action="deploy" onRetry={() => undefined} /></>);
    const [wait, refused] = screen.getAllByRole('alert');
    expect(wait.getAttribute('data-tone')).toBe('warn');
    expect(refused.getAttribute('data-tone')).toBe('bad');
    expect(screen.getAllByRole('button', { name: /Try again/ }).length).toBe(1);
  });
  it('tries again, and the button is not stuck when the retry throws', async () => {
    let fail!: (e: Error) => void;
    const onRetry = vi.fn(() => new Promise((_, rej) => { fail = rej; }));
    render(<ErrorBanner error={{ status: 500 }} onRetry={onRetry} />);
    fireEvent.click(screen.getByRole('button', { name: /Try again/ }));
    expect(screen.getByRole('button', { name: /Trying/ }).hasAttribute('disabled')).toBe(true);
    await act(async () => { fail(new Error('still down')); });
    expect(screen.getByRole('button', { name: /Try again/ }).hasAttribute('disabled')).toBe(false);
  });
  it('closes until a new error comes, and tells of each error once', () => {
    const onShown = vi.fn();
    const first = { status: 500 };
    const { rerender } = render(<ErrorBanner error={first} dismissible onShown={onShown} />);
    rerender(<ErrorBanner error={first} dismissible onShown={onShown} />);
    expect(onShown).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('alert')).toBeNull();
    rerender(<ErrorBanner error={{ status: 500 }} dismissible onShown={onShown} />);
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(onShown).toHaveBeenCalledTimes(2);
  });
  it('is one quiet line when the last copy is still on screen', () => {
    tip(<ErrorBanner error={new TypeError('Failed to fetch')} action="refresh the runs" variant="stale" onRetry={() => undefined} dismissible />);
    const line = screen.getByRole('status');
    expect(line.getAttribute('data-variant')).toBe('stale');
    expect(line.textContent).toContain('Offline: showing the last copy');
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('PermissionRequired', () => {
  it('says what, which permission and who grants it', () => {
    render(<PermissionRequired what="Cloud accounts" permission="Can manage deployments" />);
    expect(screen.getByText('You can’t open Cloud accounts')).toBeTruthy();
    expect(document.body.textContent).toContain('It needs the Can manage deployments permission. An organization owner can grant it');
  });
});

describe('Timestamp', () => {
  const now = Date.UTC(2026, 10, 29, 12, 0, 0);
  it('words a moment relative to now', () => {
    expect(relativeTime(now - 10_000, now, 'en')).toBe('just now');
    expect(relativeTime(now - 3 * 60_000, now, 'en')).toBe('3 min. ago');
    expect(relativeTime(now - 26 * 3_600_000, now, 'en')).toBe('yesterday');
    expect(relativeTime(now + 2 * 86_400_000, now, 'en')).toBe('in 2 days');
  });
  it('is a <time> with the exact moment, and shows the empty mark for nothing or nonsense', () => {
    tip(<><Timestamp value={now - 3 * 60_000} now={now} locale="en" /><Timestamp value="not a date" /><Timestamp value={null} empty="never" /></>);
    const t = document.querySelector('time')!;
    expect(t.getAttribute('datetime')).toBe(new Date(now - 3 * 60_000).toISOString());
    expect(t.textContent).toBe('3 min. ago');
    expect(screen.getByText('—')).toBeTruthy();
    expect(screen.getByText('never')).toBeTruthy();
  });
  it('writes a date when asked', () => {
    render(<Timestamp value={now} format="date" locale="en-GB" tooltip={false} />);
    expect(document.querySelector('time')!.textContent).toBe('29 Nov 2026');
  });
});

describe('DeadlineBadge', () => {
  const today = new Date(2026, 10, 29);
  it('counts whole days in the local calendar', () => {
    expect(daysUntil('2026-12-01', today)).toBe(2);
    expect(daysUntil('2026-11-26', today)).toBe(-3);
    expect(daysUntil('soon', today)).toBeNull();
  });
  it('is warn when near, bad when past, and nothing when far, none or done', () => {
    const { container, rerender } = render(<DeadlineBadge deadline="2026-12-01" today={today} />);
    expect(container.textContent).toBe('Due in 2 days');
    expect(container.querySelector('[data-slot=deadline-badge]')!.getAttribute('data-tone')).toBe('warn');
    rerender(<DeadlineBadge deadline="2026-11-26" today={today} />);
    expect(container.textContent).toBe('Overdue 3 days');
    expect(container.querySelector('[data-slot=deadline-badge]')!.getAttribute('data-tone')).toBe('bad');
    rerender(<DeadlineBadge deadline="2026-11-30" today={today} />);
    expect(container.textContent).toBe('Due tomorrow');
    for (const p of [{ deadline: '2026-12-10' }, { deadline: null }, { deadline: '2026-11-30', done: true }]) {
      rerender(<DeadlineBadge {...p} today={today} />);
      expect(container.innerHTML).toBe('');
    }
  });
});

describe('ConnectionStatus', () => {
  it('says each state in its word and tone', () => {
    const { container, rerender } = render(<ConnectionStatus state="live" />);
    expect(container.textContent).toBe('Live');
    rerender(<ConnectionStatus state="reconnecting" labels={{ reconnecting: 'Back soon' }} />);
    expect(container.textContent).toBe('Back soon');
    expect(container.querySelector('[data-slot=status-dot]')!.getAttribute('data-tone')).toBe('warn');
    expect(container.querySelector('[data-slot=spinner]')).toBeTruthy();
  });
});
