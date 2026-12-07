// The image editor: what Select hits, and the editor's select, delete, undo, redo and layer list.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { TooltipProvider } from '../../base/tooltip';
import { ImageEditor, moveLayer } from './image-editor';
import { Composer, type ComposerAttachment } from '../composer';
import { layerHistory, type ImageLayer } from './image-layers';
import { hitsLayer, layerAt } from './layer-hit';

afterEach(cleanup);

const SIZE = { width: 1000, height: 500 };
const box: ImageLayer = { id: 'box', type: 'rect', color: '#ef4444', width: 0.006, points: [[0.1, 0.1], [0.5, 0.9]] };
const pen: ImageLayer = { id: 'pen', type: 'pen', color: '#22c55e', width: 0.006, points: [[0.2, 0.5], [0.3, 0.5]] };
const note: ImageLayer = { id: 'note', type: 'text', color: '#3b82f6', size: 0.03, text: 'look here', points: [[0.6, 0.2]], annotation: true, opacity: 0 };

describe('layer-hit', () => {
  it('hits a box on its line, not inside it, so a mark within stays reachable', () => {
    expect(hitsLayer(box, [0.1, 0.5], SIZE)).toBe(true);
    expect(hitsLayer(box, [0.3, 0.3], SIZE)).toBe(false);
    expect(layerAt([pen, box], [0.25, 0.5], SIZE)?.id).toBe('pen');
  });
  it('takes the topmost, and never a hidden layer', () => {
    const over: ImageLayer = { ...pen, id: 'over' };
    expect(layerAt([pen, over], [0.25, 0.5], SIZE)?.id).toBe('over');
    expect(layerAt([note], [0.61, 0.21], SIZE)).toBeNull();
  });
  it('moves a layer up and down one place, as one undo step, and not past the ends', () => {
    const h = layerHistory([box, pen]);
    const up = moveLayer(h, 'box', 1);
    expect(up.present.map((l) => l.id)).toEqual(['pen', 'box']);
    expect(up.past).toHaveLength(1);
    expect(moveLayer(h, 'pen', 1)).toBe(h);
  });
});

function open(layers: ImageLayer[], onSave = vi.fn()) {
  render(<TooltipProvider><ImageEditor open src="data:image/png;base64,iVBORw0KGgo=" name="shot.png" layers={layers} onSave={onSave} onClose={() => undefined} /></TooltipProvider>);
  const img = document.querySelector<HTMLImageElement>('[data-image-editor-picture]')!;
  Object.defineProperty(img, 'naturalWidth', { value: SIZE.width });
  Object.defineProperty(img, 'naturalHeight', { value: SIZE.height });
  fireEvent.load(img);
  return onSave;
}

