// Fold: one block that opens and closes in place, on the accordion's own motion (2 Dec 2026: "use base accordion here and
// at other places as well, the accordion base widget has the correct animation"). It is the base Accordion with one item: Fold holds
// whether it is open; FoldTrigger makes a button of yours its trigger, its look left to you (no chevron or row drawn for it: a
// "Details" link, a row, a "Show the 3 done"); FoldContent is the accordion's panel, so it grows and shrinks on the same spring
// (lib/motion, installOpenSprings) and a press mid-way turns it round from where it is.
//
// What is in the panel is drawn the first time it opens (a closed log or a long list costs nothing), and kept from then on, so it
// shrinks away rather than vanishing. A trigger and its panel must both be inside the Fold. Fold draws no box of its own (`contents`),
// or puts itself on your element with `asChild` (an <li>, a row).
//
//   <Fold open={open} onOpenChange={setOpen}>
//     <FoldTrigger asChild><Button variant="ghost">{open ? 'Hide output' : 'Output'}</Button></FoldTrigger>
//     <FoldContent className="pt-2"><pre>{output}</pre></FoldContent>
//   </Fold>
'use client';

import * as React from 'react';
import { Accordion as AccordionPrimitive } from 'radix-ui';
import { cn } from '../lib/utils';

const VALUE = 'fold';
const Seen = React.createContext(true);

export interface FoldProps extends Omit<React.ComponentProps<'div'>, 'defaultValue' | 'dir'> {
  /** Open now (controlled); leave it out to let the Fold keep its own. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?(open: boolean): void;
  disabled?: boolean;
  /** Put the Fold on your element (an <li>, a row) instead of a box that draws nothing. */
  asChild?: boolean;
}

function Fold({ open, defaultOpen = false, onOpenChange, disabled, asChild = false, className, children, ...props }: FoldProps) {
  const [own, setOwn] = React.useState(defaultOpen);
  const isOpen = open ?? own;
  // its panel's insides are drawn from the first opening on
  const [seen, setSeen] = React.useState(isOpen);
  if (isOpen && !seen) setSeen(true);
  const change = (value: string) => {
    const next = value === VALUE;
    if (open === undefined) setOwn(next);
    onOpenChange?.(next);
  };
  return (
    <Seen.Provider value={seen}>
      <AccordionPrimitive.Root asChild type="single" collapsible value={isOpen ? VALUE : ''} onValueChange={change} disabled={disabled}>
        <AccordionPrimitive.Item value={VALUE} data-slot="fold" asChild={asChild} className={cn(!asChild && 'contents', className)} {...props}>
          {children}
        </AccordionPrimitive.Item>
      </AccordionPrimitive.Root>
    </Seen.Provider>
  );
}

/** The Fold's trigger: your button (`asChild`) gets its press, aria-expanded (aria-controls while open) and data-state="open" while open. */
function FoldTrigger({ asChild = true, ...props }: React.ComponentProps<typeof AccordionPrimitive.Trigger>) {
  return <AccordionPrimitive.Trigger data-slot="fold-trigger" asChild={asChild} {...props} />;
}

export interface FoldContentProps extends Omit<React.ComponentProps<typeof AccordionPrimitive.Content>, 'forceMount'> {
  /** Classes for the panel's own box, outside the part that moves (a grid area, a column span). */
  frameClassName?: string;
}

/** The gap a grid or a column its panel stands in puts before it, in px (none when nothing is before it). A Fold draws no box
 *  (`contents`), so the box that lays it out may be further up. */
function gapBefore(el: HTMLElement): number {
  let before = !!el.previousElementSibling;
  let box = el.parentElement;
  while (box && window.getComputedStyle(box).display === 'contents') { before ||= !!box.previousElementSibling; box = box.parentElement; }
  if (!box || !before) return 0;
  const s = window.getComputedStyle(box);
  const stacked = s.display.includes('grid') || (s.display.includes('flex') && s.flexDirection.startsWith('column'));
  return stacked ? parseFloat(s.rowGap) || 0 : 0;
}

/** The Fold's panel: the accordion's own (its slots, so it opens on the accordion's spring), with no padding or type size of its own;
 *  `className` goes on what it holds, which brings its own space. The gap of the grid or column it stands in is taken inside it, so
 *  it grows and shrinks with the panel: a closed panel adds no space at all, and no user has to cancel the gap by hand. */
function FoldContent({ className, frameClassName, children, style, ...props }: FoldContentProps) {
  const seen = React.useContext(Seen);
  const ref = React.useRef<HTMLDivElement>(null);
  const [gap, setGap] = React.useState(0);
  React.useLayoutEffect(() => {
    const measure = () => { if (ref.current) setGap(gapBefore(ref.current)); };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  });
  return (
    <AccordionPrimitive.Content forceMount ref={ref} data-slot="accordion-content" className={frameClassName}
      style={gap ? { marginTop: -gap, ...style } : style} {...props}>
      {/* clip, not hidden: a clip is no scroll box, so what sticks inside (a decision bar over evidence) still sticks to the page */}
      <div className="min-h-0 overflow-clip">
        {gap > 0 && <div aria-hidden data-slot="fold-gap" style={{ height: gap }} />}
        <div data-slot="accordion-body" className={className}>{seen ? children : null}</div>
      </div>
    </AccordionPrimitive.Content>
  );
}

/** True when `el` sits in a panel that is closed (or closing): drawn, but folded away. What a test asks of a panel that was opened
 *  once, since its insides are kept. */
function inClosedFold(el: Element | null): boolean {
  return el?.closest("[data-slot='accordion-content']")?.getAttribute('data-state') === 'closed';
}

export { Fold, FoldTrigger, FoldContent, inClosedFold };
