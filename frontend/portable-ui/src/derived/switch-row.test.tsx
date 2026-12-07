// SwitchRow: a click anywhere on the row turns its switch; busy or disabled, nothing turns.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Switch } from '../base/switch';
import { SettingsRow } from './settings';
import { SwitchRow } from './switch-row';

afterEach(cleanup);

describe('SwitchRow', () => {
  it('turns its switch from anywhere on the row: the title, what it does, the empty space', () => {
    const onChange = vi.fn();
    render(<SwitchRow title="Automatic shutdown" description="Stops the box when it is idle." checked={false} onCheckedChange={onChange} />);
    fireEvent.click(screen.getByText('Automatic shutdown'));
    fireEvent.click(screen.getByText('Stops the box when it is idle.'));
    fireEvent.click(document.querySelector('[data-slot=switch-row]')!);
    expect(onChange.mock.calls).toEqual([[true], [true], [true]]);
  });

  it('names its switch by the title and reads the description with it', () => {
    render(<SwitchRow title="AWS IAM role access" description="Lets the box use the role." checked onCheckedChange={() => undefined} />);
    const sw = screen.getByRole('switch', { name: 'AWS IAM role access' });
    expect(sw.getAttribute('aria-describedby')).toBeTruthy();
    expect(document.getElementById(sw.getAttribute('aria-describedby')!)!.textContent).toBe('Lets the box use the role.');
  });

  it('a busy or disabled row does not turn, and says so', () => {
    const onChange = vi.fn();
    const { rerender } = render(<SwitchRow title="Second Look" checked={false} busy onCheckedChange={onChange} />);
    fireEvent.click(screen.getByText('Second Look'));
    expect(onChange).not.toHaveBeenCalled();
    expect(document.querySelector('[data-slot=switch-row]')!.getAttribute('data-busy')).not.toBeNull();
    rerender(<SwitchRow title="Second Look" checked={false} disabled onCheckedChange={onChange} />);
    fireEvent.click(screen.getByText('Second Look'));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('switch').hasAttribute('disabled')).toBe(true);
  });

  it('a dangerous row has its title in the bad tone, and a refused change marks the switch invalid', () => {
    render(<SwitchRow title="Deletes and reboots" danger invalid checked={false} onCheckedChange={() => undefined} />);
    expect(screen.getByText('Deletes and reboots').className).toContain('text-bad');
    expect(screen.getByRole('switch').getAttribute('aria-invalid')).toBe('true');
  });
});

describe('SettingsRow with a switch', () => {
  it('a switch control makes the whole row turn it', () => {
    const onChange = vi.fn();
    render(<SettingsRow title="Email me when a run fails" description="One email per failure." control={<Switch checked={false} onCheckedChange={onChange} aria-label="Email on failure" />} />);
    expect(document.querySelector('[data-slot=switch-row]')).not.toBeNull();
    fireEvent.click(screen.getByText('One email per failure.'));
    expect(onChange).toHaveBeenCalledWith(true);
    expect(screen.getByRole('switch', { name: 'Email on failure' })).toBeTruthy();
  });

  it('a control that is not a switch keeps the row as it was', () => {
    render(<SettingsRow title="Sign-in" control={<button type="button">Change</button>} />);
    expect(document.querySelector('[data-slot=switch-row]')).toBeNull();
    expect(screen.getByRole('button', { name: 'Change' })).toBeTruthy();
  });
});