describe('ImageEditor', () => {
  it('prints each tool’s key and each colour’s number on the button itself', () => {
    open([]);
    const pen = screen.getByRole('button', { name: 'Pen' });
    expect(pen.querySelector('kbd')?.textContent).toBe('P');
    expect(screen.getByRole('button', { name: 'Select' }).querySelector('kbd')?.textContent).toBe('V');
    const keyed = screen.getAllByRole('radio').filter((r) => r.querySelector('kbd'));
    expect(keyed.map((c) => c.querySelector('kbd')?.textContent)).toEqual(['1', '2', '3', '4', '5', '6']);
  });
  it('selects a mark from the list and deletes it with the Delete key; Undo brings it back and Redo takes it again', () => {
    open([box, pen]);
    const list = screen.getByRole('listbox', { name: 'Layers, top first' });
    expect(within(list).getAllByRole('option').map((o) => o.getAttribute('aria-label'))).toEqual(['Pen stroke', 'Box']);
    fireEvent.click(within(list).getByRole('option', { name: 'Box' }));
    expect(within(list).getByRole('option', { name: 'Box' }).getAttribute('aria-selected')).toBe('true');
    expect(document.querySelector('[data-selection]')).toBeTruthy();
    fireEvent.keyDown(list, { key: 'Delete' });
    expect(within(list).queryByRole('option', { name: 'Box' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Undo/ }));
    expect(within(list).getByRole('option', { name: 'Box' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Redo/ }));
    expect(within(list).queryByRole('option', { name: 'Box' })).toBeNull();
  });
  it('recolours the selected mark from the rail, renames it, and hands every change back on Done', () => {
    const onSave = open([box]);
    fireEvent.click(screen.getByRole('option', { name: 'Box' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Blue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rename Box' }));
    const field = screen.getByRole('textbox', { name: 'Name of Box' });
    fireEvent.change(field, { target: { value: 'The failing card' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    fireEvent.blur(field);
    expect(screen.getByRole('option', { name: 'The failing card' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onSave).toHaveBeenCalledWith([expect.objectContaining({ id: 'box', color: '#3b82f6', name: 'The failing card', points: box.points })], SIZE);
  });
  it('hides and shows every layer at once, and Clear empties the list (one undo step)', () => {
    open([box, pen]);
    fireEvent.click(screen.getByRole('button', { name: 'Hide all' }));
    expect(screen.getByRole('button', { name: 'Show all' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.queryByRole('listbox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Undo/ }));
    expect(screen.getAllByRole('option')).toHaveLength(2);
  });
});

describe('ImageEditor: opened over the composer', () => {
  function Host() {
    const [attachments, setAttachments] = useState<ComposerAttachment[]>([{ id: 'a1', file: new File(['x'], 'shot.png', { type: 'image/png' }) }]);
    return <TooltipProvider><Composer value="" onValueChange={() => undefined} onSend={() => undefined} attachments={attachments} onAttachmentsChange={setAttachments} /></TooltipProvider>;
  }
  it('opens and closes through the base Dialog with its motion: it rises in, and fades out holding the picture before it goes', async () => {
    const made = URL.createObjectURL, gone = URL.revokeObjectURL;
    URL.createObjectURL = () => 'blob:shot';
    URL.revokeObjectURL = () => undefined;
    try {
      render(<Host />);
      expect(document.querySelector('[data-slot=image-editor]')).toBeNull();
      fireEvent.click(screen.getAllByRole('button', { name: 'Mark up shot.png' })[0]);
      const editor = document.querySelector<HTMLElement>('[data-slot=image-editor]')!;
      expect(editor.getAttribute('role')).toBe('dialog');
      expect(editor.querySelector(':scope > [data-slot=dialog-grab]')).not.toBeNull();
      expect(Number(editor.style.opacity)).toBeLessThan(1);
      await waitFor(() => expect(editor.style.opacity).toBe('1'), { timeout: 3000 });
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(Number(document.querySelector<HTMLElement>('[data-slot=image-editor]')!.style.opacity)).toBeLessThan(1));
      expect(document.querySelector('[data-slot=image-editor]')!.textContent).toContain('shot.png');
      await waitFor(() => expect(document.querySelector('[data-slot=image-editor]')).toBeNull(), { timeout: 3000 });
    } finally { URL.createObjectURL = made; URL.revokeObjectURL = gone; }
  });
  it('kept mounted, opened again it does not start on the last picture\'s Close and lose these marks?', () => {
    function Toggle() {
      const [open, setOpen] = useState(true);
      return <TooltipProvider><button type="button" onClick={() => setOpen(true)}>Again</button>
        <ImageEditor open={open} src="data:image/png;base64,iVBORw0KGgo=" name="shot.png" layers={[box]} onSave={() => undefined} onClose={() => setOpen(false)} /></TooltipProvider>;
    }
    render(<Toggle />);
    const list = screen.getByRole('listbox', { name: 'Layers, top first' });
    fireEvent.click(within(list).getByRole('option', { name: 'Box' }));
    fireEvent.keyDown(list, { key: 'Delete' });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Discard' }));
    fireEvent.click(screen.getByRole('button', { name: 'Again', hidden: true }));
    expect(screen.queryByText('Close and lose these marks?')).toBeNull();
  });
});
