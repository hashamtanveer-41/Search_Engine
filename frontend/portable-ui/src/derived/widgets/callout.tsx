// Lesson callouts, one per group purpose a lesson has:
// note, intuition, warning ("Watch out") and takeaway. Each is the kit's Alert (a bar down its start edge
// and a tint) in its purpose's colour, with its label and icon, so it reads without colour too. A takeaway
// asks first: the reader says it in their own words, then reveals it, in place (a Reveal: laid out from the
// start, so nothing moves when it shows).
import * as React from 'react';
import { CircleCheck, Info, Lightbulb, TriangleAlert, type LucideIcon } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '../alert';
import { Reveal } from '../reveal';
import { cn } from '../../lib/utils';

export type CalloutPurpose = 'note' | 'intuition' | 'warning' | 'takeaway';

const PURPOSES: Record<CalloutPurpose, { label: string; icon: LucideIcon; className: string }> = {
  note: { label: 'Note', icon: Info, className: 'border-s-info bg-info-soft [&>svg]:text-info *:data-[slot=alert-title]:text-info' },
  intuition: { label: 'Intuition', icon: Lightbulb, className: 'border-s-ex bg-ex-soft [&>svg]:text-ex *:data-[slot=alert-title]:text-ex' },
  warning: { label: 'Watch out', icon: TriangleAlert, className: 'border-s-tip bg-tip-soft [&>svg]:text-tip *:data-[slot=alert-title]:text-tip' },
  takeaway: { label: 'Takeaway', icon: CircleCheck, className: 'border-s-ok bg-ok-soft [&>svg]:text-ok *:data-[slot=alert-title]:text-ok' },
};

function Callout({ purpose, title, className, children, ...props }: React.ComponentProps<'aside'> & { purpose: CalloutPurpose; title?: string }) {
  const p = PURPOSES[purpose];
  const Icon = p.icon;
  return (
    <aside data-slot="callout" data-purpose={purpose} aria-label={title ?? p.label} className={className} {...props}>
      <Alert className={cn('text-[14.5px] leading-relaxed', p.className)}>
        <Icon aria-hidden />
        <AlertTitle data-slot="alert-title" className="ui-caption font-semibold">{title ?? p.label}</AlertTitle>
        <AlertDescription className="text-[14.5px] text-foreground">
          {purpose === 'takeaway'
            ? <Reveal className="min-h-16 w-full" prompt="Before you look: what is the one thing to remember here? Say it in a sentence." action="Show the takeaway">{children}</Reveal>
            : children}
        </AlertDescription>
      </Alert>
    </aside>
  );
}

export { Callout };
