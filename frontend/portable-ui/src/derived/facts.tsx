// Facts: the figures and facts about one thing, read at a glance, in two to five columns (a job's machine, how long it ran, its branch and
// commit; an account's week, what is left, what was spent). The kit's DescriptionList in its grid layout, with what makes it read quickly:
// an icon per term, the value in its kind's colour (a branch, a commit, a deploy) or its tone (left: ok, running low: warn), a state from
// the standard set where the value is one, and "Not yet" in muted words where there is nothing yet (never a bare dash).
//
//   <Facts facts={[{ term: 'Machine', icon: Server, value: 'omen-16' }, { term: 'Branch', kind: 'commit', icon: GitBranch, value: 'main' }]} />
//
// FactLine: the same facts as one line a card's subtitle can hold (Murillo: "too verbose, use icons instead"): each its icon in
// place of its term, the term its tooltip and what a screen reader hears; a long value cut with the whole in the tooltip. A fact with no
// value is left out; `value: true` draws its icon alone ("read-only").
//
//   <FactLine facts={[{ term: 'Runs on', icon: Cloud, value: 'AWS' }, { term: 'Branch', icon: GitBranch, value: 'main', mono: true }]} />
import * as React from 'react';
import type { LucideIcon } from 'lucide-react';
import { KINDS, type ThingKind } from '../lib/kinds';
import type { StateLook } from '../lib/states';
import { cn } from '../lib/utils';
import { DescriptionItem, DescriptionList } from './description-list';
import { StateBadge } from './state-badge';

export type FactTone = 'ok' | 'warn' | 'bad' | 'info' | 'neutral';

export interface Fact {
  /** What it is: "Machine", "Left this week". */
  term: React.ReactNode;
  /** Its value; none (undefined, null, '') reads "Not yet". */
  value?: React.ReactNode;
  /** A state from the standard set, drawn as its badge in place of a value. */
  state?: StateLook;
  /** The term's icon. */
  icon?: LucideIcon;
  /** The value in this kind's colour (a branch or commit: 'commit'; a deploy: 'deploy'). */
  kind?: ThingKind;
  /** Or in this tone's colour. */
  tone?: FactTone;
  /** A muted line under the value ("measured"). */
  note?: React.ReactNode;
  /** The value in monospace (an id, a commit). */
  mono?: boolean;
  /** A key, when the term is not a string. */
  id?: string;
}

const TONE_INK: Record<FactTone, string> = { ok: 'text-ok', warn: 'text-warn', bad: 'text-bad', info: 'text-info', neutral: '' };

export interface FactsProps extends Omit<React.ComponentProps<'dl'>, 'children'> {
  facts: readonly Fact[];
  /** The most columns on a wide screen; two on a phone. */
  columns?: 2 | 3 | 4 | 5;
  /** What "nothing yet" says. */
  missing?: string;
}

function Facts({ facts, columns = 4, missing = 'Not yet', className, ...props }: FactsProps) {
  return (
    <DescriptionList data-slot="facts" layout="grid" columns={columns} className={cn('gap-x-4 gap-y-3', className)} {...props}>
      {facts.map((f, i) => {
        const none = !f.state && (f.value === undefined || f.value === null || f.value === '');
        const Icon = f.icon ?? (f.kind ? KINDS[f.kind].icon : undefined);
        return (
          <DescriptionItem key={f.id ?? (typeof f.term === 'string' ? f.term : i)} data-slot="fact"
            term={<span className="inline-flex min-w-0 items-center gap-1.5">{Icon && <Icon aria-hidden className="size-3.5 shrink-0" />}{f.term}</span>}>
            {f.state ? <StateBadge look={f.state} /> : none ? <span data-slot="fact-missing" className="text-muted-foreground">{missing}</span> : (
              <span className={cn('font-medium tabular-nums', f.mono && 'font-mono text-[13px]', f.kind ? KINDS[f.kind].ink : f.tone && TONE_INK[f.tone])}>{f.value}</span>
            )}
            {f.note && <span className="block text-xs text-muted-foreground">{f.note}</span>}
          </DescriptionItem>
        );
      })}
    </DescriptionList>
  );
}

export interface FactLineProps extends Omit<React.ComponentProps<'span'>, 'children'> {
  /** Each with an icon, its term a string (the icon's name). */
  facts: readonly (Omit<Fact, 'term' | 'note'> & { term: string })[];
}

function FactLine({ facts, className, ...props }: FactLineProps) {
  const shown = facts.filter((f) => f.state || !(f.value === undefined || f.value === null || f.value === '' || f.value === false));
  if (!shown.length) return null;
  return (
    <span data-slot="fact-line" className={cn('flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground', className)} {...props}>
      {shown.map((f) => {
        const Icon = f.icon ?? (f.kind ? KINDS[f.kind].icon : undefined);
        const none = f.value === true;
        return (
          <span key={f.id ?? f.term} data-slot="fact" title={typeof f.value === 'string' ? `${f.term}: ${f.value}` : f.term} className="inline-flex min-w-0 items-center gap-1.5">
            {Icon && <Icon aria-hidden className="size-3.5 shrink-0" />}
            <span className="sr-only">{none ? f.term : `${f.term}: `}</span>
            {f.state ? <StateBadge look={f.state} className="text-xs font-normal" />
              : !none && <span className={cn('min-w-0 truncate', f.mono && 'font-mono', f.kind ? KINDS[f.kind].ink : f.tone && TONE_INK[f.tone])}>{f.value}</span>}
          </span>
        );
      })}
    </span>
  );
}

export { Facts, FactLine };
