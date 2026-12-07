// Banner: something the page must say about itself, in a tone: a save failed (bad), the quota is near
// (warn), a deploy is running (info), a migration finished (ok). A title, what happened under it, what
// to do (hint), buttons to do it (actions), technical details folded away (code, with a copy button),
// and a close button when the page works without it (onDismiss). `variant="page"` is for when the
// page's only content is what failed: no box, centred where its empty state would be.
//
//   <Banner tone="warn" title="Quota at 88%" hint="Builds stop at 100%." actions={<Button size="sm" variant="outline">Upgrade</Button>} />
//   <Banner variant="page" title="Couldn't load the chat" code="HTTP 502 · GET /workspaces/12/chat/">The server didn't answer.</Banner>
import * as React from 'react';
import { ChevronRight, CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { cn } from '../lib/utils';
import type { Tone } from '../lib/tone';
import { Button } from '../base/button';
import { Fold, FoldContent, FoldTrigger } from '../base/fold';
import { Alert, AlertDescription, AlertTitle } from './alert';
import { CopyButton } from './copy-button';
import { Empty } from './empty';

export interface BannerProps extends Omit<React.ComponentProps<'div'>, 'title'> {
  tone?: Tone;
  /** `inline`: a tinted box over or in a page that still shows something. `page`: the page's only content. */
  variant?: 'inline' | 'page';
  title: React.ReactNode;
  /** What to do about it, under what happened. */
  hint?: React.ReactNode;
  /** Technical details ("HTTP 404 · GET /workspaces/12/chat/"), folded behind Details, with a copy button. */
  code?: string;
  /** In place of the tone's icon (offline: a crossed-out wifi). */
  icon?: React.ReactNode;
  /** Buttons that act on it, small. */
  actions?: React.ReactNode;
  /** It can be closed. Leave it out when it stands in for the page's content. */
  onDismiss?: () => void;
}

const ICON: Record<Tone, React.ReactElement> = {
  neutral: <Info />, info: <Info />, ok: <CircleCheck />, warn: <TriangleAlert />, bad: <CircleAlert />,
};
/** The page banner's icon, in its tone's soft circle (Empty's icon is muted). */
const PAGE_ICON: Record<Tone, string> = {
  neutral: '',
  info: '*:data-[slot=empty-icon]:bg-info-soft *:data-[slot=empty-icon]:text-info',
  ok: '*:data-[slot=empty-icon]:bg-ok-soft *:data-[slot=empty-icon]:text-ok',
  warn: '*:data-[slot=empty-icon]:bg-warn-soft *:data-[slot=empty-icon]:text-warn',
  bad: '*:data-[slot=empty-icon]:bg-bad-soft *:data-[slot=empty-icon]:text-bad',
};

function Details({ code }: { code: string }) {
  return (
    <Fold asChild><div data-slot="banner-details" className="grid justify-items-start gap-1.5">
      <FoldTrigger asChild={false} className="group/details inline-flex items-center gap-1 rounded-sm text-xs font-medium text-muted-foreground outline-none hover:text-foreground ui-focus">
        <ChevronRight aria-hidden className="size-3.5 transition-transform group-data-[state=open]/details:rotate-90" />Details
      </FoldTrigger>
      <FoldContent className="flex w-full max-w-full min-w-0 items-center gap-1 rounded-md border bg-background py-0.5 ps-2 pe-0.5">
        <code data-slot="banner-code" className="min-w-0 flex-1 truncate font-mono text-xs text-foreground" title={code}>{code}</code>
        <CopyButton text={code} label="Copy details" iconOnly variant="ghost" size="icon-xs" />
      </FoldContent>
    </div></Fold>
  );
}

function Banner({ tone = 'bad', variant = 'inline', title, hint, code, icon, actions, onDismiss, className, children, ...props }: BannerProps) {
  const glyph = icon ?? ICON[tone];
  if (variant === 'page') {
    return (
      <div data-slot="banner" data-tone={tone} data-variant="page" role="alert" className={className} {...props}>
        <Empty icon={glyph} title={title} className={PAGE_ICON[tone]}
          action={actions}>
          {(children || hint || code) && (
            <>
              {children}
              {hint && <p data-slot="banner-hint" className="mt-1">{hint}</p>}
              {code && <div className="mt-2 grid justify-items-center text-start *:justify-items-center"><Details code={code} /></div>}
            </>
          )}
        </Empty>
      </div>
    );
  }
  return (
    <Alert data-slot="banner" data-tone={tone} data-variant="inline" variant={tone === 'neutral' ? 'default' : tone}
      className={cn(onDismiss && 'pe-10', className)} {...props}>
      {glyph}
      <AlertTitle className="line-clamp-none">{title}</AlertTitle>
      {(children || hint || code || actions) && (
        <AlertDescription className="gap-1.5">
          {children && <div data-slot="banner-body">{children}</div>}
          {hint && <p data-slot="banner-hint" className="text-foreground">{hint}</p>}
          {code && <Details code={code} />}
          {actions && <div data-slot="banner-actions" className="mt-1 flex flex-wrap gap-2">{actions}</div>}
        </AlertDescription>
      )}
      {onDismiss && (
        <Button variant="ghost" size="icon-xs" aria-label="Dismiss" onClick={onDismiss} className="absolute top-2.5 right-2.5 text-muted-foreground">
          <X />
        </Button>
      )}
    </Alert>
  );
}

export { Banner };
