// ContextMenu: the menu a right click (or a long press on a touch screen, or Shift+F10 or the menu key)
// opens on a thing, where it was pressed: the same entries and look as a DropdownMenu. Disabled, or
// with no entries, the browser's own menu is left alone.
//
//   <ContextMenu label="Run 214" items={<><DropdownMenuItem>Open</DropdownMenuItem><DropdownMenuItem variant="destructive">Cancel</DropdownMenuItem></>}>
//     <div>Run 214</div>
//   </ContextMenu>
import * as React from 'react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '../base/dropdown-menu';

export interface ContextMenuProps {
  /** The thing the menu is for. */
  children: React.ReactElement<React.HTMLAttributes<HTMLElement>>;
  /** DropdownMenu entries. */
  items: React.ReactNode;
  /** The menu's name. */
  label: string;
  disabled?: boolean;
  /** Its width, in px. */
  width?: number;
  onOpenChange?(open: boolean): void;
  /** Once the menu is gone, before focus goes back: an entry that moves focus on (Rename, to a field) does it here and calls
   * `preventDefault()`. Done from `onSelect`, the closing menu takes the focus back. */
  onCloseAutoFocus?(e: Event): void;
}

/** How long a finger is held before the menu opens. */
export const LONG_PRESS_MS = 500;

function ContextMenu({ children, items, label, disabled = false, width = 220, onOpenChange, onCloseAutoFocus }: ContextMenuProps) {
  // Where it was last opened, kept while it closes; the menu is mounted closed there and opened the moment after, so it grows in and
  // shrinks out on the base DropdownMenu's spring (3 Dec 2026: mounted already open and dropped on close, it had neither).
  const [at, setAt] = React.useState<{ x: number; y: number } | null>(null);
  const [shown, setShown] = React.useState(false);
  React.useLayoutEffect(() => { if (at) setShown(true); }, [at]);
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const open = (x: number, y: number) => { setAt({ x, y }); onOpenChange?.(true); };
  const off = disabled || !items;
  const own = children.props;
  const child = off ? children : React.cloneElement(children, {
    onContextMenu: (e: React.MouseEvent<HTMLElement>) => { own.onContextMenu?.(e); if (e.defaultPrevented) return; e.preventDefault(); open(e.clientX, e.clientY); },
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      own.onKeyDown?.(e);
      if (e.defaultPrevented || !(e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey))) return;
      e.preventDefault();
      const r = e.currentTarget.getBoundingClientRect();
      open(r.left + 8, r.bottom);
    },
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      own.onPointerDown?.(e);
      if (e.pointerType !== 'touch') return;
      const { clientX, clientY } = e;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => open(clientX, clientY), LONG_PRESS_MS);
    },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => { own.onPointerUp?.(e); clearTimeout(timer.current); },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => { own.onPointerMove?.(e); if (e.pointerType === 'touch') clearTimeout(timer.current); },
  });
  React.useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <>
      {child}
      {at && (
        <DropdownMenu open={shown} onOpenChange={(o) => { if (!o) { setShown(false); onOpenChange?.(false); } }}>
          {/* An unseen point where it was pressed, for the menu to open from. */}
          <DropdownMenuTrigger aria-hidden tabIndex={-1} className="pointer-events-none fixed size-0 opacity-0" style={{ left: at.x, top: at.y }} />
          <DropdownMenuContent aria-label={label} align="start" sideOffset={2} style={{ width }} onCloseAutoFocus={onCloseAutoFocus}>{items}</DropdownMenuContent>
        </DropdownMenu>
      )}
    </>
  );
}

export { ContextMenu };
