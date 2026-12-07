// DatePicker: a calendar date, chosen from a month (MonthGrid) that opens under a field-like button:
// the button says the date in words ("29 Nov 2026"), the month opens on it, a pick closes it and puts
// the focus back. Today and Clear sit under the month. `YYYY-MM-DD` in and out, no time zone.
//
//   <Field label="Due"><DatePicker value={due} onValueChange={setDue} min={todayIso()} /></Field>
import * as React from 'react';
import { CalendarDays, X } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from '../base/button';
import { Popover, PopoverContent, PopoverTrigger } from '../base/popover';
import { useFieldControl } from '../base/field-context';
import { dayNumber, MonthGrid, todayIso } from './month-grid';

export interface DatePickerProps extends Omit<React.ComponentProps<'button'>, 'value' | 'onChange'> {
  /** `YYYY-MM-DD`, or '' for none. */
  value: string;
  onValueChange(value: string): void;
  min?: string;
  max?: string;
  placeholder?: string;
  /** Offer Clear (a date that may be empty). */
  clearable?: boolean;
  locale?: string;
}

// Like a number, a date is short: the field is as wide as one (29 Nov 2026), not the row.
/** The button that is drawn as a field (styles.css, Fields: its fill, edge, hover and focus bar come
 *  from its data-slot), for a picker that opens a popover. */
export const PICKER_FIELD = 'flex h-8 w-full min-w-0 items-center gap-2 rounded-md border border-input px-3 text-start text-sm outline-none disabled:pointer-events-none disabled:opacity-50 pointer-coarse:h-11 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground';

function DatePicker({ value, onValueChange, min, max, placeholder = 'Choose a date', clearable = false, locale, className, disabled, ...props }: DatePickerProps) {
  const [open, setOpen] = React.useState(false);
  const wired = useFieldControl(props);
  const n = dayNumber(value);
  const words = n === null ? '' : new Intl.DateTimeFormat(locale, { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(n * 86_400_000));
  const lo = dayNumber(min), hi = dayNumber(max), t = dayNumber(todayIso())!;
  const todayFits = (lo === null || t >= lo) && (hi === null || t <= hi);
  const pick = (d: string) => { onValueChange(d); setOpen(false); };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" data-slot="date-picker" disabled={disabled} {...wired} className={cn(PICKER_FIELD, 'w-44 max-w-full', className)}>
          <CalendarDays aria-hidden />
          <span className={cn('flex-1 truncate', !words && 'text-muted-foreground')}>{words || placeholder}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-2">
        <MonthGrid value={value || undefined} onSelect={pick} min={min} max={max} locale={locale} autoFocus />
        <div className="mt-1 flex items-center gap-1 border-t pt-2">
          <Button type="button" variant="ghost" size="sm" disabled={!todayFits} onClick={() => pick(todayIso())}>Today</Button>
          {clearable && value && <Button type="button" variant="ghost" size="sm" className="ms-auto text-muted-foreground" onClick={() => pick('')}><X />Clear</Button>}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export { DatePicker };
