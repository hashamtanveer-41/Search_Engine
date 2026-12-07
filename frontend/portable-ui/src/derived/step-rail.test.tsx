// StepRail: a bar of segments (done, now, skipped, ahead) and one line saying the step now, "Step n of m", and what comes next; an
// ordered walkthrough locks the steps ahead, a skippable one offers Skip for now and lets any step be gone to.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { StepRail, type StepRailStep } from './step-rail';

afterEach(cleanup);

const STEPS: StepRailStep[] = [
  { key: 'name', label: 'Name', state: 'done' },
  { key: 'repos', label: 'Repos', state: 'current' },
  { key: 'environments', label: 'Environments', state: 'todo' },
  { key: 'guidelines', label: 'Guidelines', state: 'todo' },
];

describe('StepRail', () => {
  it('draws a segment per step, the step now marked, its name and "Step n of m" on the line under it', () => {
    render(<StepRail steps={STEPS} />);
    const items = within(screen.getByRole('navigation', { name: 'Steps' })).getAllByRole('listitem');
    expect(items.map((li) => li.dataset.state)).toEqual(['done', 'current', 'todo', 'todo']);
    expect(items[1].getAttribute('aria-current')).toBe('step');
    expect(items[0].textContent).toBe('Step 1, Name: done');
    expect(document.querySelector('[data-slot=step-rail-current]')!.textContent).toBe('Repos');
    expect(screen.getByText('Step 2 of 4')).toBeTruthy();
    expect(screen.getByText('Next: Environments')).toBeTruthy();
    // no words Now / Later / Not yet under every step
    expect(screen.queryByText('Not yet')).toBeNull();
  });

  it('ordered: a done step can be gone back to, a step ahead cannot', () => {
    const onChoose = vi.fn();
    render(<StepRail steps={STEPS} onChoose={onChoose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Step 1, Name: done' }));
    expect(onChoose).toHaveBeenCalledWith('name');
    expect(screen.queryByRole('button', { name: /Environments/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Skip/ })).toBeNull();
  });

  it('skippable: any step can be gone to, a skipped one is marked, and the line offers Skip for now', () => {
    const onChoose = vi.fn();
    const onSkip = vi.fn();
    render(<StepRail mode="skippable" onChoose={onChoose} onSkip={onSkip}
      steps={[{ key: 'code', label: 'Your code', state: 'skipped' }, { key: 'share', label: 'Share', state: 'current' }, { key: 'agent', label: 'Agent', state: 'todo' }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Step 3, Agent: not yet' }));
    expect(onChoose).toHaveBeenCalledWith('agent');
    expect(screen.getByRole('button', { name: 'Step 1, Your code: skipped' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Skip for now' }));
    expect(onSkip).toHaveBeenCalled();
  });

  it('says it is the last step when nothing is ahead', () => {
    render(<StepRail steps={STEPS.map((s, i) => ({ ...s, state: i === 3 ? 'current' : 'done' }))} />);
    expect(screen.getByText('Last step')).toBeTruthy();
  });
});
