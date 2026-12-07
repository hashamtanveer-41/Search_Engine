// ErrorBanner: a failure that stays on screen, for whatever was caught. It words the error
// (describeError: a title from what was being done, why, what to do, the technical line in Details),
// picks the tone (warn when waiting will help: offline, rate limited, the server away; bad otherwise),
// offers Try again when trying again can help, and draws nothing while there is no error.
//
//   <ErrorBanner error={error} action="load the chat" onRetry={reload} />
//   <ErrorBanner error={error} action="refresh the runs" variant="stale" onRetry={reload} dismissible />
//
// `variant`: `inline` (a box over a page that still works), `page` (nothing else of the page loaded:
// centred where its empty state would be), `stale` (the last copy is on screen and only a refresh
// failed: one quiet line, the reason in its tooltip). `dismissible` hides it until a new error comes;
// `onShown` hears of each new error once (to report it).
import * as React from 'react';
import { RotateCcw, TriangleAlert, WifiOff } from 'lucide-react';
import { cn } from '../lib/utils';
import { TONE_TEXT, type Tone } from '../lib/tone';
import { Button } from '../base/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '../base/tooltip';
import { Banner } from './banner';
import { Spinner } from './spinner';
import { describeError, type DescribedError } from './describe-error';

export interface ErrorBannerProps extends Omit<React.ComponentProps<'div'>, 'title'> {
  /** Whatever was caught. Nothing is drawn while it is falsy. */
  error: unknown;
  /** What was being done, as a verb phrase: "load the chat". */
  action?: string;
  /** Adds Try again, when trying again can help. */
  onRetry?: () => unknown;
  retryLabel?: string;
  /** The person can close it; it comes back with the next error. */
  dismissible?: boolean;
  /** The caller holds whether it is shown. */
  onDismiss?: () => void;
  /** In place of the tone it picks. */
  tone?: Tone;
  variant?: 'inline' | 'page' | 'stale';
  /** An app's own wording for its own errors. */
  describe?: (error: unknown, action?: string) => DescribedError;
  /** Each new error, once, however often it is drawn. */
  onShown?: (described: DescribedError, error: unknown) => void;
}

const WAIT: DescribedError['kind'][] = ['offline', 'rate_limited', 'unavailable'];

function ErrorBanner({ error, action, onRetry, retryLabel = 'Try again', dismissible = false, onDismiss, tone, variant = 'inline', describe = describeError, onShown, className, children, ...props }: ErrorBannerProps) {
  const [hidden, setHidden] = React.useState<unknown>(null);
  const [retrying, setRetrying] = React.useState(false);
  const described = React.useMemo(() => (error ? describe(error, action) : null), [error, action, describe]);
  const told = React.useRef<unknown>(null);
  React.useEffect(() => {
    if (!error || !described || told.current === error) return;
    told.current = error;
    onShown?.(described, error);
  }, [error, described, onShown]);
  if (!error || !described || hidden === error) return null;

  // In a finally, so a retry that throws does not leave the button spinning.
  const retry = async () => {
    if (!onRetry || retrying) return;
    setRetrying(true);
    try { await onRetry(); } catch { /* the next error comes in through `error` */ } finally { setRetrying(false); }
  };
  const close = onDismiss ?? (dismissible ? () => setHidden(error) : undefined);
  const shown: Tone = tone ?? (WAIT.includes(described.kind) ? 'warn' : 'bad');
  const canRetry = onRetry !== undefined && described.retryable;
  const offline = described.kind === 'offline';

  if (variant === 'stale') {
    const why = [described.reason, described.hint, described.code].filter(Boolean).join('\n');
    return (
      <div data-slot="error-banner" data-variant="stale" data-tone={shown} role="status" className={cn('flex min-w-0 items-center gap-2 text-xs text-muted-foreground', className)} {...props}>
        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={0} className="inline-flex min-w-0 items-center gap-1.5 rounded-sm outline-none ui-focus">
              {offline ? <WifiOff aria-hidden className={cn('size-3.5 shrink-0', TONE_TEXT[shown])} /> : <TriangleAlert aria-hidden className={cn('size-3.5 shrink-0', TONE_TEXT[shown])} />}
              <span className="truncate">{offline || described.kind === 'unavailable' ? 'Offline: showing the last copy' : `Couldn’t ${action ?? 'refresh'}: showing the last copy`}</span>
            </span>
          </TooltipTrigger>
          {why && <TooltipContent className="max-w-xs whitespace-pre-line">{why}</TooltipContent>}
        </Tooltip>
        {canRetry && <Button size="xs" variant="link" className="h-auto px-0" disabled={retrying} onClick={() => void retry()}>{retrying ? 'Trying…' : retryLabel}</Button>}
        {close && <Button size="xs" variant="link" className="h-auto px-0 text-muted-foreground" onClick={close}>Hide</Button>}
      </div>
    );
  }

  return (
    <Banner data-slot="error-banner" tone={shown} variant={variant} title={described.title} hint={described.hint || undefined}
      code={described.code || undefined} icon={offline ? <WifiOff /> : undefined} onDismiss={close} className={className}
      actions={canRetry ? (
        <Button size="sm" variant="outline" disabled={retrying} onClick={() => void retry()}>
          {retrying ? <Spinner /> : <RotateCcw />}{retrying ? 'Trying…' : retryLabel}
        </Button>
      ) : undefined}
      {...props}>
      {(described.reason || children) && <>{described.reason}{children && <div className="mt-1.5">{children}</div>}</>}
    </Banner>
  );
}

export { ErrorBanner };
