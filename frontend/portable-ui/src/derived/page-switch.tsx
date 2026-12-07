// PageSwitch: one page of several in the same place (a settings section, a step of a flow). A new page
// comes in with a fade of 100 ms and nothing else: no lift, no slide (30 Nov 2026: "no lift,
// ~100 ms"); the old one goes at once, and with reduced motion it simply changes.
//
//   <PageSwitch value={tab}>{pages[tab]}</PageSwitch>
import * as React from 'react';
import { cn } from '../lib/utils';

export interface PageSwitchProps extends React.ComponentProps<'div'> {
  /** The page shown: a new value brings a new page in. */
  value: string;
}

function PageSwitch({ value, className, children, ...props }: PageSwitchProps) {
  return (
    <div data-slot="page-switch" className={cn('grid min-w-0', className)} {...props}>
      <div key={value} data-slot="page-switch-page" className="min-w-0 animate-in fade-in-0 duration-100 ease-out motion-reduce:animate-none">{children}</div>
    </div>
  );
}

export { PageSwitch };
