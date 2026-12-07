// Later and prefetch (later.tsx): a page shows at once, its parts drawn after one by one, the one in view first; other pages' code
// fetched in the background, one after another.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Later, prefetch } from './later';

let idle: (() => void)[] = [];
let observers: { cb: IntersectionObserverCallback; el?: Element }[] = [];
const tick = () => act(() => { const due = idle; idle = []; due.forEach((f) => f()); });
const inView = (text: string) => act(() => {
  const o = observers.find((x) => x.el === screen.getByTestId(text));
  o!.cb([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
});

beforeEach(() => {
  observers = [];
  vi.stubGlobal('requestIdleCallback', (f: () => void) => { idle.push(f); return 1; });
  vi.stubGlobal('IntersectionObserver', class {
    o: { cb: IntersectionObserverCallback; el?: Element };
    constructor(cb: IntersectionObserverCallback) { this.o = { cb }; observers.push(this.o); }
    observe(el: Element) { this.o.el = el; }
    disconnect() { /* nothing to let go */ }
  });
});
afterEach(() => {
  cleanup();
  // let the scheduler run dry, so the next test starts with an empty queue
  for (let i = 0; i < 5 && idle.length; i++) tick();
  vi.unstubAllGlobals();
});

function Page() {
  return (
    <>
      <h1>Title</h1>
      {['one', 'two', 'three'].map((t) => <Later key={t}><p>{t}</p></Later>)}
    </>
  );
}

describe('Later', () => {
  it('shows the page at once and its parts after, one per idle moment, in their order', () => {
    render(<Page />);
    expect(screen.getByText('Title')).toBeTruthy();
    expect(screen.queryByText('one')).toBeNull();
    expect(document.querySelectorAll('[data-slot=later][aria-busy=true]')).toHaveLength(3);
    tick();
    expect(screen.getByText('one')).toBeTruthy();
    expect(screen.queryByText('two')).toBeNull();
    tick();
    expect(screen.getByText('two')).toBeTruthy();
    tick();
    expect(screen.getByText('three')).toBeTruthy();
    expect(document.querySelector('[data-slot=later]')).toBeNull();
  });
  it('draws the part in view before the ones ahead of it in the page', () => {
    render(<Page />);
    const holders = [...document.querySelectorAll<HTMLElement>('[data-slot=later]')];
    holders.forEach((h, i) => h.setAttribute('data-testid', `h${i}`));
    inView('h2');
    tick();
    expect(screen.getByText('three')).toBeTruthy();
    expect(screen.queryByText('one')).toBeNull();
  });
  it('draws everything at once where nothing can tell what is in view', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    render(<Page />);
    expect(screen.getByText('three')).toBeTruthy();
  });
});

describe('prefetch', () => {
  it('fetches each page\'s code in turn while idle, going on past one that fails', async () => {
    const order: string[] = [];
    const load = (name: string, fail = false) => () => { order.push(name); return fail ? Promise.reject(new Error('offline')) : Promise.resolve(); };
    prefetch([load('a'), load('b', true), load('c')]);
    expect(order).toEqual([]);
    for (let i = 0; i < 3; i++) { await act(async () => { tick(); await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); }); }
    expect(order).toEqual(['a', 'b', 'c']);
  });
});
