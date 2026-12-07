import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { Skeleton } from './skeleton';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

/** jsdom lays nothing out: give every skeleton box the size `size()` says, and its content's. */
function sizes(box: () => [number, number], content: () => [number, number] = box) {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const [w, h] = box(); return { x: 0, y: 0, left: 0, top: 0, right: w, bottom: h, width: w, height: h, toJSON() {} } as DOMRect;
  });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => box()[0]);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => box()[1]);
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(() => content()[0]);
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(() => content()[1]);
}

describe('Skeleton', () => {
  it('on its own is a pulsing block', () => {
    render(<Skeleton className="h-4 w-32" />);
    expect(document.querySelector('[data-slot=skeleton]')!.className).toContain('animate-pulse');
  });

  it('holds what loads: a block while loading, its children once loaded, in the same box', () => {
    const { rerender } = render(<Skeleton loading className="h-5 w-40">Ada Lovelace</Skeleton>);
    const box = document.querySelector('[data-slot=skeleton]')!;
    expect(box.className).toContain('animate-pulse');
    expect(box.getAttribute('aria-busy')).toBe('true');
    expect(screen.queryByText('Ada Lovelace')).toBeNull();
    rerender(<Skeleton loading={false} className="h-5 w-40">Ada Lovelace</Skeleton>);
    expect(screen.getByText('Ada Lovelace')).toBe(document.querySelector('[data-slot=skeleton]'));
    expect(box.className).not.toContain('animate-pulse');
    expect(box.className).toContain('w-40');
  });

  it('shows a placeholder, any JSX, in place of the block', () => {
    render(<Skeleton loading placeholder={<b>Loading…</b>} />);
    expect(screen.getByText('Loading…').tagName).toBe('B');
    expect(document.querySelector('[data-slot=skeleton]')!.className).not.toContain('animate-pulse');
  });

  it('loaded with nothing to hold, takes no room', () => {
    const { container } = render(<Skeleton loading={false} />);
    expect(container.innerHTML).toBe('');
  });

  it('is an error in development when what loads is another size', () => {
    let size: [number, number] = [160, 20];
    sizes(() => size);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = render(<Skeleton loading>x</Skeleton>);
    size = [220, 20];
    rerender(<Skeleton loading={false}>x</Skeleton>);
    expect(error).toHaveBeenCalledOnce();
    expect(String(error.mock.calls[0][0])).toContain('160×20 while loading, 220×20 loaded');
  });

  it('is an error when what loads spills out of its box', () => {
    sizes(() => [160, 20], () => [240, 20]);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = render(<Skeleton loading className="w-40">x</Skeleton>);
    rerender(<Skeleton loading={false} className="w-40">x</Skeleton>);
    expect(String(error.mock.calls[0]?.[0])).toContain('spills out');
  });

  it('allowResize makes it a warning', () => {
    let size: [number, number] = [160, 20];
    sizes(() => size);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { rerender } = render(<Skeleton loading allowResize>x</Skeleton>);
    size = [160, 48];
    rerender(<Skeleton loading={false} allowResize>x</Skeleton>);
    expect(error).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledOnce();
  });

  it('says nothing when what loads takes its size', () => {
    sizes(() => [160, 20]);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = render(<Skeleton loading className="h-5 w-40">x</Skeleton>);
    rerender(<Skeleton loading={false} className="h-5 w-40">x</Skeleton>);
    expect(error).not.toHaveBeenCalled();
  });
});
