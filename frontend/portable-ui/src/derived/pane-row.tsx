// Panes side by side at even widths, any of them folded to a strip (3 Dec 2026: "when space not available show that
// strip … strip could be made in between 2 workspaces as well … since not resizable the width is divided equally, so others should not
// move uselessly"). For a group of workspaces on a tablet or a desktop with more of them than fit: each has its place in the row, a pane
// (Split's own, SplitPaneFrame) or, when there is no room for it, a thin strip the full height, its name written down it, so a strip may
// stand between two panes.
//
// Not resized by hand: the panes share what the strips leave evenly; nothing is reordered, the others widen or narrow. A pane collapsing
// to its strip, or a strip opening, moves (3 Dec 2026: "add proper expanding and closing animations to panes"): the
// columns ease to their new widths together (grid-template-columns in pixels, the same number of tracks before and after, so the browser
// eases them). Only the text is kept from reflowing ("only freeze the chat on expansion and contraction, the title bar and compose etc,
// should remain valid, ideally, only text is stopped from reflowing"): what a pane marks `data-pane-hold` (a chat's thread, the heavy part)
// is laid out once at its settled width (a pane going, the width it had) and held there, clipped by the moving edge, so nothing rewraps
// on the way or snaps at the end (a pane narrowing rewraps once, as it starts); everything else in the pane (its header, a chat's foot)
// follows the column's width every frame, by its own rules. Collapsing, the pane narrows with its column and
// crossfades to its strip as it lands; opening, the strip fades out at once and the pane grows from it, its thread already at its final
// width. A swap does both at once. Fast in, slower out (MOTION.open); with reduced motion, at once.
import * as React from 'react';
import { Button } from '../base/button';
import { MOTION } from '../lib/motion';
import { cn } from '../lib/utils';
import { SplitPaneFrame, type SplitPane } from './split';

/** The width of a strip. */
export const PANE_STRIP_WIDTH = 40;

/** On what in a pane is held at a fixed width while the panes move (a thread of messages), so its text does not reflow. */
export const PANE_HOLD = 'data-pane-hold';

export interface RowPane extends SplitPane {
  /** Folded: drawn as this (a PaneStrip, in whatever opens its menu) instead of the pane, in its own place. */
  strip?: React.ReactNode;
}

export interface PaneRowProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  panes: RowPane[];
}

type Kind = 'pane' | 'strip';
/** A change on its way: each column's width before and after, and what each was. */
interface Move { was: Record<string, Kind>; from: Record<string, number>; to: Record<string, number>; ms: number; n: number }

const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
/** Each column's width in pixels at `width`: a strip its own (and its edge), the panes an even share of the rest. */
function widths(ids: string[], kinds: Record<string, Kind>, width: number) {
  const strip = (i: number) => PANE_STRIP_WIDTH + (i > 0 ? 1 : 0);
  const stripped = ids.reduce((sum, id, i) => sum + (kinds[id] === 'strip' ? strip(i) : 0), 0);
  const panes = ids.filter((id) => kinds[id] === 'pane').length;
  const share = panes ? Math.max(0, width - stripped) / panes : 0;
  return Object.fromEntries(ids.map((id, i) => [id, kinds[id] === 'strip' ? strip(i) : share]));
}
/** The fades round a move: what comes waits until its column is nearly there. */
const fadeOf = (el: Element | null, show: boolean, ms: number, delay = 0) =>
  el?.animate?.([{ opacity: show ? 0 : 1 }, { opacity: show ? 1 : 0 }], { duration: ms, delay, easing: 'ease-out', fill: 'both' });

/** Its width, as it changes. */
function useWidth(ref: React.RefObject<HTMLElement | null>) {
  const [width, setWidth] = React.useState(0);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setWidth(el.getBoundingClientRect().width);
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return width;
}

