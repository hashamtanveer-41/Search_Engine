import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Button } from '../base/button';
import { StepBar, WizardNav, useWizard, type WizardStep } from './wizard';

afterEach(cleanup);

const STEPS: WizardStep[] = [{ key: 'a', label: 'Name' }, { key: 'b', label: 'Repos' }, { key: 'c', label: 'When' }];

function Demo({ problem = null, reached, onFinish = vi.fn(), onCancel }: { problem?: string | null; reached?: number; onFinish?(): void; onCancel?(): void }) {
  const w = useWizard(STEPS.length);
  return (
    <form onSubmit={(e) => { e.preventDefault(); onFinish(); }}>
      <StepBar steps={STEPS} current={w.step} reached={reached} onStep={w.go} />
      <p data-testid="now">{STEPS[w.step].label}</p>
      <WizardNav wizard={w} problem={problem} onCancel={onCancel} finish={<Button type="submit">Create</Button>} />
    </form>
  );
}
const now = () => screen.getByTestId('now').textContent;

describe('Wizard', () => {
  it('Next and Back move between the steps; the last step shows the finish, the first no Back', () => {
    const onFinish = vi.fn();
    render(<Demo onFinish={onFinish} />);
    expect(screen.queryByRole('button', { name: /Back/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Create' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(now()).toBe('Repos');
    fireEvent.click(screen.getByRole('button', { name: /Back/ }));
    expect(now()).toBe('Name');
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(now()).toBe('When');
    expect(screen.queryByRole('button', { name: /Next/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(onFinish).toHaveBeenCalled();
  });

  it('the step bar marks the one now, and only a passed step can be pressed; `reached` opens the ones ahead', () => {
    render(<Demo />);
    expect(document.querySelector('[aria-current=step]')!.textContent).toBe('1Name');
    expect(screen.queryByRole('button', { name: /Repos/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(document.querySelector('[data-state=done]')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Name (done, go back to it)' }));
    expect(now()).toBe('Name');
    cleanup();
    render(<Demo reached={2} />);
    fireEvent.click(screen.getByRole('button', { name: 'When (go to it)' }));
    expect(now()).toBe('When');
  });

  it('a problem keeps Next off and says why; Cancel cancels', () => {
    const onCancel = vi.fn();
    render(<Demo problem="Give it a name." onCancel={onCancel} />);
    expect((screen.getByRole('button', { name: /Next/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole('status').textContent).toBe('Give it a name.');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalled();
  });
});
