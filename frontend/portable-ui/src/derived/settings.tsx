// Settings: a page of them is a column of SettingsRows: a title, what it does, the control at the
// right in line with the title (a switch, a button), what is true now on a line of its own, and room
// under them for what needs the width (a token, a form). SettingsHeader heads a group of them (in
// the bad tone for the dangerous ones); SettingsNav moves between the groups, a list down the side
// on a wide screen and a row of tabs on a phone, each at least 40px tall where it is tapped.
//
//   <SettingsRow title="Email me when a run fails" description="One email per failure." control={<Switch aria-label="Email on failure" />} />
import * as React from 'react';
import { cn } from '../lib/utils';
import { Button } from '../base/button';
import { Switch } from '../base/switch';
import { SwitchRow } from './switch-row';

export interface SettingsRowProps extends Omit<React.ComponentProps<'div'>, 'title'> {
  title: React.ReactNode;
  description?: React.ReactNode;
  control?: React.ReactNode;
  /** What is true now. */
  status?: React.ReactNode;
}

function SettingsRow({ title, description, control, status, className, children, ...props }: SettingsRowProps) {
  const id = React.useId();
  // A switch is the whole row's: a click anywhere on it turns it (SwitchRow), its hover reaching 8 px round the words. The
  // row's own box stays, so its rhythm and the rule between rows are the same as any other row's; a body goes under it.
  if (React.isValidElement<React.ComponentProps<typeof Switch>>(control) && control.type === Switch) {
    const s = control.props;
    return (
      <div data-slot="settings-row" className={cn('grid gap-3 py-4 first:pt-0 last:pb-0 [&+&]:border-t', className)} {...props}>
        <SwitchRow title={title} description={description} status={status} checked={s.checked} defaultChecked={s.defaultChecked}
          onCheckedChange={s.onCheckedChange} disabled={s.disabled} size={s.size} aria-label={s['aria-label']} className="-my-2" />
        {children && <div data-slot="settings-row-body" className="min-w-0">{children}</div>}
      </div>
    );
  }
  return (
    <div data-slot="settings-row" role="group" aria-labelledby={`${id}-t`} className={cn('grid gap-3 py-4 first:pt-0 last:pb-0 [&+&]:border-t', className)} {...props}>
      <div className="flex items-start gap-4">
        <div className="grid min-w-0 flex-1 gap-1">
          <div id={`${id}-t`} className="text-sm font-medium">{title}</div>
          {description && <div className="text-[13px] leading-relaxed text-pretty text-muted-foreground">{description}</div>}
          {status && <div data-slot="settings-row-status" className="pt-0.5 text-[13px]">{status}</div>}
        </div>
        {control && <div data-slot="settings-row-control" className="flex shrink-0 items-center gap-2">{control}</div>}
      </div>
      {children && <div data-slot="settings-row-body" className="min-w-0">{children}</div>}
    </div>
  );
}

export interface SettingsHeaderProps extends Omit<React.ComponentProps<'div'>, 'title'> {
  title: React.ReactNode;
  blurb?: React.ReactNode;
  tone?: 'default' | 'danger';
}

function SettingsHeader({ title, blurb, tone = 'default', className, ...props }: SettingsHeaderProps) {
  return (
    <div data-slot="settings-header" data-tone={tone} className={cn('grid gap-1 pb-4', className)} {...props}>
      <h2 className={cn('text-base font-semibold', tone === 'danger' && 'text-bad')}>{title}</h2>
      {blurb && <p className="text-sm text-muted-foreground">{blurb}</p>}
    </div>
  );
}

export interface SettingsSection<T extends string> { value: T; label: string; destructive?: boolean }

export interface SettingsNavProps<T extends string> extends Omit<React.ComponentProps<'nav'>, 'onChange'> {
  sections: readonly SettingsSection<T>[];
  value: T;
  onChange(value: T): void;
  /** The list's name. */
  label: string;
}

/** Scrolls only the row `item` is in, sideways, so that all of `item` shows; nothing around the row moves (never scrollIntoView, which
 *  scrolls the app's frame too). A row that does not scroll is left alone. */
export function revealInRow(row: HTMLElement | null, item: HTMLElement | null, gap = 16): void {
  if (!row || !item || row.scrollWidth <= row.clientWidth) return;
  const r = row.getBoundingClientRect(), i = item.getBoundingClientRect();
  const by = i.left < r.left + gap ? i.left - r.left - gap : i.right > r.right - gap ? i.right - r.right + gap : 0;
  if (by) row.scrollTo?.({ left: row.scrollLeft + by });
}

function SettingsNav<T extends string>({ sections, value, onChange, label, className, ...props }: SettingsNavProps<T>) {
  const row = React.useRef<HTMLUListElement>(null);
  // On a phone the sections are a row that scrolls sideways: the chosen one is brought into it, from a link (`&settings=project`) too.
  React.useLayoutEffect(() => { revealInRow(row.current, row.current?.querySelector<HTMLElement>('[aria-current=page]') ?? null); }, [value]);
  return (
    <nav data-slot="settings-nav" aria-label={label} className={cn('min-w-0', className)} {...props}>
      <ul ref={row} className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
        {sections.map((s) => (
          <li key={s.value} className="shrink-0">
            <Button type="button" variant="ghost" size="sm" aria-current={s.value === value ? 'page' : undefined} onClick={() => onChange(s.value)}
              className={cn('w-full justify-start text-start font-normal text-muted-foreground hover:text-foreground phone:min-h-10',
                'aria-[current=page]:bg-accent aria-[current=page]:font-medium aria-[current=page]:text-foreground', s.destructive && 'text-bad hover:text-bad aria-[current=page]:text-bad')}>
              {s.label}
            </Button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export { SettingsRow, SettingsHeader, SettingsNav };
