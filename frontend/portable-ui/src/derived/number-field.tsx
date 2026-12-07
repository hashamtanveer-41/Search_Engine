// NumberField: a number typed or stepped: − and + at its ends, ↑ ↓ (with Shift, ten steps), Page Up and
// Down, Home and End to the bounds. What is typed is kept as typed until the field is left, then it is
// read, kept within min and max and snapped to the step (from min); something that is not a number goes
// back to the last value. Empty is a value only with `allowEmpty` (null). A unit can follow the number.
//
//   <NumberField aria-label="Retention" value={days} onValueChange={setDays} min={1} max={365} suffix="days" />
import * as React from 'react';
import { Minus, Plus } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from '../base/button';
import { Input } from '../base/input';

export interface NumberFieldProps extends Omit<React.ComponentProps<'input'>, 'value' | 'defaultValue' | 'onChange' | 'type' | 'min' | 'max' | 'step'> {
  value: number | null;
  onValueChange(value: number | null): void;
  min?: number;
  max?: number;
  step?: number;
  allowEmpty?: boolean;
  /** Show − and +. */
  steppers?: boolean;
  /** A unit after the number: "days". */
  suffix?: string;
}

/** `n` kept within the bounds and snapped to the step, counted from `min` (or 0). */
export function fitNumber(n: number, { min, max, step = 1 }: { min?: number; max?: number; step?: number }): number {
  const from = min ?? 0;
  let v = from + Math.round((n - from) / step) * step;
  // Snapping can land on a figure like 0.30000000000000004: kept to the step's own decimals.
  const decimals = (String(step).split('.')[1] ?? '').length;
  v = +v.toFixed(decimals);
  if (min !== undefined) v = Math.max(min, v);
  if (max !== undefined) v = Math.min(max, v);
  return v;
}

function NumberField({ value, onValueChange, min, max, step = 1, allowEmpty = false, steppers = true, suffix, className, disabled, onKeyDown, onBlur, ...props }: NumberFieldProps) {
  const [text, setText] = React.useState(value === null ? '' : String(value));
  const [editing, setEditing] = React.useState(false);
  React.useEffect(() => { if (!editing) setText(value === null ? '' : String(value)); }, [value, editing]);
  const bounds = { min, max, step };
  const set = (n: number) => { const v = fitNumber(n, bounds); onValueChange(v); setText(String(v)); };
  const by = (steps: number) => set((value ?? min ?? 0) + steps * step);
  const commit = () => {
    setEditing(false);
    const t = text.trim();
    if (t === '') { if (allowEmpty) onValueChange(null); else setText(value === null ? '' : String(value)); return; }
    const n = Number(t.replace(',', '.'));
    if (Number.isFinite(n)) set(n); else setText(value === null ? '' : String(value));
  };
  const atMin = min !== undefined && value !== null && value <= min;
  const atMax = max !== undefined && value !== null && value >= max;
  // As wide as the longest number it can hold, its unit and its buttons, not the whole row: a number
  // is short (29 Nov 2026). A className with a width wins.
  const figures = Math.max(2, ...[min, max, value, step].filter((n): n is number => typeof n === 'number').map((n) => String(n).length), text.length);
  const width = `calc(${figures}ch + ${suffix ? suffix.length * 0.55 + 0.5 : 0}rem + ${steppers ? 4.5 : 1.5}rem + 2px)`;
  return (
    <div data-slot="number-field" className={cn('relative flex w-(--number-width) max-w-full min-w-0 items-center', className)} style={{ '--number-width': width } as React.CSSProperties}>
      <Input {...props} disabled={disabled} type="text" inputMode={step % 1 === 0 && (min ?? 0) >= 0 ? 'numeric' : 'decimal'}
        role="spinbutton" aria-valuenow={value ?? undefined} aria-valuemin={min} aria-valuemax={max}
        value={text} onChange={(e) => { setEditing(true); setText(e.target.value); }}
        onBlur={(e) => { commit(); onBlur?.(e); }}
        onKeyDown={(e) => {
          onKeyDown?.(e);
          if (e.defaultPrevented) return;
          const keys: Record<string, () => void> = {
            ArrowUp: () => by(e.shiftKey ? 10 : 1), ArrowDown: () => by(e.shiftKey ? -10 : -1),
            PageUp: () => by(10), PageDown: () => by(-10),
            Home: () => { if (min !== undefined) set(min); }, End: () => { if (max !== undefined) set(max); },
            Enter: commit,
          };
          if (!keys[e.key]) return;
          e.preventDefault();
          setEditing(false);
          keys[e.key]();
        }}
        // With a unit the number sits right, against it ("30 days"); without, centred between − and +.
        className={cn('tabular-nums', steppers && (suffix ? 'ps-8 text-right' : 'px-8 text-center'), suffix && 'pe-(--suffix)')}
        style={suffix ? ({ '--suffix': `calc(${steppers ? '2rem' : '0.75rem'} + ${suffix.length * 0.55 + 0.25}rem)` } as React.CSSProperties) : undefined} />
      {suffix && <span aria-hidden className={cn('pointer-events-none absolute top-1/2 -translate-y-1/2 text-sm text-muted-foreground', steppers ? 'right-8' : 'right-3')}>{suffix}</span>}
      {steppers && (
        <>
          <Button type="button" variant="ghost" size="icon-xs" tabIndex={-1} aria-label="Less" disabled={disabled || atMin} onMouseDown={(e) => e.preventDefault()} onClick={() => by(-1)} className="absolute top-1/2 left-1 -translate-y-1/2 text-muted-foreground"><Minus /></Button>
          <Button type="button" variant="ghost" size="icon-xs" tabIndex={-1} aria-label="More" disabled={disabled || atMax} onMouseDown={(e) => e.preventDefault()} onClick={() => by(1)} className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground"><Plus /></Button>
        </>
      )}
    </div>
  );
}

export { NumberField };
