// Wizard: a form too tall for the screen, as a few short steps (2 Dec 2026: "make a wizard from popups where the user has to
// scroll"). Three parts, used together inside a form or a dialog:
//   StepBar      the steps in a row, each its number (a tick once passed) and its name; the one now is marked, one passed can be pressed
//                to go back to it, one ahead cannot unless `reached` says so (an edit); on a phone only the one now keeps its name;
//   WizardNav    Cancel, Back, and Next, or on the last step the form's own submit (its words: "Create schedule");
//   useWizard    which step is now, and the moves between them.
// Next is off while the step now has a problem, and says it (`problem`), so nothing is skipped past unseen; the last step's submit is the
// caller's (a `type="submit"` in the form), so Enter in a field still sends the form as before.
//
//   const w = useWizard(STEPS.length);
//   <StepBar steps={STEPS} current={w.step} onStep={w.go} />
//   {w.step === 0 && <NameFields />}…
//   <WizardNav wizard={w} problem={problem} onCancel={close} finish={<Button type="submit">Create</Button>} />
import * as React from 'react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../base/button';
import { cn } from '../lib/utils';

export interface WizardStep {
  key: string;
  label: string;
}

export interface Wizard {
  step: number;
  count: number;
  first: boolean;
  last: boolean;
  go(step: number): void;
  next(): void;
  back(): void;
}

/** Which step is now, of `count`, and the moves: never before the first or past the last. */
export function useWizard(count: number, start = 0): Wizard {
  const [step, setStep] = React.useState(start);
  const at = Math.min(step, Math.max(0, count - 1));
  const go = React.useCallback((n: number) => setStep(Math.max(0, Math.min(count - 1, n))), [count]);
  return { step: at, count, first: at === 0, last: at === count - 1, go, next: () => go(at + 1), back: () => go(at - 1) };
}

export interface StepBarProps extends Omit<React.ComponentProps<'nav'>, 'children'> {
  steps: readonly WizardStep[];
  current: number;
  /** The furthest step that may be pressed (an edit: every one); default the one now, so only the passed ones. */
  reached?: number;
  /** A press on a step that may be pressed. */
  onStep?(step: number): void;
}

/** The steps in a row: number or tick, name, and a line to the next; the one now marked, the ones passed pressable. */
function StepBar({ steps, current, reached = current, onStep, className, ...props }: StepBarProps) {
  return (
    <nav data-slot="step-bar" aria-label="Steps" className={cn('min-w-0', className)} {...props}>
      <ol className="flex min-w-0 items-center gap-2">
        {steps.map((s, i) => {
          const state = i < current ? 'done' : i === current ? 'current' : 'todo';
          const mark = (
            <span aria-hidden className={cn('grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-semibold tabular-nums',
              state === 'done' ? 'bg-ok-soft text-ok' : state === 'current' ? 'bg-primary text-primary-foreground' : 'border text-muted-foreground')}>
              {state === 'done' ? <Check className="size-3" /> : i + 1}
            </span>
          );
          const words = <span className={cn('truncate', state === 'current' ? 'font-medium text-foreground' : 'text-muted-foreground max-sm:sr-only')}>{s.label}</span>;
          return (
            <li key={s.key} data-state={state} aria-current={state === 'current' ? 'step' : undefined}
              className={cn('flex min-w-0 items-center gap-2 text-[13px]', state === 'current' ? 'shrink-0' : 'shrink')}>
              {state !== 'current' && i <= reached && onStep ? (
                <button type="button" onClick={() => onStep(i)} className="flex min-w-0 items-center gap-1.5 rounded-sm outline-none ui-focus hover:text-foreground">
                  {mark}{words}<span className="sr-only">{state === 'done' ? ' (done, go back to it)' : ' (go to it)'}</span>
                </button>
              ) : (
                <span className="flex min-w-0 items-center gap-1.5">{mark}{words}{state === 'todo' && <span className="sr-only"> (not yet)</span>}</span>
              )}
              {i < steps.length - 1 && <span aria-hidden className={cn('h-px w-4 shrink-0 sm:w-6', i < current ? 'bg-ok' : 'bg-border')} />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export interface WizardNavProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  wizard: Wizard;
  /** What keeps the step now from being left forward, in words; Next is off while there is one. */
  problem?: string | null;
  onCancel?(): void;
  /** The last step's action: the form's submit button. */
  finish: React.ReactNode;
}

/** Cancel at the start, then Back and Next, or the finish on the last step; what blocks Next is said beside it. */
function WizardNav({ wizard: w, problem, onCancel, finish, className, ...props }: WizardNavProps) {
  return (
    <div data-slot="wizard-nav" className={cn('flex min-w-0 flex-wrap items-center justify-end gap-2', className)} {...props}>
      {problem && !w.last && <p role="status" className="me-auto min-w-0 text-[13px] text-muted-foreground">{problem}</p>}
      {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>}
      {!w.first && <Button type="button" variant="outline" onClick={w.back}><ChevronLeft />Back</Button>}
      {w.last ? finish : <Button type="button" disabled={!!problem} onClick={w.next}>Next<ChevronRight /></Button>}
    </div>
  );
}

export { StepBar, WizardNav };
