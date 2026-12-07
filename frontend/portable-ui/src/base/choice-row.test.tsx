import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ChoiceRow, ChoiceRowItem } from './choice-row';
import { Tabs, TabsList, TabsTrigger } from '../derived/tabs';

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

/** jsdom lays nothing out: each item 80px wide, side by side from 3px in, in a row 246px wide. */
function layOut(slot: string) {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) { return this.dataset.slot === slot ? 80 : 0; });
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (this: HTMLElement) {
    return this.dataset.slot === slot ? 3 + 80 * [...this.parentElement!.querySelectorAll(`[data-slot="${slot}"]`)].indexOf(this) : 0;
  });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) { return this.querySelector(`[data-slot="${slot}"]`) ? 246 : 0; });
}

const item = (name: RegExp | string) => screen.getByRole('radio', { name });
const chosen = () => screen.getAllByRole('radio').filter((r) => r.dataset.state === 'on').map((r) => r.textContent);

function View({ onChange }: { onChange?: (v: string) => void }) {
  const [view, setView] = useState('lesson');
  return (
    <ChoiceRow aria-label="View" value={view} onValueChange={(v) => { setView(v); onChange?.(v); }}>
      <ChoiceRowItem value="lesson">As readers see it</ChoiceRowItem>
      <ChoiceRowItem value="text">Text and comments</ChoiceRowItem>
      <ChoiceRowItem value="flagged" count={3}>Flagged</ChoiceRowItem>
    </ChoiceRow>
  );
}

describe('ChoiceRow', () => {
  it('chooses the item pressed', () => {
    const onChange = vi.fn();
    render(<View onChange={onChange} />);
    expect(chosen()).toEqual(['As readers see it']);
    fireEvent.click(item('Text and comments'));
    expect(chosen()).toEqual(['Text and comments']);
    expect(onChange).toHaveBeenCalledWith('text');
  });

  it('cannot be emptied: pressing the chosen item again keeps it', () => {
    const onChange = vi.fn();
    render(<View onChange={onChange} />);
    fireEvent.click(item('As readers see it'));
    expect(chosen()).toEqual(['As readers see it']);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('keeps its own choice when uncontrolled, and still cannot be emptied', () => {
    render(
      <ChoiceRow aria-label="Period" defaultValue="week">
        <ChoiceRowItem value="week">Week</ChoiceRowItem><ChoiceRowItem value="term">Term</ChoiceRowItem>
      </ChoiceRow>,
    );
    fireEvent.click(item('Term'));
    expect(chosen()).toEqual(['Term']);
    fireEvent.click(item('Term'));
    expect(chosen()).toEqual(['Term']);
  });

  it('is never wider than its room: on a narrow screen its items scroll inside it, not the page', () => {
    render(<View />);
    const track = screen.getByRole('radiogroup', { name: 'View' });
    for (const c of ['max-w-full', 'min-w-0', 'overflow-x-auto']) expect(track.className.split(/\s+/)).toContain(c);
  });

  it('shows an item’s count', () => {
    render(<View />);
    expect(item(/Flagged/).querySelector('[data-slot="choice-row-count"]')!.textContent).toBe('3');
    expect(screen.getByRole('radiogroup', { name: 'View' })).toBeTruthy();
  });

  it('raises the chosen item with one sliding pill, placed on it at once', () => {
    layOut('choice-row-item');
    render(<ChoiceRow aria-label="Period" defaultValue="term"><ChoiceRowItem value="week">Week</ChoiceRowItem><ChoiceRowItem value="term">Term</ChoiceRowItem></ChoiceRow>);
    const indicators = screen.getByRole('radiogroup', { name: 'Period' }).querySelectorAll<HTMLElement>('[data-slot="choice-row-indicator"]');
    expect(indicators.length).toBe(1);
    expect(indicators[0].style.left).toBe('83px');
    expect(indicators[0].style.right).toBe(`${246 - 83 - 80}px`);
  });

  it('is the tabs\' row: the same bar under the chosen one, and no track behind it', () => {
    render(<><View /><Tabs defaultValue="a"><TabsList aria-label="Tabs"><TabsTrigger value="a">A</TabsTrigger></TabsList></Tabs></>);
    const look = (slot: string) => document.querySelector(`[data-slot="${slot}"]`)!.className;
    expect(look('choice-row-indicator')).toBe(look('tabs-indicator'));
    for (const slot of ['choice-row', 'tabs-list']) {
      expect(look(slot).split(/\s+/)).toContain('bg-transparent');
      expect(look(slot).split(/\s+/)).not.toContain('bg-muted');
    }
    // as tall: 32px, the controls' height; the tabs are this row, so the same
    expect(look('choice-row').split(/\s+/)).toContain('h-8');
    expect(look('tabs-list').split(/\s+/)).toContain('h-8');
  });

  it('pressed and dragged along, as the tabs are, chooses the item nearest where it is let go', () => {
    if (typeof PointerEvent === 'undefined' || !('pointerType' in new PointerEvent('pointerdown'))) {
      vi.stubGlobal('PointerEvent', class extends MouseEvent {
        pointerId: number; pointerType: string;
        constructor(type: string, init: PointerEventInit = {}) { super(type, init); this.pointerId = init.pointerId ?? 0; this.pointerType = init.pointerType ?? 'mouse'; }
      });
    }
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    HTMLElement.prototype.setPointerCapture = () => undefined;
    layOut('choice-row-item');
    const onChange = vi.fn();
    render(<View onChange={onChange} />);
    const track = screen.getByRole('radiogroup', { name: 'View' });
    // pressed on the chosen one (centre 43), dragged past the last one (centre 203), let go there
    fireEvent.pointerDown(track, { button: 0, pointerId: 1, clientX: 43, clientY: 10 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 120, clientY: 10 });
    frames.splice(0).forEach((cb) => cb(0));
    // while dragged, the pill is under the pointer and nothing is chosen yet
    expect(track.querySelector<HTMLElement>('[data-slot="choice-row-indicator"]')!.style.left).toBe('80px');
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 230, clientY: 10 });
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 230, clientY: 10 });
    expect(onChange).toHaveBeenCalledWith('flagged');
    expect(chosen()).toEqual(['Flagged3']);
  });
});

describe('a focused segment', () => {
  it('draws its ring inside itself, not over its neighbours and the track', () => {
    render(<ChoiceRow defaultValue="a" aria-label="View"><ChoiceRowItem value="a">Day</ChoiceRowItem><ChoiceRowItem value="b">Week</ChoiceRowItem></ChoiceRow>);
    const week = screen.getByRole('radio', { name: 'Week' });
    expect(week.className).toContain('focus-visible:ring-inset');
    expect(week.className).not.toMatch(/focus-visible:ring-\[3px\]/);
  });
});

describe('ChoiceRow, underlined', () => {
  it('has no track behind the chosen one: a bar under it, at its foot', () => {
    const { container } = render(<ChoiceRow value="a" aria-label="Period"><ChoiceRowItem value="a">Day</ChoiceRowItem><ChoiceRowItem value="b">Week</ChoiceRowItem></ChoiceRow>);
    const bar = container.querySelector('[data-slot=choice-row]')!;
    expect(bar.className).toContain('bg-transparent');
    expect(bar.className).not.toMatch(/(^| )bg-muted( |$)/);
  });
});
