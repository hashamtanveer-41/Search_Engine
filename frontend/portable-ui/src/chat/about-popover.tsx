// AboutPopover: what a page is for at length, behind an (i) beside its actions, as the real app's PaneInfo: the page's head keeps a line,
// and the paragraphs open on a press (a wall of text over the list read badly on a phone).
//
//   <AboutPopover label="About shared files"><p>…</p></AboutPopover>
import * as React from 'react';
import { Info } from 'lucide-react';
import { Button } from '../base/button';
import { Popover, PopoverContent, PopoverTrigger } from '../base/popover';
import { cn } from '../lib/utils';

function AboutPopover({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="icon-sm" variant="ghost" aria-label={label} title={label} className="text-muted-foreground max-sm:size-10"><Info /></Button>
      </PopoverTrigger>
      <PopoverContent align="end" aria-label={label} className={cn('grid w-80 max-w-[calc(100vw-2rem)] gap-2 text-[13px]', className)}>{children}</PopoverContent>
    </Popover>
  );
}

export { AboutPopover };
