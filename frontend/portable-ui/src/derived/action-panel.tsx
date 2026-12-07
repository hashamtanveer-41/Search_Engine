// ActionPanel: a form opened for one action and dismissed (2 Dec 2026: "a standardized form… its defining characteristics is
// dismissible and temporary, anywhere where that's not true don't use it"). One anatomy in two shells:
//  - panel: a floating panel anchored to what opened it (a Popover: `trigger`, or `anchor` when something else opens it);
//  - dialog: a modal Dialog (on a phone, the kit's Dialog as a phone has it).
// The header has an icon at the top left (optional), the title, what it does (optional) and ×; the body holds the fields, with no
// chrome of its own (each a Field, whose error is the field's); the foot has a hint at the start, then a secondary action (optional),
// Cancel and the submit at the end, stacked on a phone with the submit on top. It is one <form>: Enter in a field submits, and so does
// Mod+Enter in a text area. `busy` keeps the submit pressed with a spinner; `disabled` until it can be sent; `error` is what the last
// send said, over the foot.
//
// `frame` draws the same panel where it is put, framed: for a host that places its panels itself (the preview toolbar's, beside the
// bar) and for the States boards. Its parts compose with the card for "add one to this list" forms (the card's header, × as its
// action; ActionPanelForm with ActionPanelBody and ActionPanelFoot inside it).
//
//   <ActionPanel shell="dialog" open={open} onOpenChange={setOpen} title="New watcher" submit="Create and start" onSubmit={save}>
//     <Field label="Name"><Input … /></Field>
//   </ActionPanel>
//   <ActionPanel shell="panel" trigger={<Button>Share</Button>} title="Share this preview" submit="Make a link" onSubmit={make}
//     secondary={<Button variant="outline" onClick={stop}>Stop sharing</Button>} cancel={false}>…</ActionPanel>
//   <ItemCard icon={<AgentMark … />} title="Add a Codex account" actions={<Button … aria-label="Close"><X /></Button>}>
//     <ActionPanelForm onSubmit={add}><ActionPanelBody>…</ActionPanelBody><ActionPanelFoot submit="Sign in" onCancel={close} /></ActionPanelForm>
//   </ItemCard>
import * as React from 'react';
import { X } from 'lucide-react';
import { Button } from '../base/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '../base/dialog';
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '../base/popover';
import { matches } from '../keys';
import { useHeld } from '../lib/use-held';
import { cn } from '../lib/utils';
import { FieldError } from './field';
import { Spinner } from './spinner';

export type ActionPanelShell = 'panel' | 'dialog' | 'frame';

/** What the foot holds: the hint, a secondary action, Cancel and the submit. */
export interface ActionPanelFootParts {
  /** At the start, muted: what happens on submit, where it is pinned. */
  hint?: React.ReactNode;
  /** Before Cancel: another way to finish (Stop sharing), as a Button of its own. */
  secondary?: React.ReactNode;
  /** Cancel's words, or false for none (× still closes). */
  cancel?: React.ReactNode | false;
  onCancel?(): void;
  /** The submit's words (an icon may lead them). */
  submit: React.ReactNode;
  /** Sending: the submit keeps its words, with a spinner, and does not press again. */
  busy?: boolean;
  /** It cannot be sent yet. */
  disabled?: boolean;
  /** The submit loses something: drawn destructive. */
  danger?: boolean;
}
export interface ActionPanelFootProps extends ActionPanelFootParts, Omit<React.ComponentProps<'div'>, 'children'> {}

/** The foot: the hint at the start; the secondary action, Cancel and the submit at the end. On a phone it stacks: the hint, then the
 *  submit on top of the rest, each the full width. */
function ActionPanelFoot({ hint, secondary, cancel = 'Cancel', onCancel, submit, busy = false, disabled = false, danger = false, className, ...props }: ActionPanelFootProps) {
  return (
    <div data-slot="action-panel-foot" className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 phone:grid phone:gap-3', className)} {...props}>
      {hint && <div data-slot="action-panel-hint" aria-live="polite" className="min-w-0 flex-1 basis-40 text-[13px] text-pretty text-muted-foreground">{hint}</div>}
      {/* the buttons stay on one line (the hint goes over them when they do not fit beside it), and wrap only in a panel too narrow
          for them (a thread's three actions beside Reply) rather than spilling out of it; a phone stacks them */}
      <div className="ms-auto flex max-w-full shrink-0 flex-wrap items-center justify-end gap-2 phone:ms-0 phone:shrink phone:flex-col-reverse phone:items-stretch phone:*:w-full">
        {secondary}
        {cancel !== false && <Button type="button" variant="outline" onClick={onCancel}>{cancel}</Button>}
        <Button type="submit" variant={danger ? 'destructive' : 'default'} disabled={disabled || busy} aria-busy={busy || undefined} data-action-panel-submit>
          {busy && <Spinner />}{submit}
        </Button>
      </div>
    </div>
  );
}

