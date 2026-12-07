// StepRail: where a walkthrough is, as one slim bar of segments and one line under it (2 Dec 2026: "this horizontal rail
// could be improved way way better, rethink it from the ground up"; "use that here as well, another variant if you so require the
// difference"). Each step is a segment: done (filled, in the ok colour), the current one (filled, in ink), skipped (a dashed edge),
// ahead (empty). The line under it says the current step by name, with "Step 2 of 4", and at its end what comes next: in a `skippable`
// walkthrough (the first sign-in) a Skip for now, in an `ordered` one (a new App, every step required in turn) the next step's name.
// A segment's name and state are its label (and its tooltip); done and skipped steps can be gone back to, ahead ones only in a
// skippable walkthrough. The same on a phone: nothing wraps, nothing is cut.
//
//   <StepRail mode="ordered" steps={[{ key: 'name', label: 'Name', state: 'done' }, { key: 'repos', label: 'Repos', state: 'current' }, …]}
//     onChoose={(key) => go(key)} />
import * as React from 'react';
import { Check, SkipForward } from 'lucide-react';
import { Button } from '../base/button';
import { cn } from '../lib/utils';

export type StepRailState = 'done' | 'current' | 'skipped' | 'todo';
export interface StepRailStep {
  key: string;
  label: string;
  state: StepRailState;
}

const WORD: Record<StepRailState, string> = { done: 'done', current: 'now', skipped: 'skipped', todo: 'not yet' };

const SEGMENT: Record<StepRailState, string> = {
  done: 'bg-ok',
  current: 'bg-foreground',
  skipped: 'border border-dashed border-muted-foreground bg-transparent',
  todo: 'bg-border',
};

export interface StepRailProps extends Omit<React.ComponentProps<'nav'>, 'children'> {
  steps: readonly StepRailStep[];
  /** skippable: any step can be gone to, and the line offers Skip for now. ordered: required in turn, steps ahead locked. */
  mode?: 'skippable' | 'ordered';
  /** A press on a segment it may go to (its key). */
  onChoose?(key: string): void;
  /** Skip the current step (skippable only); the line shows Skip for now. */
  onSkip?(): void;
  /** The rail's name for a screen reader. */
  label?: string;
}

function StepRail({ steps, mode = 'ordered', onChoose, onSkip, label = 'Steps', className, ...props }: StepRailProps) {
  const at = Math.max(0, steps.findIndex((s) => s.state === 'current'));
  const current = steps[at];
  const next = steps.slice(at + 1).find((s) => s.state === 'todo' || s.state === 'skipped');
  const canGo = (s: StepRailStep) => !!onChoose && s.state !== 'current' && (mode === 'skippable' || s.state !== 'todo');
  return (
    <nav data-slot="step-rail" data-mode={mode} aria-label={label} className={cn('grid min-w-0 gap-2.5', className)} {...props}>
      <ol className="flex min-w-0 gap-1.5">
        {steps.map((s, i) => {
          const name = `Step ${i + 1}, ${s.label}: ${WORD[s.state]}`;
          const bar = <span aria-hidden className={cn('block h-1.5 w-full rounded-full transition-colors', SEGMENT[s.state])} />;
          return (
            <li key={s.key} data-state={s.state} aria-current={s.state === 'current' ? 'step' : undefined} className="min-w-0 flex-1">
              {canGo(s) ? (
                // the bar is slim; the press is the full height of the row around it
                <button type="button" title={name} aria-label={name} onClick={() => onChoose!(s.key)}
                  className="group block w-full rounded-sm py-2 outline-none ui-focus hover:[&>span]:opacity-80">{bar}</button>
              ) : (
                <span title={name} className="block py-2"><span className="sr-only">{name}</span>{bar}</span>
              )}
            </li>
          );
        })}
      </ol>
      {current && (
        <div className="flex min-w-0 items-center gap-3">
          <p className="flex min-w-0 flex-1 items-baseline gap-2">
            <span data-slot="step-rail-current" className="truncate text-sm font-semibold">{current.label}</span>
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">Step {at + 1} of {steps.length}</span>
          </p>
          {mode === 'skippable' && onSkip ? (
            <Button size="sm" variant="ghost" onClick={onSkip} className="-me-2 shrink-0 text-muted-foreground"><SkipForward />Skip for now</Button>
          ) : next ? (
            <span className="min-w-0 shrink truncate text-xs text-muted-foreground">Next: {next.label}</span>
          ) : steps.every((s) => s.state !== 'todo') ? (
            <span className="inline-flex shrink-0 items-center gap-1 text-xs text-ok"><Check aria-hidden className="size-3.5" />Last step</span>
          ) : null}
        </div>
      )}
    </nav>
  );
}

export { StepRail };
