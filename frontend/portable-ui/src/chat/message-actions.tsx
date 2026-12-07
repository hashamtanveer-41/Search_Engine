// MessageActions: what can be done with one chat message (Reply, Copy text, Copy link, and whatever the
// app adds), drawn two ways for the same list: `toolbar`, small icon buttons in the message's header,
// shown when it is hovered or has focus; `sheet`, for a touch screen, a sheet from the bottom with the
// message's first lines and a row per action.
//
//   <MessageActions mode="toolbar" preview={m.text} actions={[{ id: 'reply', label: 'Reply', icon: Reply, onSelect: reply }]} />
import type { LucideIcon } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from '../base/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '../base/sheet';
import { Tooltip, TooltipContent, TooltipTrigger } from '../base/tooltip';

export interface MessageAction {
  id: string;
  label: string;
  icon: LucideIcon;
  onSelect(): void;
  disabled?: boolean;
  /** Deletes or discards: in the bad tone. */
  destructive?: boolean;
}

export interface MessageActionsProps {
  actions: readonly MessageAction[];
  mode: 'toolbar' | 'sheet';
  /** sheet: the message's text, its first lines shown above the actions. */
  preview?: string;
  author?: string;
  open?: boolean;
  onOpenChange?(open: boolean): void;
  className?: string;
}

function MessageActions({ actions, mode, preview, author, open = false, onOpenChange, className }: MessageActionsProps) {
  if (mode === 'toolbar') {
    return (
      <div data-slot="message-actions" role="toolbar" aria-label="Message actions" className={cn('inline-flex items-center gap-0.5 rounded-md border bg-card p-0.5 shadow-xs', className)}>
        {actions.map((a) => (
          <Tooltip key={a.id}>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-xs" tone={a.destructive ? 'bad' : 'default'} aria-label={a.label} disabled={a.disabled} onClick={a.onSelect}><a.icon /></Button>
            </TooltipTrigger>
            <TooltipContent>{a.label}</TooltipContent>
          </Tooltip>
        ))}
      </div>
    );
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className={cn('gap-0 pb-[max(env(safe-area-inset-bottom),0.75rem)]', className)}>
        <SheetHeader className="border-b">
          <SheetTitle className="text-sm">{author ? `Message from ${author}` : 'Message'}</SheetTitle>
          {preview && <SheetDescription className="line-clamp-3 text-sm whitespace-pre-line">{preview}</SheetDescription>}
        </SheetHeader>
        <ul className="grid py-1">
          {actions.map((a) => (
            <li key={a.id}>
              <button type="button" data-row-press disabled={a.disabled} onClick={() => { a.onSelect(); onOpenChange?.(false); }}
                className={cn('flex min-h-12 w-full items-center gap-3 px-4 text-start text-sm ui-row-focus hover:bg-accent disabled:opacity-50', a.destructive && 'text-bad')}>
                <a.icon aria-hidden className="size-[18px] text-muted-foreground" />{a.label}
              </button>
            </li>
          ))}
        </ul>
      </SheetContent>
    </Sheet>
  );
}

export { MessageActions };
