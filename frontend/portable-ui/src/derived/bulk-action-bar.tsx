// BulkActionBar: what to do with the rows chosen in a list: "3 selected", the actions (icons, with
// their words where there is room; the destructive one in the bad tone), ways to widen the choice, "All
// 42" while more match than are chosen, and × to clear (Escape in the list should too). It floats at
// the bottom of what it is over, as wide as it has room for (up to 42rem: its words show from 32rem), and is
// a toolbar to a screen reader.
//
//   <BulkActionBar count={3} matching={42} onSelectAll={all} onClear={clear} actions={[{ id: 'done', label: 'Mark done', icon: <Check />, onPress: done }]} />
import * as React from 'react';
import { X } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from '../base/button';
import { Separator } from '../base/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '../base/tooltip';

export interface BulkAction {
  id: string;
  label: string;
  icon: React.ReactNode;
  onPress(): void;
  tone?: 'default' | 'danger';
}

export interface BulkActionBarProps extends React.ComponentProps<'div'> {
  count: number;
  matching?: number;
  actions: readonly BulkAction[];
  selectActions?: readonly BulkAction[];
  onSelectAll?(): void;
  onClear(): void;
}

function ActionButton({ a }: { a: BulkAction }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" variant="ghost" size="sm" tone={a.tone === 'danger' ? 'bad' : undefined} data-bulk-action={a.id} aria-label={a.label} onClick={a.onPress}
          className="has-[svg]:px-2 @lg/bulk:has-[svg]:px-2.5">
          {a.icon}<span className="hidden @lg/bulk:inline">{a.label}</span>
        </Button>
      </TooltipTrigger>
      <TooltipContent className="@lg/bulk:hidden">{a.label}</TooltipContent>
    </Tooltip>
  );
}

function BulkActionBar({ count, matching, actions, selectActions = [], onSelectAll, onClear, className, ...props }: BulkActionBarProps) {
  if (count <= 0) return null;
  return (
    <div data-slot="bulk-action-bar" role="toolbar" aria-label={`${count} selected`}
      className={cn('@container/bulk flex w-full max-w-2xl min-w-0 items-center gap-1 rounded-xl border bg-popover p-1 ps-3 text-sm shadow-lg', className)} {...props}>
      <span className="me-1 shrink-0 font-medium tabular-nums">{count} selected</span>
      <Separator orientation="vertical" className="mx-1 h-5" />
      <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto">
        {actions.map((a) => <ActionButton key={a.id} a={a} />)}
        {(selectActions.length > 0 || (onSelectAll && matching !== undefined && matching > count)) && <Separator orientation="vertical" className="mx-1 h-5" />}
        {selectActions.map((a) => <ActionButton key={a.id} a={a} />)}
        {onSelectAll && matching !== undefined && matching > count && <Button type="button" variant="ghost" size="sm" onClick={onSelectAll}>All {matching}</Button>}
      </div>
      <Button type="button" variant="ghost" size="icon-sm" aria-label="Clear the selection" onClick={onClear} className="text-muted-foreground"><X /></Button>
    </div>
  );
}

export { BulkActionBar };
