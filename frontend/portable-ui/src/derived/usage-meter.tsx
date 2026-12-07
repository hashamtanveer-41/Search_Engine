// UsageMeter: how much of a limit is used (CI minutes, storage, seats): "1,240 / 2,000 minutes" over a
// bar that turns warn from 80% and bad at the limit; with no limit, the number alone and "No limit".
// Battery: a device's charge, a small cell that fills, warn under 20% and bad under 10%, a bolt while
// charging, the percent beside it.
//
//   <UsageMeter label="CI minutes used" used={1240} limit={2000} unit="minutes" />
import * as React from 'react';
import { Zap } from 'lucide-react';
import { cn } from '../lib/utils';
import { TONE_FILL, TONE_TEXT, type Tone } from '../lib/tone';
import { Progress } from '../base/progress';

export interface UsageMeterProps extends React.ComponentProps<'div'> {
  used: number;
  /** null: no limit. */
  limit: number | null;
  unit: string;
  /** What is measured: the bar's name. */
  label: string;
  /** The numbers over the bar (off when the caller draws them). */
  caption?: boolean;
  /** Where it turns warn and bad, as fractions of the limit. */
  warnAt?: number;
  badAt?: number;
  format?(n: number): string;
}

/** The tone of a share of a limit. */
export function usageTone(used: number, limit: number, warnAt = 0.8, badAt = 1): Tone {
  const share = limit > 0 ? used / limit : 0;
  return share >= badAt ? 'bad' : share >= warnAt ? 'warn' : 'ok';
}

function UsageMeter({ used, limit, unit, label, caption = true, warnAt = 0.8, badAt = 1, format = (n) => n.toLocaleString(), className, ...props }: UsageMeterProps) {
  const tone = limit === null ? 'neutral' : usageTone(used, limit, warnAt, badAt);
  return (
    <div data-slot="usage-meter" data-tone={tone} className={cn('grid gap-1.5', className)} {...props}>
      {caption && (
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="tabular-nums"><span className="font-medium">{format(used)}</span>{limit !== null && <span className="text-muted-foreground"> / {format(limit)}</span>} <span className="text-muted-foreground">{unit}</span></span>
          {limit === null ? <span className="text-xs text-muted-foreground">No limit on this plan</span>
            : <span className={cn('text-xs tabular-nums', tone === 'ok' ? 'text-muted-foreground' : TONE_TEXT[tone])}>{Math.round((100 * used) / Math.max(1, limit))}%</span>}
        </div>
      )}
      {limit !== null && <Progress aria-label={label} value={Math.min(100, (100 * used) / Math.max(1, limit))} tone={tone === 'ok' ? undefined : tone} className="h-1.5" />}
    </div>
  );
}

export interface BatteryProps extends React.ComponentProps<'span'> {
  percent?: number | null;
  charging?: boolean;
}

function Battery({ percent, charging = false, className, ...props }: BatteryProps) {
  if (percent === null || percent === undefined) return null;
  const p = Math.max(0, Math.min(100, Math.round(percent)));
  const tone: Tone = charging ? 'ok' : p < 10 ? 'bad' : p < 20 ? 'warn' : 'neutral';
  return (
    <span data-slot="battery" data-tone={tone} role="img" aria-label={`Battery ${p}%${charging ? ', charging' : ''}`}
      className={cn('inline-flex items-center gap-1 text-xs tabular-nums', tone === 'neutral' ? 'text-muted-foreground' : TONE_TEXT[tone], className)} {...props}>
      <span aria-hidden className="relative flex h-2.5 w-5 rounded-[3px] border border-current p-px after:absolute after:top-1/2 after:-right-[3px] after:h-1 after:w-0.5 after:-translate-y-1/2 after:rounded-r-sm after:bg-current">
        <span className={cn('h-full rounded-[1px]', tone === 'neutral' ? 'bg-muted-foreground' : TONE_FILL[tone])} style={{ width: `${p}%` }} />
      </span>
      {charging && <Zap aria-hidden className="size-3" />}
      <span aria-hidden>{p}%</span>
    </span>
  );
}

export { UsageMeter, Battery };
