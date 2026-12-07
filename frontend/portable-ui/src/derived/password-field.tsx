// PasswordField: a password, hidden as it is typed, with an eye at its end that shows it while you
// check it (and hides it again). SecretField: a secret the server keeps and never sends back (an API
// key): saved, it says so in words (no dots), with Replace (an empty field to type the new one in,
// with Cancel) and Remove (with Undo until saved).
//
//   <Field label="Password"><PasswordField value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></Field>
//   <SecretField stored value={next} onValueChange={setNext} removed={removed} onRemovedChange={setRemoved} aria-label="API key" />
import * as React from 'react';
import { Eye, EyeOff, Lock, Trash2, Undo2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from '../base/button';
import { Input } from '../base/input';

export interface PasswordFieldProps extends Omit<React.ComponentProps<'input'>, 'type'> {
  /** Offer the eye that shows it. */
  reveal?: boolean;
}

function PasswordField({ reveal = true, className, disabled, ...props }: PasswordFieldProps) {
  const [shown, setShown] = React.useState(false);
  return (
    <div data-slot="password-field" className={cn('relative w-full min-w-0', className)}>
      <Input {...props} disabled={disabled} type={shown ? 'text' : 'password'} spellCheck={false} autoCapitalize="none" className={cn(reveal && 'pe-9')} />
      {reveal && (
        <Button type="button" variant="ghost" size="icon-xs" disabled={disabled} aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown}
          className="absolute top-1/2 right-1.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          // The focus stays in the field while the eye is pressed.
          onMouseDown={(e) => e.preventDefault()} onClick={() => setShown((s) => !s)}>
          {shown ? <EyeOff /> : <Eye />}
        </Button>
      )}
    </div>
  );
}

export interface SecretFieldProps extends Omit<React.ComponentProps<'input'>, 'value' | 'onChange' | 'type'> {
  /** A value is kept on the server; what it is is not sent. */
  stored: boolean;
  /** The replacement being typed; empty leaves the stored one as it is. */
  value: string;
  onValueChange(value: string): void;
  /** The stored value is to be removed. */
  removed: boolean;
  onRemovedChange(removed: boolean): void;
  /** When it was saved ("3 days ago"), after Saved. */
  savedAt?: React.ReactNode;
}

/** A row drawn as a field, for a value that is there but not shown. */
const HELD = 'flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md border border-input bg-(--field) border-b-(--input-edge) ps-3 pe-1 text-sm pointer-coarse:h-11';

function SecretField({ stored, value, onValueChange, removed, onRemovedChange, savedAt, className, disabled, placeholder, ...props }: SecretFieldProps) {
  // Replacing: a stored one is never shown, so it is replaced by typing a new one into an empty field.
  const [replacing, setReplacing] = React.useState(false);
  const input = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => { if (replacing) input.current?.focus(); }, [replacing]);
  if (stored && removed) {
    return (
      <div data-slot="secret-field" data-state="removed" className={cn(HELD, 'border-dashed bg-transparent text-muted-foreground', className)}>
        <Trash2 aria-hidden className="size-4 shrink-0 text-bad" />
        <span className="flex-1 truncate">Removed when you save</span>
        <Button type="button" variant="ghost" size="xs" disabled={disabled} onClick={() => onRemovedChange(false)}><Undo2 />Undo</Button>
      </div>
    );
  }
  if (stored && !replacing) {
    return (
      <div data-slot="secret-field" data-state="saved" className={cn(HELD, className)}>
        <Lock aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate">Saved{savedAt && <span className="text-muted-foreground"> · {savedAt}</span>}</span>
        <Button type="button" variant="ghost" size="xs" disabled={disabled} onClick={() => setReplacing(true)}>Replace</Button>
        <Button type="button" variant="ghost" tone="bad" size="xs" disabled={disabled} onClick={() => { onValueChange(''); onRemovedChange(true); }}>Remove</Button>
      </div>
    );
  }
  return (
    <div data-slot="secret-field" data-state={stored ? 'replacing' : 'empty'} className={cn('flex min-w-0 items-center gap-2', className)}>
      <Input {...props} ref={input} disabled={disabled} type="password" autoComplete="off" spellCheck={false} value={value} onChange={(e) => onValueChange(e.target.value)}
        placeholder={placeholder ?? (stored ? 'The new value' : 'Not set')} />
      {stored && <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={() => { onValueChange(''); setReplacing(false); }}>Cancel</Button>}
    </div>
  );
}

export { PasswordField, SecretField };
