// SplitButton: a button with a chevron beside it, one control: the main part does the usual thing (Visit web, Copy the review link) and the
// chevron opens what else can be done with it, as a menu (`menu`: DropdownMenu entries) or a panel (`popover`: a PopoverContent). The
// main part is any of the kit's buttons (a Button, a CopyButton) passed as the child, in the same variant and size as the chevron; the two
// read as one, with a rule between them (3 Dec 2026: "combine the buttons into one with menu like the [Visit] one").
//
//   <SplitButton size="sm" moreLabel="Choose what Visit opens" popover={<PopoverContent>…</PopoverContent>}><Button size="sm">Visit web</Button></SplitButton>
//   <SplitButton size="sm" variant="outline" moreLabel="Sharing" menu={<DropdownMenuItem>Stop sharing</DropdownMenuItem>}><CopyButton … /></SplitButton>
import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { Button } from '../base/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '../base/dropdown-menu';
import { Popover, PopoverTrigger } from '../base/popover';
import { cn } from '../lib/utils';

export interface SplitButtonProps extends Omit<React.ComponentProps<'span'>, 'children' | 'popover'> {
  /** The main part: one of the kit's buttons, in `variant` and `size`. */
  children: React.ReactElement;
  /** The main part's variant, for the chevron to match: the solid one (default) or outline. */
  variant?: 'default' | 'outline';
  size?: 'sm' | 'default';
  /** The chevron's name ("Choose what Visit opens", "Sharing"). */
  moreLabel: string;
  /** DropdownMenu entries the chevron opens. */
  menu?: React.ReactNode;
  /** Or a PopoverContent it opens (a small form). */
  popover?: React.ReactNode;
  open?: boolean;
  onOpenChange?(open: boolean): void;
  /** The chevron off (the main part says for itself). */
  disabled?: boolean;
}

function SplitButton({ children, variant = 'default', size = 'sm', moreLabel, menu, popover, open, onOpenChange, disabled, className, ...props }: SplitButtonProps) {
  const more = (
    <Button variant={variant} size={size} aria-label={moreLabel} disabled={disabled} data-split-button-more
      className={cn('rounded-s-none px-1.5 focus-visible:z-10', variant === 'default' ? 'border-s border-s-primary-press' : '-ms-px')}><ChevronDown /></Button>
  );
  return (
    <span {...props} data-slot="split-button" data-variant={variant} className={cn('inline-flex [&>:first-child]:rounded-e-none [&>:first-child]:focus-visible:z-10', className)}>
      {children}
      {menu ? (
        <DropdownMenu open={open} onOpenChange={onOpenChange}>
          <DropdownMenuTrigger asChild>{more}</DropdownMenuTrigger>
          <DropdownMenuContent align="end">{menu}</DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <Popover open={open} onOpenChange={onOpenChange}>
          <PopoverTrigger asChild>{more}</PopoverTrigger>
          {popover}
        </Popover>
      )}
    </span>
  );
}

export { SplitButton };
