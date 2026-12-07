// DeadlineBadge: a due date that needs attention, as a chip: "Due in 2 days" (warn) when it is near,
// "Overdue 3 days" (bad) when it has passed, and nothing while it is far off, when there is none, or
// once the work is done. The date itself is its hint.
//
//   <DeadlineBadge deadline="2026-12-01" />
import * as React from 'react';
import { CalendarClock } from 'lucide-react';
import { Chip } from '../base/chip';

export interface DeadlineBadgeProps extends Omit<React.ComponentProps<'span'>, 'children' | 'title'> {
  /** `YYYY-MM-DD`, or null for none. */
  deadline: string | null;
  /** The work is finished: nothing is drawn. */
  done?: boolean;
  /** Days ahead that count as near. */
  soonDays?: number;
  /** The hover hint; the date by default, false for none. */
  title?: string | false;
  /** Today, for tests and for a caller with its own clock. */
  today?: Date;
}

/** Whole days from `today` to `deadline` (negative when it has passed), counted in the local calendar. */
export function daysUntil(deadline: string, today: Date): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(deadline);
  if (!m) return null;
  const due = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((due - now) / 86_400_000);
}

const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;

function DeadlineBadge({ deadline, done = false, soonDays = 3, title, today = new Date(), ...props }: DeadlineBadgeProps) {
  if (!deadline || done) return null;
  const left = daysUntil(deadline, today);
  if (left === null || left > soonDays) return null;
  const words = left < 0 ? `Overdue ${days(-left)}` : left === 0 ? 'Due today' : left === 1 ? 'Due tomorrow' : `Due in ${days(left)}`;
  const hint = title === false ? undefined : (title ?? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(`${deadline}T00:00:00`)));
  return (
    <Chip data-slot="deadline-badge" tone={left < 0 ? 'bad' : 'warn'} title={hint} className="gap-1 [&_svg]:size-3" {...props}>
      <CalendarClock aria-hidden />{words}
    </Chip>
  );
}

export { DeadlineBadge };
