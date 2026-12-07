// Reveal: something to work out before looking (a solution, a takeaway, a hint). It is laid out from the
// start, blurred under a cover that asks first and holds the button, so showing it changes nothing around
// it: no layout shift (30 Nov 2026). Hidden, it is out of reach (inert, and not read out);
// shown, the cover fades and it sharpens. Printed, it is always shown.
//
//   <Reveal prompt="Try it first, then look." action="Show the solution">{steps}</Reveal>
import * as React from 'react';
import { Eye } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from '../base/button';

export interface RevealProps extends Omit<React.ComponentProps<'div'>, 'prompt'> {
  /** On the cover, over the blurred content. */
  prompt?: React.ReactNode;
  /** The cover's button; none when there is nothing the reader can do yet (it is shown from outside). */
  action?: string;
  /** Controlled; or it holds its own. */
  shown?: boolean;
  onShownChange?(shown: boolean): void;
}

function Reveal({ prompt, action, shown: given, onShownChange, className, children, ...props }: RevealProps) {
  const [own, setOwn] = React.useState(false);
  const shown = given ?? own;
  const show = () => { if (given === undefined) setOwn(true); onShownChange?.(true); };
  return (
    <div data-slot="reveal" data-shown={shown || undefined} className={cn('relative isolate grid min-h-24', className)} {...props}>
      <div inert={!shown || undefined} aria-hidden={!shown || undefined}
        className={cn('min-w-0 transition-[filter,opacity] duration-(--dur-quick) print:blur-none print:opacity-100', !shown && 'pointer-events-none blur-[6px] opacity-60 select-none')}>
        {children}
      </div>
      <div className={cn('absolute inset-0 grid place-content-center justify-items-center gap-2 p-3 text-center transition-opacity duration-(--dur-quick) print:hidden', shown && 'pointer-events-none opacity-0')}
        aria-hidden={shown || undefined}>
        {prompt && <p className="max-w-sm text-sm text-muted-foreground">{prompt}</p>}
        {action && <Button size="sm" variant="outline" className="bg-card" tabIndex={shown ? -1 : undefined} onClick={show}><Eye />{action}</Button>}
      </div>
    </div>
  );
}

export { Reveal };
