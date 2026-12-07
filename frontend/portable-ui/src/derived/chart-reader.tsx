// ChartReader: the reading layer over a line chart (2 Dec 2026: "hover at a place to see its value at that point and other
// graph QOLs"). Laid over a chart drawn on a 0–100 by 0–100 box, it reads the chart at a point: a pointer or a finger anywhere on it moves
// a vertical guide that snaps to the nearest data time, a dot on each line there, and a tooltip with the time and each line's value (its
// colour, and "projected" for a line that is not measured yet). Focused, the arrow keys step it from one data time to the next (Home and
// End to the ends) and Escape puts it away; what it reads is said to a screen reader as it moves. The chart under it stays decoration.
//
//   <ChartReader stops={[0, 14, 28.6, 100]} at={(x) => `${x}%`} series={[{ key: 'used', label: 'Used', dot: 'bg-foreground', y: usedAt, value: (y) => `${y}%` }]}>
//     <svg viewBox="0 0 100 100" …/>
//   </ChartReader>
import * as React from 'react';
import { cn } from '../lib/utils';

export interface ChartReaderSeries {
  key: string;
  label: string;
  /** The dot's colour class (bg-foreground, bg-warn). */
  dot: string;
  /** The line's height at x (0–100, 0 at the foot), or null where the line has no value. */
  y(x: number): number | null;
  /** Its value at x, in words ("40%"). */
  value(y: number, x: number): string;
  /** Not measured: an assumption or a projection, said beside its value. */
  note?: string;
}

export interface ChartReaderProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  /** The data times, as x (0–100): the guide snaps to them, the arrows step through them. */
  stops: readonly number[];
  /** A time in words ("Mon 30 Nov 09:00"). */
  at(x: number): string;
  series: readonly ChartReaderSeries[];
  /** What is read, for a screen reader ("Weekly use"). */
  label: string;
  children: React.ReactNode;
}

/** Straight-line value of a series of points at x, or null outside it. */
export function lineAt(points: readonly { x: number; pct: number }[], x: number): number | null {
  if (points.length === 0 || x < points[0].x - 1e-6 || x > points[points.length - 1].x + 1e-6) return null;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    if (x <= b.x + 1e-6) return b.x === a.x ? b.pct : a.pct + ((b.pct - a.pct) * (x - a.x)) / (b.x - a.x);
  }
  return points[0].pct;
}

function ChartReader({ stops, at, series, label, className, children, ...props }: ChartReaderProps) {
  const sorted = React.useMemo(() => [...new Set(stops.map((s) => Math.round(s * 100) / 100))].sort((a, b) => a - b), [stops]);
  const [i, setI] = React.useState<number | null>(null);
  const box = React.useRef<HTMLDivElement>(null);
  const x = i === null ? null : sorted[i];
  const nearest = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r || r.width === 0 || sorted.length === 0) return null;
    const pos = (100 * (clientX - r.left)) / r.width;
    let best = 0;
    sorted.forEach((s, k) => { if (Math.abs(s - pos) < Math.abs(sorted[best] - pos)) best = k; });
    return best;
  };
  const read = x === null ? [] : series.map((s) => ({ s, y: s.y(x) })).filter((r): r is { s: ChartReaderSeries; y: number } => r.y !== null);
  const words = x === null ? '' : `${at(x)}: ${read.map((r) => `${r.s.label} ${r.s.value(r.y, x)}${r.s.note ? `, ${r.s.note}` : ''}`).join('; ')}`;
  return (
    <div ref={box} data-slot="chart-reader" tabIndex={0} role="group" aria-roledescription="chart" aria-label={`${label}: use the arrow keys to read it`}
      className={cn('relative touch-pan-y outline-none ui-focus', className)} {...props}
      onPointerMove={(e) => setI(nearest(e.clientX))}
      onPointerDown={(e) => setI(nearest(e.clientX))}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse' && document.activeElement !== box.current) setI(null); }}
      onBlur={() => setI(null)}
      onKeyDown={(e) => {
        if (!sorted.length) return;
        const last = sorted.length - 1;
        const next = e.key === 'ArrowRight' ? Math.min(last, (i ?? -1) + 1) : e.key === 'ArrowLeft' ? Math.max(0, (i ?? last + 1) - 1)
          : e.key === 'Home' ? 0 : e.key === 'End' ? last : undefined;
        if (next !== undefined) { e.preventDefault(); setI(next); }
        else if (e.key === 'Escape' && i !== null) { e.preventDefault(); e.stopPropagation(); setI(null); }
      }}>
      {children}
      {x !== null && (
        <>
          <span aria-hidden data-slot="chart-reader-guide" className="pointer-events-none absolute inset-y-0 w-px bg-muted-foreground" style={{ left: `${x}%` }} />
          {read.map((r) => (
            <span key={r.s.key} aria-hidden data-slot="chart-reader-dot" data-series={r.s.key}
              className={cn('pointer-events-none absolute size-2 -translate-x-1/2 translate-y-1/2 rounded-full ring-2 ring-card', r.s.dot)}
              style={{ left: `${x}%`, bottom: `${Math.min(100, Math.max(0, r.y))}%` }} />
          ))}
          <div aria-hidden data-slot="chart-reader-tip"
            className={cn('pointer-events-none absolute bottom-full z-20 mb-1.5 grid min-w-32 gap-0.5 rounded-md border bg-popover px-2 py-1.5 text-xs text-popover-foreground shadow-md',
              x > 60 ? '-translate-x-full' : x > 40 ? '-translate-x-1/2' : '')}
            style={{ left: `${x}%` }}>
            <span className="font-medium">{at(x)}</span>
            {read.map((r) => (
              <span key={r.s.key} className="flex items-center gap-1.5 whitespace-nowrap">
                <span aria-hidden className={cn('size-2 shrink-0 rounded-full', r.s.dot)} />
                <span className="text-muted-foreground">{r.s.label}</span>
                <span className="ms-auto ps-2 font-medium tabular-nums">{r.s.value(r.y, x)}</span>
                {r.s.note && <span className="text-muted-foreground">({r.s.note})</span>}
              </span>
            ))}
          </div>
        </>
      )}
      <span role="status" aria-live="polite" className="sr-only">{words}</span>
    </div>
  );
}

export { ChartReader };
