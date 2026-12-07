// TimePicker: a time of day, typed ("930", "9:30 pm", "21.30") or picked from a list every quarter
// hour (a Combobox): what is typed is read when the field is left or Enter is pressed, and shown back
// in the locale's own way (9:30 AM, or 09:30). `HH:mm`, 24 hour, in and out; '' for none.
//
//   <TimePicker aria-label="Starts at" value={at} onValueChange={setAt} />
import * as React from 'react';
import { Clock } from 'lucide-react';
import { cn } from '../lib/utils';
import { Combobox } from './combobox';

export interface TimePickerProps {
  /** `HH:mm`, or ''. */
  value: string;
  onValueChange(value: string): void;
  /** 12 hour (9:30 AM); default: the locale's own. */
  hour12?: boolean;
  /** Minutes between the times in the list. */
  minuteStep?: number;
  placeholder?: string;
  disabled?: boolean;
  locale?: string;
  'aria-label'?: string;
  id?: string;
  className?: string;
}

/** What was typed, as `HH:mm`, or null when it is not a time. */
export function readTime(text: string): string | null {
  const t = text.trim().toLowerCase().replace(/\s+/g, '');
  const m = /^(\d{1,2})(?:[:.h]?(\d{2}))?(am|pm|a|p)?$/.exec(t);
  if (!m) return null;
  let h = +m[1];
  const min = m[2] ? +m[2] : 0;
  const half = m[3]?.[0];
  if (half) { if (h < 1 || h > 12) return null; h = (h % 12) + (half === 'p' ? 12 : 0); }
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

export function formatClock(hhmm: string, { hour12, locale }: { hour12?: boolean; locale?: string } = {}): string {
  const [h, m] = hhmm.split(':').map(Number);
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', hour12, timeZone: 'UTC' }).format(new Date(Date.UTC(2000, 0, 1, h, m)));
}

function TimePicker({ value, onValueChange, hour12, minuteStep = 15, placeholder = 'Time', disabled, locale, className, ...props }: TimePickerProps) {
  const shown = (v: string) => (v ? formatClock(v, { hour12, locale }) : '');
  const [text, setText] = React.useState(shown(value));
  const [typing, setTyping] = React.useState(false);
  React.useEffect(() => { if (!typing) setText(shown(value)); }, [value, typing, hour12, locale]); // eslint-disable-line react-hooks/exhaustive-deps
  const times = React.useMemo(() => {
    const out: { value: string; label: string }[] = [];
    for (let m = 0; m < 24 * 60; m += minuteStep) {
      const v = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
      out.push({ value: v, label: formatClock(v, { hour12, locale }) });
    }
    return out;
  }, [minuteStep, hour12, locale]);
  const label = new Map(times.map((t) => [t.value, t.label]));
  const take = (v: string) => { setTyping(false); onValueChange(v); setText(shown(v)); };
  const settle = () => {
    setTyping(false);
    if (!text.trim()) { onValueChange(''); return; }
    const v = readTime(text);
    if (v) take(v); else setText(shown(value));
  };
  return (
    <div data-slot="time-picker" className={cn('relative w-32 max-w-full min-w-0', className)}>
      <Clock aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 z-10 size-4 -translate-y-1/2 text-muted-foreground" />
      <Combobox {...props} value={text} disabled={disabled} placeholder={placeholder} inputClassName="ps-8 tabular-nums"
        onValueChange={(t) => { setTyping(true); setText(t); }}
        options={times}
        // While typing, the times that start as typed (by their words or their 24-hour form); the list scrolls to the value when it opens.
        filter={(v, q) => !typing || (label.get(v) ?? v).toLowerCase().replace(/\s/g, '').startsWith(q.toLowerCase().replace(/\s/g, '')) || v.startsWith(q) || v === readTime(q)}
        onChoose={(v) => { const t = readTime(v) ?? (times.find((x) => x.label === v)?.value ?? null); if (t) take(t); else settle(); }}
        allowCreate={false}
        onBlur={settle} />
    </div>
  );
}

export { TimePicker };
