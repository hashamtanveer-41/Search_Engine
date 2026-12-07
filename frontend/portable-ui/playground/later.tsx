// What a page shows first, and what it fetches and draws after (30 Nov 2026: "show it first and then load in the background…
// priority based fetching and showing of components, so what is in front should be shown first").
//
// Later: a part of a page drawn after the page has shown, one part per idle moment, in their order on the page; a part in view jumps
// the queue, so what is in front comes first. Until then it holds a quiet block of about its height. Where nothing can tell what is in
// view (no IntersectionObserver: tests, old browsers) every part is drawn at once, as before.
//
// prefetch: the other pages' code, fetched one after another while the browser is idle, so opening one draws it at once.
//
//   <Later><Grid /></Later>
//   prefetch([() => import('./pages/ComponentPages'), () => import('./StatesView')]);
import * as React from 'react';

interface Job { run(): void; inView: boolean }

const queue: Job[] = [];
let pumping = false;

/** When the browser has a moment, else on the next task; never longer than a frame or two away. */
export function whenIdle(fn: () => void) {
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(() => fn(), { timeout: 200 });
  else window.setTimeout(fn, 1);
}

function pump() {
  if (pumping) return;
  pumping = true;
  whenIdle(function step() {
    const inView = queue.findIndex((j) => j.inView);
    const job = queue.splice(inView >= 0 ? inView : 0, 1)[0];
    if (!job) { pumping = false; return; }
    job.run();
    // each part in a task of its own, so the page can paint and answer between them
    whenIdle(step);
  });
}

export function Later({ children, minHeight = 120 }: { children: React.ReactNode; minHeight?: number }) {
  const [shown, setShown] = React.useState(() => typeof IntersectionObserver === 'undefined');
  const holder = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (shown || !holder.current) return;
    const job: Job = { run: () => setShown(true), inView: false };
    queue.push(job);
    pump();
    // a little ahead of the screen's edge, so a part scrolled to is there by the time it is seen
    const io = new IntersectionObserver(([e]) => { job.inView = e.isIntersecting; }, { rootMargin: '200px 0px' });
    io.observe(holder.current);
    return () => { io.disconnect(); const at = queue.indexOf(job); if (at >= 0) queue.splice(at, 1); };
  }, [shown]);
  if (shown) return <>{children}</>;
  return <div ref={holder} data-slot="later" aria-busy="true" className="rounded-md bg-muted" style={{ minHeight }} />;
}

/** Fetches each in turn while the browser is idle; one that fails is left for when it is opened. */
export function prefetch(loaders: readonly (() => Promise<unknown>)[]) {
  let at = 0;
  const next = () => {
    const load = loaders[at++];
    if (load) load().catch(() => undefined).finally(() => whenIdle(next));
  };
  whenIdle(next);
}
