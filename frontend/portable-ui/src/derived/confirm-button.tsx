// ConfirmButton: an action that is pressed twice to happen (Reject, Remove access): the first press
// arms it, and it turns red and says what the second press will do ("Confirm reject"); a second press
// within a few seconds does it; otherwise, or when the focus leaves, it disarms. For what is easy to
// undo, no confirmation at all; for what can't be undone and is big, a dialog.
//
//   <ConfirmButton confirmLabel="Confirm reject" onConfirm={reject}>Reject</ConfirmButton>
import * as React from 'react';
import { Button } from '../base/button';
import { Spinner } from './spinner';

export interface ConfirmButtonProps extends Omit<React.ComponentProps<typeof Button>, 'onClick'> {
  /** What it says armed. */
  confirmLabel: React.ReactNode;
  /** The second press. */
  onConfirm(): void;
  /** How long it stays armed, in ms. */
  timeoutMs?: number;
  /** Its name armed, when the label is not enough ("Confirm: reject job 12"). */
  confirmAriaLabel?: string;
  /** The action is running: it shows it and takes no presses. */
  busy?: boolean;
}

function ConfirmButton({ confirmLabel, onConfirm, timeoutMs = 4000, confirmAriaLabel, busy = false, variant = 'outline', disabled, children, onBlur, ...props }: ConfirmButtonProps) {
  const [armed, setArmed] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  React.useEffect(() => () => clearTimeout(timer.current), []);
  const disarm = () => { clearTimeout(timer.current); setArmed(false); };
  const press = () => {
    if (busy) return;
    if (armed) { disarm(); onConfirm(); return; }
    setArmed(true);
    timer.current = setTimeout(() => setArmed(false), timeoutMs);
  };
  return (
    <Button {...props} type="button" variant={armed ? 'destructive' : variant} disabled={disabled} aria-busy={busy || undefined}
      data-armed={armed || undefined} aria-label={armed ? confirmAriaLabel : props['aria-label']}
      onClick={press} onBlur={(e) => { disarm(); onBlur?.(e); }}>
      {busy && <Spinner />}
      {armed ? confirmLabel : children}
    </Button>
  );
}

export { ConfirmButton };
