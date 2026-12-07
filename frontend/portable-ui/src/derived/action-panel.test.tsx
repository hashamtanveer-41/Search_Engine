// ActionPanel: one temporary, dismissible form, as a panel or a dialog, with its parts for a card.
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Button } from '../base/button';
import { Input } from '../base/input';
import { Textarea } from '../base/textarea';
import { ActionPanel, ActionPanelBody, ActionPanelFoot, ActionPanelForm } from './action-panel';
import { ItemCard } from './card';
import { Field } from './field';

afterEach(cleanup);

function Watcher({ onSave = vi.fn(), busy = false, error }: { onSave?(name: string): void; busy?: boolean; error?: string }) {
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState('');
  return (
    <ActionPanel shell="dialog" open={open} onOpenChange={setOpen} trigger={<Button>New watcher</Button>} title="New watcher" description="It starts as soon as it is made."
      hint="Runs in the box." submit="Create and start" busy={busy} disabled={!name.trim()} error={error} onSubmit={() => { onSave(name); setOpen(false); }}>
      <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
    </ActionPanel>
  );
}

describe('ActionPanel as a dialog', () => {
  it('opens from its trigger, named by its title, the first field focused (never the ×)', async () => {
    render(<Watcher />);
    fireEvent.click(screen.getByRole('button', { name: 'New watcher' }));
    const dialog = await screen.findByRole('dialog', { name: 'New watcher' });
    expect(dialog.textContent).toContain('It starts as soon as it is made.');
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Name')));
  });

  it('is a form: Enter submits once it is ready, and not before', async () => {
    const onSave = vi.fn();
    render(<Watcher onSave={onSave} />);
    fireEvent.click(screen.getByRole('button', { name: 'New watcher' }));
    const submit = await screen.findByRole('button', { name: 'Create and start' });
    expect(submit.hasAttribute('disabled')).toBe(true);
    fireEvent.submit(screen.getByLabelText('Name').closest('form')!);
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'sync' } });
    fireEvent.submit(screen.getByLabelText('Name').closest('form')!);
    expect(onSave).toHaveBeenCalledWith('sync');
  });

  it('Cancel and × close it', async () => {
    render(<Watcher />);
    fireEvent.click(screen.getByRole('button', { name: 'New watcher' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'New watcher' }).getAttribute('aria-expanded')).toBe('false'));
    fireEvent.click(screen.getByRole('button', { name: 'New watcher' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'New watcher' }).getAttribute('aria-expanded')).toBe('false'));
  });

  it('busy, the submit keeps its words with a spinner and does not send again; an error is said over the foot', async () => {
    const onSave = vi.fn();
    render(<Watcher onSave={onSave} busy error="The box is stopped." />);
    fireEvent.click(screen.getByRole('button', { name: 'New watcher' }));
    const submit = await screen.findByRole('button', { name: 'Create and start' });
    expect(submit.getAttribute('aria-busy')).toBe('true');
    expect(submit.querySelector('[data-slot=spinner]')).not.toBeNull();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'sync' } });
    fireEvent.submit(submit.closest('form')!);
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toContain('The box is stopped.');
  });
});

describe('ActionPanel as a panel, and drawn in place', () => {
  it('a panel opens from its trigger as a dialog named by its title, with a secondary action beside the submit', async () => {
    const onStop = vi.fn();
    render(
      <ActionPanel shell="panel" trigger={<Button>Share</Button>} title="Share this preview" submit="Make a link" cancel={false} onSubmit={vi.fn()}
        secondary={<Button type="button" variant="outline" onClick={onStop}>Stop sharing</Button>}>
        <p>Anyone with the link can comment.</p>
      </ActionPanel>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    const panel = await screen.findByRole('dialog', { name: 'Share this preview' });
    const foot = panel.querySelector('[data-slot=action-panel-foot]')!;
    expect([...foot.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Stop sharing', 'Make a link']);
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Stop sharing' }));
    expect(onStop).toHaveBeenCalled();
  });

  it('frame: drawn where it is put, with × only when it can be closed; Mod+Enter in a text area submits', () => {
    const onSubmit = vi.fn(); const onCancel = vi.fn();
    const { rerender } = render(
      <ActionPanel shell="frame" title="New comment" hint="Pinned to this element" submit="Comment" onSubmit={onSubmit}>
        <Textarea aria-label="Comment" />
      </ActionPanel>,
    );
    expect(screen.getByRole('heading', { name: 'New comment' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    fireEvent.keyDown(screen.getByLabelText('Comment'), { key: 'Enter', code: 'Enter', ctrlKey: true });
    fireEvent.keyDown(screen.getByLabelText('Comment'), { key: 'Enter', code: 'Enter', metaKey: true });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    rerender(
      <ActionPanel shell="frame" title="New comment" submit="Comment" onSubmit={onSubmit} onCancel={onCancel}>
        <Textarea aria-label="Comment" />
      </ActionPanel>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  it('a dialog closed by its value keeps its title while it closes', async () => {
    function Probe({ app }: { app: string | null }) {
      const held = React.useRef(app); if (app) held.current = app;
      return <ActionPanel shell="dialog" open={!!app} title={`Add ${app} to the list`} submit="Add" onSubmit={vi.fn()}><Input aria-label="x" /></ActionPanel>;
    }
    const { rerender } = render(<Probe app="Planner" />);
    expect((await screen.findByRole('dialog')).textContent).toContain('Add Planner to the list');
    rerender(<Probe app={null} />);
    expect(screen.getByRole('dialog').textContent).toContain('Add Planner to the list');
    expect(document.body.textContent).not.toContain('null');
  });
});

describe('ActionPanel parts in a card', () => {
  it('a card holds the form: its fields, then the foot; the submit sends, Cancel goes', () => {
    const onAdd = vi.fn(); const onCancel = vi.fn();
    render(
      <ItemCard title="Add a Codex account">
        <ActionPanelForm onSubmit={onAdd}>
          <ActionPanelBody><Field label="Key"><Input /></Field></ActionPanelBody>
          <ActionPanelFoot hint="Kept as a secret." submit="Add" onCancel={onCancel} />
        </ActionPanelForm>
      </ItemCard>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.submit(screen.getByLabelText('Key').closest('form')!);
    expect(onCancel).toHaveBeenCalled();
    expect(onAdd).toHaveBeenCalled();
    expect(screen.getByText('Kept as a secret.')).toBeTruthy();
  });
});