/** The fields, with no chrome of their own: a column with the kit's gap between them. */
function ActionPanelBody({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="action-panel-body" className={cn('grid min-w-0 content-start gap-4', className)} {...props} />;
}

export interface ActionPanelFormProps extends Omit<React.ComponentProps<'form'>, 'onSubmit'> {
  onSubmit(): void;
  /** Sending, or not ready: a submit (Enter, Mod+Enter) does nothing. */
  busy?: boolean;
  disabled?: boolean;
}

/** The <form> round the body and the foot: Enter in a field submits, Mod+Enter in a text area too, never while busy or not ready. */
function ActionPanelForm({ onSubmit, busy = false, disabled = false, className, onKeyDown, ...props }: ActionPanelFormProps) {
  return (
    <form data-slot="action-panel-form" className={cn('grid min-w-0 content-start gap-4', className)} {...props}
      onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); if (!busy && !disabled) onSubmit(); }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (!e.defaultPrevented && e.target instanceof HTMLTextAreaElement && matches('Mod+Enter', e)) { e.preventDefault(); e.currentTarget.requestSubmit(); }
      }} />
  );
}

export interface ActionPanelHeaderProps extends Omit<React.ComponentProps<'div'>, 'title'> {
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  /** The ×; none given, none drawn. */
  onClose?(): void;
  titleId?: string;
}

/** Inside a Dialog the title and description are the Dialog's own (it is named by them); elsewhere, a heading and a line. */
const InDialog = React.createContext(false);

/** The header: the icon at the top left, the title and what it does beside it, × at the end of the title's line. */
function ActionPanelHeader({ title, description, icon, onClose, titleId, className, ...props }: ActionPanelHeaderProps) {
  const dialog = React.useContext(InDialog);
  const Title = dialog ? DialogTitle : 'h2';
  const Description = dialog ? DialogDescription : 'p';
  return (
    <div data-slot="action-panel-header" className={cn('flex min-w-0 items-start gap-3', className)} {...props}>
      {icon && <span data-slot="action-panel-icon" className="flex h-6 shrink-0 items-center [&_svg:not([class*='size-'])]:size-4.5">{icon}</span>}
      <div className="grid min-w-0 flex-1 gap-1">
        <Title id={titleId} className={cn('leading-6 font-semibold break-words', dialog ? 'text-base' : 'text-sm')}>{title}</Title>
        {description && <Description className="text-[13px] text-pretty text-muted-foreground">{description}</Description>}
      </div>
      {onClose && <Button type="button" variant="ghost" size="icon-sm" aria-label="Close" onClick={onClose} className="-me-1.5 -mt-1 shrink-0 text-muted-foreground hover:text-foreground"><X /></Button>}
    </div>
  );
}

/** How a form built on ActionPanel is shown: what its own props take, handed to the ActionPanel it draws. */
export interface ActionPanelShellProps {
  shell?: ActionPanelShell;
  open?: boolean;
  onOpenChange?(open: boolean): void;
  trigger?: React.ReactElement;
  anchor?: React.ReactElement;
}

export interface ActionPanelProps extends Omit<ActionPanelFootParts, 'onCancel'>, Omit<ActionPanelFormProps, 'onSubmit' | 'title' | 'children'> {
  /** panel (floating, anchored), dialog (modal; the default), or frame (drawn where it is put, for a host that places it). */
  shell?: ActionPanelShell;
  open?: boolean;
  onOpenChange?(open: boolean): void;
  /** What opens it: the panel is anchored to it; a dialog opens from it. */
  trigger?: React.ReactElement;
  /** panel: what it is anchored to when something else opens it. */
  anchor?: React.ReactElement;
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
  /** wide: for a form with long fields side by side (a script, a schedule). */
  size?: 'default' | 'wide';
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  /** What the last send said, over the foot. A field's own error goes on its Field. */
  error?: React.ReactNode;
  onSubmit(): void;
  /** Cancel and ×; otherwise they close it (onOpenChange(false)). */
  onCancel?(): void;
  children?: React.ReactNode;
}

