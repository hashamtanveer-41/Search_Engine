// The States view's table: a widget's variants down the side by its states across, each cell holding one state still. In a file of its
// own so the foundations' tables (states/) and the chat kit's (chat-states.tsx) can draw it without importing the whole view.
import * as React from 'react';
import { cn } from '../src/lib/utils';
import { Later } from './later';

/** One table: its columns (states, or tones), and a row per variant, each drawing a cell for a column. */
export interface Matrix {
  title?: string;
  columns: readonly string[];
  rows: { name: string; cell: (column: string) => React.ReactNode }[];
  /** `start`: each cell's widget at its top left, every cell as wide (rows of a list, cards). Default: centred. */
  align?: 'center' | 'start';
}

/** The states a cell holds by data-force: the rest a widget's own props hold. Pressed is hovered too. */
const FORCE: Record<string, string> = { Hover: 'hover', Pressed: 'hover pressed', Focus: 'focus', 'Selected, hover': 'hover', 'Invalid, focus': 'focus' };

export function MatrixTable({ title, columns, rows, align = 'center' }: Matrix) {
  // Larger widgets (cards, lists, a composer) are not squeezed into a table's cells: each state is a heading
  // with its cases beside one another, as wide as a widget is used, wrapping on a narrow screen (// 30 Nov 2026). Each case is named by its column; every case on a board is one height, each widget stretched to the board's tallest,
  // across the lines it wraps onto too (2 Dec 2026: "all same height", "all cards same height").
  if (align === 'start') return (
    <section className="min-w-0" data-slot="state-board">
      {title && <h2 className="mb-3 text-sm font-medium">{title}</h2>}
      <div className="grid min-w-0 grid-cols-1 gap-5 rounded-lg border bg-card p-4">
        {rows.map((r, i) => (
          <div key={r.name} className="grid min-w-0 grid-cols-1 gap-2 [&+&]:border-t [&+&]:pt-5">
            <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{r.name}</h3>
            <div data-slot="state-cases" className="grid auto-rows-fr grid-cols-[repeat(auto-fill,minmax(min(100%,26rem),1fr))] gap-4">
              {columns.map((c) => {
                // the first row's cases at once, each later one's as the page has time, the one in view first
                const cell = <div inert data-slot="state-case" className="grid min-w-0">{r.cell(c)}</div>;
                return (
                  <figure key={c} data-force={FORCE[c]} className={cn('grid min-w-0 gap-1.5', columns.length > 1 ? 'grid-rows-[auto_minmax(0,1fr)]' : 'grid-rows-[minmax(0,1fr)]')}>
                    {columns.length > 1 && <figcaption className="text-[11px] text-muted-foreground">{c}</figcaption>}
                    {i === 0 ? cell : <Later minHeight={96}>{cell}</Later>}
                  </figure>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
  return (
    <section className="min-w-0">
      {title && <h2 className="mb-2 text-sm font-medium">{title}</h2>}
      <div className="overflow-x-auto rounded-lg border bg-card">
        <table data-slot="state-matrix" className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-muted">
              <th className="w-0 border-b px-3 py-1.5" />
              {columns.map((c) => <th key={c} scope="col" className="border-b border-l px-2 py-1.5 text-center font-medium whitespace-nowrap text-muted-foreground">{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name} className="border-b last:border-b-0">
                <th scope="row" className="px-3 py-1.5 text-left font-medium whitespace-nowrap">{r.name}</th>
                {columns.map((c) => (
                  <td key={c} data-force={FORCE[c]} className="border-l px-2 py-1.5 text-center">
                    <div inert className="inline-flex items-center justify-center">{r.cell(c)}</div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** A widget's page: its tables, one under another. */

/** A States page of tables, the first drawn at once and the rest as the page has time, in `Wrap` (the providers its widgets need). It
 *  keeps its tables, so a Components page can draw each widget from the same samples, live. */
export type TablesPage = (() => React.ReactElement) & { matrices: Matrix[]; Wrap: React.ComponentType<{ children: React.ReactNode }> };
const Bare = ({ children }: { children: React.ReactNode }) => <>{children}</>;
export function tablesPage(matrices: Matrix[], Wrap: TablesPage['Wrap'] = Bare): TablesPage {
  const Page = () => (
    <Wrap>
      <div className="grid gap-6">
        {matrices.map((m, i) => (i === 0 ? <MatrixTable key={m.title ?? i} {...m} /> : <Later key={m.title ?? i} minHeight={64 + m.rows.length * 40}><MatrixTable {...m} /></Later>))}
      </div>
    </Wrap>
  );
  return Object.assign(Page, { matrices, Wrap });
}
