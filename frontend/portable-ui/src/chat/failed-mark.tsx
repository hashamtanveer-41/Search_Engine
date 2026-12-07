// FailedMark: something that did not go (a message not delivered, a file not uploaded), as one control in place of
// its avatar or icon. A press arms it (it turns into Retry, in blue) and a second press retries, so one stray click
// never resends. With any modifier held (Shift, Alt, Ctrl, ⌘), wherever the pointer is but not while typing in a field,
// it turns into Discard (solid red), and a press discards. Pointing at it (or focusing it) opens Retry and Discard beside it.
//
//   <FailedMark label="Upload failed" detail="Too large" onRetry={retry} onDiscard={remove} className="size-9 rounded-md" />
import * as React from 'react';
import { CircleAlert, RotateCcw, Trash2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from '../base/button';
import { Kbd, KbdGroup, KbdMouse } from '../base/kbd';
import { modifierCap } from '../keys';
import { Popover, PopoverAnchor, PopoverContent } from '../base/popover';

export interface FailedMarkProps {
  onRetry?(): void;
  onDiscard?(): void;
  /** What went wrong, in its menu and its name: Not delivered, Upload failed. */
  label?: string;
  /** Why, under the label in its menu (an upload's error). */
  detail?: string;
  /** Its box: size and shape (a round avatar's place, a file's square icon). */
  className?: string;
  iconClassName?: string;
}

const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || t.matches('input, textarea, select'));

function FailedMark({ onRetry, onDiscard, label = 'Not delivered', detail, className, iconClassName = 'size-5' }: FailedMarkProps) {
  const [open, setOpen] = React.useState(false);
  const [armed, setArmed] = React.useState(false);
  // Any modifier held, wherever the pointer is: the mark offers Discard instead.
  const [mod, setMod] = React.useState(false);
  const modOf = (e: { shiftKey: boolean; altKey: boolean; ctrlKey: boolean; metaKey: boolean }) => e.shiftKey || e.altKey || e.ctrlKey || e.metaKey;
  React.useEffect(() => {
    if (!onDiscard) return;
    // Not while typing: a capital letter typed in the composer would flash every failed mark to Discard.
    const watch = (e: KeyboardEvent) => { if (!typing(e.target)) setMod(modOf(e)); };
    const reset = () => setMod(false);
    window.addEventListener('keydown', watch);
    window.addEventListener('keyup', watch);
    window.addEventListener('blur', reset);
    return () => { window.removeEventListener('keydown', watch); window.removeEventListener('keyup', watch); window.removeEventListener('blur', reset); };
  }, [onDiscard]);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const after = (ms: number, next: boolean) => { if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(next), ms); };
  const stay = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; };
  React.useEffect(() => stay, []);
  const hover = {
    onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType !== 'touch') after(open ? 0 : 150, true); },
    onPointerLeave: (e: React.PointerEvent) => { if (e.pointerType !== 'touch') after(250, false); },
  };
  const press = (e: React.MouseEvent) => {
    stay();
    if (modOf(e) && onDiscard) { setOpen(false); setArmed(false); onDiscard(); return; }
    if (!onRetry) return;
    if (armed) { setOpen(false); setArmed(false); onRetry(); return; }
    setArmed(true);
  };
  const discarding = mod && !!onDiscard;
  const Icon = discarding ? Trash2 : armed ? RotateCcw : CircleAlert;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <button type="button" data-armed={armed || undefined} data-discard={discarding || undefined}
          aria-label={discarding ? 'Press to discard' : armed ? 'Press again to retry' : `${label}: press twice to retry, hold a modifier and press to discard`}
          aria-haspopup="menu" aria-expanded={open} disabled={!onRetry && !onDiscard}
          onClick={press} onFocus={() => setOpen(true)} onBlur={() => setArmed(false)}
          onPointerEnter={(e) => { hover.onPointerEnter(e); setMod(modOf(e)); }}
          onPointerMove={(e) => setMod(modOf(e))}
          onPointerLeave={(e) => { hover.onPointerLeave(e); setArmed(false); }}
          // Its fill changes with its icon, at once: faded, the ! showed on a fading solid red and the bin on no fill for a
          // moment at each modifier (30 Nov 2026: "acts glitchy, when a modifier key is pressed"). Only the ring eases.
          className={cn('grid shrink-0 place-items-center outline-none ring-bad/40 transition-[box-shadow] hover:ring-2 focus-visible:ring-2 disabled:pointer-events-none',
            // Each in its own meaning: not delivered is a soft red, Retry (armed) the info blue, Discard a solid red.
            discarding ? 'bg-bad text-on-tone ring-bad/40' : armed ? 'bg-info text-on-tone ring-info/40' : 'bg-bad-soft text-bad', className)}>
          <Icon aria-hidden className={iconClassName} />
        </button>
      </PopoverAnchor>
      <PopoverContent side="right" align="start" sideOffset={6} role="menu" aria-label={label} className="grid w-56 gap-0.5 p-1"
        onOpenAutoFocus={(e) => e.preventDefault()} onCloseAutoFocus={(e) => e.preventDefault()} {...hover}>
        <p className={cn('px-2 pt-1 pb-1.5 text-xs', armed && !discarding ? 'text-info' : 'text-bad')}>{discarding ? 'Press to discard' : armed ? 'Press again to retry' : label}</p>
        {detail && !armed && !discarding && <p className="-mt-1 px-2 pb-1.5 text-xs text-muted-foreground">{detail}</p>}
        {onRetry && <Button role="menuitem" variant="ghost" size="sm" className="justify-start text-info hover:text-info" onClick={() => { setOpen(false); setArmed(false); onRetry(); }}><RotateCcw />Retry<KbdMouse count={2} className="ms-auto" /></Button>}
        {onDiscard && <Button role="menuitem" variant="ghost" size="sm" className="justify-start text-bad hover:text-bad" onClick={() => { setOpen(false); setArmed(false); onDiscard(); }}><Trash2 />Discard
          {/* Any one modifier with a press (30 Nov 2026: "⇧ ⌥ ⌃ click" read as all three, and the word was no key): the keys as alternatives, then the mouse. */}
          <KbdGroup className="ms-auto" aria-label="any modifier and click">
            <Kbd aria-hidden className="gap-0.5">{modifierCap('Shift')}<span className="text-muted-foreground">/</span>{modifierCap('Alt')}<span className="text-muted-foreground">/</span>{modifierCap('Ctrl')}</Kbd>
            <span aria-hidden className="text-[10px] text-muted-foreground">+</span>
            <KbdMouse aria-hidden />
          </KbdGroup></Button>}
      </PopoverContent>
    </Popover>
  );
}

export { FailedMark };