/** The panes, each its own column: a pane takes an even share of what the strips leave, a strip its own width. */
export function PaneRow({ panes, className, style, ...props }: PaneRowProps) {
  const uid = React.useId();
  const box = React.useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const ids = panes.map((p) => p.id);
  const kinds: Record<string, Kind> = Object.fromEntries(panes.map((p) => [p.id, p.strip ? 'strip' : 'pane']));
  const sig = panes.map((p) => `${p.id}:${kinds[p.id]}`).join('\n');
  // What each looked like last, a pane's and a strip's, to draw the one going while it goes.
  const kept = React.useRef(new Map<string, RowPane>());
  // A change of kinds starts a move, from the widths it had: set while rendering, so the pane going is never unmounted on the way.
  const [last, setLast] = React.useState({ sig, kinds });
  const [move, setMove] = React.useState<Move | null>(null);
  // Not while it is first laid out (its width, and so how many fit, only known after the first frames): that is no one's change.
  const [born] = React.useState(() => Date.now());
  if (sig !== last.sig) {
    setLast({ sig, kinds });
    const same = Object.keys(last.kinds).length === ids.length && ids.every((id) => id in last.kinds);
    const opening = ids.some((id) => last.kinds[id] === 'strip' && kinds[id] === 'pane');
    const folding = ids.some((id) => last.kinds[id] === 'pane' && kinds[id] === 'strip');
    setMove(same && width > 0 && Date.now() - born > 400 && (opening || folding) && !reduced()
      ? { was: last.kinds, from: widths(ids, last.kinds, width), to: widths(ids, kinds, width), ms: folding ? MOTION.open.ms.out : MOTION.open.ms.in, n: (move?.n ?? 0) + 1 }
      : null);
  }
  // Over when its columns are there (what fades in ends with them); a clock besides, should no transition run or end.
  React.useEffect(() => {
    if (!move) return;
    const t = window.setTimeout(() => setMove(null), move.ms * 4 + 200);
    return () => window.clearTimeout(t);
  }, [move]);
  // The fades, once the move is drawn (on the compositor: opacity only); let go with it, so none is left holding an opacity.
  React.useLayoutEffect(() => {
    const row = box.current;
    if (!move || !row) return;
    const fades: (Animation | undefined)[] = [];
    const fade = (...a: Parameters<typeof fadeOf>) => fades.push(fadeOf(...a));
    const q = (id: string, part: string) => Array.from(row.querySelectorAll<HTMLElement>(`[data-part=${part}]`)).find((el) => el.closest<HTMLElement>('[data-slot=pane-row-col]')?.dataset.pane === id) ?? null;
    for (const id of ids) {
      if (move.was[id] === 'pane' && kinds[id] === 'strip') { fade(q(id, 'pane-row-going'), false, Math.round(move.ms * 0.3), Math.round(move.ms * 0.7)); fade(q(id, 'pane-row-strip'), true, Math.round(move.ms * 0.3), Math.round(move.ms * 0.7)); }
      if (move.was[id] === 'strip' && kinds[id] === 'pane') fade(q(id, 'pane-row-going'), false, Math.round(move.ms * 0.3));
    }
    // What is held: laid out once with its pane at its settled width (no paint between), then kept at that width till the move ends.
    const held: HTMLElement[] = [];
    for (const id of ids) {
      const pane = q(id, 'pane-row-pane') ?? q(id, 'pane-row-going');
      const holds = pane ? Array.from(pane.querySelectorAll<HTMLElement>(`[${PANE_HOLD}]`)) : [];
      if (!pane || !holds.length) continue;
      pane.style.flex = 'none';
      pane.style.width = `${kinds[id] === 'strip' ? move.from[id] : move.to[id]}px`;
      const at = holds.map((el) => el.getBoundingClientRect().width);
      pane.style.flex = pane.style.width = '';
      holds.forEach((el, k) => { el.style.width = `${at[k]}px`; el.style.flexShrink = '0'; held.push(el); });
    }
    return () => { fades.forEach((f) => f?.cancel()); held.forEach((el) => { el.style.width = el.style.flexShrink = ''; }); };
  }, [move?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  for (const p of panes) kept.current.set(`${p.id}:${kinds[p.id]}`, p);

  const at = move?.to ?? (width > 0 ? widths(ids, kinds, width) : null);
  const tracks = at ? ids.map((id) => `${at[id]}px`).join(' ') : panes.map((p) => (p.strip ? 'auto' : 'minmax(0,1fr)')).join(' ');
  const pane = (p: RowPane, i: number, part: string, extra?: React.ComponentProps<'section'>) => (
    <SplitPaneFrame key="pane" pane={p} labelId={`${uid}-${i}`} tabIndex={-1} data-part={part} {...extra}
      className={cn('flex-1 outline-none', extra?.className)} />
  );
  // A strip on its way out is a new node (its own key): the button that was pressed goes, so a menu closing hands the focus nowhere.
  const strip = (p: RowPane, part: string, extra?: React.ComponentProps<'div'>) => (
    <div key={part === 'pane-row-going' ? 'strip-going' : 'strip'} data-slot="pane-row-strip" data-part={part} data-pane={p.id} {...extra} className={cn('flex h-full min-h-0', extra?.className)}>{p.strip}</div>
  );
  return (
    <div ref={box} data-slot="pane-row" className={cn('grid min-h-0 min-w-0 overflow-hidden', className)}
      style={{ gridTemplateColumns: tracks, ...(move ? { transition: `grid-template-columns ${move.ms}ms var(--ease-settle)` } : null), ...style }}
      {...props} data-pane-row="" data-moving={move ? '' : undefined}
      onTransitionEnd={(e) => { props.onTransitionEnd?.(e); if (move && e.target === box.current && e.propertyName === 'grid-template-columns') setMove(null); }}>
      {panes.map((p, i) => {
        const was = move?.was[p.id];
        const changing = !!was && was !== kinds[p.id];
        const going = changing ? kept.current.get(`${p.id}:${was}`) : undefined;
        const goingProps = { 'aria-hidden': true, inert: true } as const;
        return (
          <div key={p.id} data-slot="pane-row-col" data-pane={p.id} data-kind={kinds[p.id]} data-moving={changing ? (was === 'pane' ? 'folding' : 'opening') : undefined}
            className={cn('relative flex min-h-0 min-w-0 overflow-hidden', i > 0 && 'border-s')}>
            {p.strip ? [
              going && pane(going, i, 'pane-row-going', { ...goingProps, className: 'pointer-events-none absolute inset-0' }),
              strip(p, 'pane-row-strip'),
            ] : [
              pane(p, i, 'pane-row-pane'),
              going && strip(going, 'pane-row-going', { ...goingProps, className: 'pointer-events-none absolute inset-y-0 start-0 w-10' }),
            ]}
          </div>
        );
      })}
    </div>
  );
}

export interface PaneStripProps extends React.ComponentProps<typeof Button> {
  /** Its name, written down it. */
  title: string;
  /** At its top, where a pane's header has it. */
  icon?: React.ReactNode;
  /** At its foot: its state (a dot), what is unread. */
  foot?: React.ReactNode;
}

/** A pane folded: the kit's Button, the full height, its icon at the top, its name down it, its state at the foot. */
export function PaneStrip({ title, icon, foot, className, ...props }: PaneStripProps) {
  return (
    <Button variant="ghost" data-part="pane-strip" aria-label={props['aria-label'] ?? title}
      className={cn('h-full w-10 rounded-none bg-sidebar px-0 py-3 text-[13px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground', className)} {...props}>
      <span className="flex h-full min-h-0 w-full flex-col items-center gap-3">
        {icon && <span aria-hidden className="flex shrink-0 [&_svg]:size-4">{icon}</span>}
        <span data-slot="pane-strip-title" className="min-h-0 truncate [writing-mode:vertical-rl]">{title}</span>
        {foot && <span className="mt-auto flex shrink-0 flex-col items-center gap-2">{foot}</span>}
      </span>
    </Button>
  );
}