/** The first field, for focus as it opens (or the submit, with none): never the × above them. */
function focusFirst(e: Event) {
  const root = e.currentTarget as HTMLElement | null;
  const first = root?.querySelector<HTMLElement>("[data-slot=action-panel-body] :is(input:not([type=hidden]), textarea, select, button, [tabindex]:not([tabindex='-1'])):not(:disabled)")
    ?? root?.querySelector<HTMLElement>('[data-action-panel-submit]:not(:disabled)');
  if (!first) return;
  e.preventDefault();
  first.focus({ preventScroll: true });
}

function ActionPanel({ shell = 'dialog', open, onOpenChange, trigger, anchor, side = 'bottom', align = 'start', size = 'default', title, description, icon,
  hint, secondary, cancel, submit, busy = false, disabled = false, danger = false, error, onSubmit, onCancel, children, className, ...props }: ActionPanelProps) {
  const titleId = React.useId();
  // Mounted open (its form keyed afresh for each opening), it still opens on its spring: closed for its first drawing, then open.
  const [mounted, setMounted] = React.useState(false);
  React.useLayoutEffect(() => setMounted(true), []);
  const openNow = open === undefined ? undefined : open && mounted;
  const close = onCancel ?? (() => onOpenChange?.(false));
  const dialog = shell === 'dialog';
  const frame = (
    <ActionPanelForm onSubmit={onSubmit} busy={busy} disabled={disabled} aria-labelledby={titleId} data-slot="action-panel" data-shell={shell}
      className={cn(shell === 'frame' && 'self-start rounded-xl border bg-card p-4 shadow-xs dark:bg-popover',
        // a dialog's or a panel's body scrolls between its header and foot when the screen is short
        shell !== 'frame' && 'max-h-[inherit] grid-rows-[auto_minmax(0,1fr)_auto]', dialog && 'gap-5 p-6 phone:p-5', shell === 'panel' && 'p-4', className)} {...props}>
      <ActionPanelHeader title={title} description={description} icon={icon} onClose={shell === 'frame' && !onCancel && !onOpenChange ? undefined : close} titleId={titleId} />
      <ActionPanelBody className={cn(shell !== 'frame' && '-mx-1 overflow-y-auto px-1 pb-0.5')}>{children}</ActionPanelBody>
      <div className="grid gap-3">
        {error && <FieldError>{error}</FieldError>}
        <ActionPanelFoot hint={hint} secondary={secondary} cancel={cancel} onCancel={close} submit={submit} busy={busy} disabled={disabled} danger={danger} />
      </div>
    </ActionPanelForm>
  );
  // closing, it keeps its last words: the Dialog holds its own; the panel's are held here
  const held = useHeld(frame, open ?? true);
  if (shell === 'frame') return frame;
  if (dialog) {
    return (
      <Dialog open={openNow} onOpenChange={onOpenChange}>
        {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
        <DialogContent showCloseButton={false} onOpenAutoFocus={focusFirst} aria-labelledby={titleId} {...(description ? {} : { 'aria-describedby': undefined })}
          className={cn('max-h-[calc(100dvh-2rem)] gap-0 p-0', size === 'wide' ? 'sm:max-w-2xl' : 'sm:max-w-lg')}>
          <InDialog.Provider value>{frame}</InDialog.Provider>
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <Popover open={openNow} onOpenChange={onOpenChange}>
      {trigger && <PopoverTrigger asChild>{trigger}</PopoverTrigger>}
      {anchor && <PopoverAnchor asChild>{anchor}</PopoverAnchor>}
      <PopoverContent side={side} align={align} onOpenAutoFocus={focusFirst} aria-labelledby={titleId}
        className={cn('max-h-(--radix-popover-content-available-height) p-0', size === 'wide' ? 'w-[32rem]' : 'w-96')}>
        {held}
      </PopoverContent>
    </Popover>
  );
}

export { ActionPanel, ActionPanelBody, ActionPanelFoot, ActionPanelForm, ActionPanelHeader };
