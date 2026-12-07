// SwitchRow: words with a switch at their end, and the whole row turns the switch (2 Dec 2026: "should click anywhere here
// to turn that toggle"). It is a <label> around the switch, so a click or tap anywhere on the row is the switch's click; the hover is
// the row's. The title and what it does name the switch. Only the switch takes focus, so its ring is the one shown. A dangerous one
// (`danger`) has its title in the bad tone; `busy` and `disabled` keep it from turning.
//
//   <SwitchRow title="Automatic shutdown" description="Stops the box when nothing has run for an hour." checked={on} onCheckedChange={setOn} />
import * as React from 'react';
import { cn } from '../lib/utils';
import { Switch } from '../base/switch';
import { Spinner } from './spinner';

export interface SwitchRowProps extends Omit<React.ComponentProps<'label'>, 'title' | 'children'> {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** At the start, on the title's line: an agent's or a service's mark. */
  icon?: React.ReactNode;
  /** What is true now, under the description. */
  status?: React.ReactNode;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?(checked: boolean): void;
  disabled?: boolean;
  /** Busy: a spinner beside the switch, which does not turn (the row keeps its place while a change is saved). */
  busy?: boolean;
  /** The change was refused: the switch is marked invalid, under the status. */
  invalid?: boolean;
  /** A switch that does something hard to undo: its title in the bad tone. */
  danger?: boolean;
  size?: 'sm' | 'default';
  /** The switch's own name, where its title is not what it is called (otherwise the title names it). */
  'aria-label'?: string;
}

function SwitchRow({ title, icon, description, status, checked, defaultChecked, onCheckedChange, disabled = false, busy = false, invalid = false, danger = false, size, className, 'aria-label': ariaLabel, ...props }: SwitchRowProps) {
  const id = React.useId();
  const off = disabled || busy;
  return (
    <label
      data-slot="switch-row"
      data-danger={danger || undefined}
      data-disabled={off || undefined}
      data-busy={busy || undefined}
      // It reaches 8 px past its words on each side (-mx-2 px-2), so its words line up with the fields and rows around it and its
      // hover fills round them. Framed in a box of its own, give it that box's inset instead (`mx-0 px-3`).
      className={cn('-mx-2 flex items-start gap-4 rounded-md px-2 py-2 transition-colors pointer-coarse:min-h-11', off ? 'cursor-default opacity-60' : 'cursor-pointer hover:bg-accent', className)}
      {...props}
    >
      {icon && <span aria-hidden className="flex h-5 shrink-0 items-center">{icon}</span>}
      <span className="grid min-w-0 flex-1 gap-1">
        <span id={`${id}-t`} className={cn('text-sm font-medium', danger && 'text-bad')}>{title}</span>
        {description && <span id={`${id}-d`} className="text-[13px] leading-relaxed text-pretty text-muted-foreground">{description}</span>}
        {status && <span data-slot="switch-row-status" className="pt-0.5 text-[13px]">{status}</span>}
      </span>
      {busy && <Spinner size={14} className="mt-1 text-muted-foreground" />}
      <Switch
        size={size}
        checked={checked}
        defaultChecked={defaultChecked}
        onCheckedChange={onCheckedChange}
        disabled={off}
        aria-invalid={invalid || undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabel ? undefined : `${id}-t`}
        aria-describedby={description ? `${id}-d` : undefined}
        className="mt-0.5 shrink-0"
      />
    </label>
  );
}

export { SwitchRow };
