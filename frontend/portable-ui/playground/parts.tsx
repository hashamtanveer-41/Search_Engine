// What every page of the playground is laid out with: a section per component or group, a row per
// set of examples.
import * as React from 'react';
import { Later } from './later';

// The grids in the sections are grid-cols-1 at their narrowest: a grid's own column is otherwise as
// wide as its widest content (a formula, a row of controls), and on a phone it pushed the page
// sideways (17 Nov).
// `wide` is from when the page was one long grid of two columns; a page is one column now, so it is
// kept for the callers and changes nothing (a span of two made a second, empty column: 29 Nov).
export function Section({ id, title, layer, children }: { id?: string; title: string; layer: 'base' | 'derived' | 'chat' | 'tokens'; children: React.ReactNode; wide?: boolean }) {
  return (
    <section id={id} className="min-w-0 rounded-xl border bg-card p-4 sm:p-5">
      <h2 className="mb-4 flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
        {title}<span className="rounded border px-1.5 py-px font-mono text-[10px] tracking-normal normal-case">{layer}</span>
      </h2>
      {/* its title at once, what it shows after the page has shown, the section in view first (later.tsx) */}
      <Later>{children}</Later>
    </section>
  );
}


/** A row of examples, with what they show on its left (above it on a phone). */
export const Row = ({ label, children }: { label?: string; children: React.ReactNode }) => (
  <div className="mb-3.5 flex flex-wrap items-center gap-3 last:mb-0">
    {label && <span className="w-full text-xs text-muted-foreground sm:w-24">{label}</span>}
    {children}
  </div>
);
