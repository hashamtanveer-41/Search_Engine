// Section: a stretch of a page under its own heading: the title (an h2 under the page's h1), a count,
// what it holds, and its buttons at the right. `variant="list"` is the band over a stretch of a list
// (tasks by group, by day): a raised band with a hairline under it, a progress figure and the base
// Progress bar at its end, and it can fold: a Fold (base/fold, the accordion with one item), opening on the
// accordion's spring (the chevron and title are its trigger). SectionAccordion is several of those bands as the
// base Accordion: one open at a time (`type="single"`) or any (`"multiple"`), each item a band with its rows.
// Built from the base widgets (30 Nov 2026).
//
//   <Section title="Repositories" count={3} actions={<Button size="sm" variant="outline">Add</Button>}>…</Section>
//   <Section variant="list" title="This week" progress={{ done: 3, total: 8 }} collapsed={shut} onCollapsedChange={setShut}>…</Section>
//   <SectionAccordion type="multiple" defaultValue={['week']}><SectionAccordionItem value="week" title="This week" count={5}>…</SectionAccordionItem></SectionAccordion>
import * as React from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '../lib/utils';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '../base/accordion';
import { Fold, FoldContent, FoldTrigger } from '../base/fold';
import { Progress } from '../base/progress';

export interface SectionHeaderProps extends Omit<React.ComponentProps<'div'>, 'title'> {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** After the title, muted: shown unless null; 0 is shown. */
  count?: number | string | null;
  actions?: React.ReactNode;
  /** The heading's level (2 by default). */
  level?: 2 | 3 | 4;
  titleId?: string;
  variant?: 'page' | 'list';
  icon?: React.ReactNode;
  /** "3/8 done" and a bar, at the end. */
  progress?: { done: number; total: number };
  /** A quiet note after the count (list bands). */
  meta?: React.ReactNode;
  collapsed?: boolean;
  onCollapsedChange?(collapsed: boolean): void;
  /** Set by Section: the fold is its Fold's trigger. */
  inCollapsible?: boolean;
}

/** "3/8 done" and the base Progress bar. */
function SectionProgress({ done, total }: { done: number; total: number }) {
  if (total <= 0) return null;
  return (
    <span data-slot="section-progress" className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground tabular-nums">
      {done}/{total} done
      {/* In a narrow band (a phone) the figure is enough. */}
      <Progress aria-label={`${done} of ${total} done`} value={(100 * done) / total} tone="ok" className="h-1 w-16 @max-md/band:hidden" />
    </span>
  );
}

function SectionHeader({ inCollapsible = false, title, description, count, actions, level = 2, titleId, variant = 'page', icon, progress, meta, collapsed, onCollapsedChange, className, ...props }: SectionHeaderProps) {
  const H = `h${level}` as 'h2';
  const folds = onCollapsedChange !== undefined;
  const name = (
    <>
      {folds && <ChevronRight aria-hidden className={cn('size-4 shrink-0 text-muted-foreground transition-transform', !collapsed && 'rotate-90')} />}
      {icon && <span aria-hidden className="flex shrink-0 text-muted-foreground [&_svg]:size-4">{icon}</span>}
      <span className="truncate">{title}</span>
      {count !== undefined && count !== null && <span className="shrink-0 font-normal text-muted-foreground tabular-nums">{count}</span>}
      {meta && <span className="shrink-0 truncate text-xs font-normal text-muted-foreground">{meta}</span>}
    </>
  );
  const list = variant === 'list';
  return (
    <div data-slot="section-header" data-variant={variant} className={cn('flex min-w-0 items-center gap-3', list ? 'min-h-9 border-b bg-muted px-3 py-1.5' : 'flex-wrap items-start', className)} {...props}>
      <div className="grid min-w-0 flex-1 gap-0.5">
        <H id={titleId} className={cn('flex min-w-0 items-center gap-2', list ? 'text-[13px] font-semibold' : 'text-base font-semibold')}>
          {folds ? (
            inCollapsible
              ? <FoldTrigger asChild={false} className="-mx-1 flex min-w-0 items-center gap-2 rounded-sm px-1 text-start outline-none ui-focus">{name}</FoldTrigger>
              : <button type="button" aria-expanded={!collapsed} onClick={() => onCollapsedChange!(!collapsed)} className="-mx-1 flex min-w-0 items-center gap-2 rounded-sm px-1 text-start outline-none ui-focus">{name}</button>
          ) : name}
        </H>
        {description && !list && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {progress && <SectionProgress {...progress} />}
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

export interface SectionProps extends Omit<SectionHeaderProps, 'titleId'> {
  children?: React.ReactNode;
}

function Section({ children, className, collapsed, onCollapsedChange, variant = 'page', ...props }: SectionProps) {
  const id = React.useId();
  const header = <SectionHeader {...props} variant={variant} collapsed={collapsed} onCollapsedChange={onCollapsedChange} inCollapsible titleId={id} />;
  const body = children && <div data-slot="section-body" className="min-w-0">{children}</div>;
  const box = cn(variant === 'page' ? 'grid gap-4' : 'overflow-hidden rounded-lg border bg-card', className);
  if (!onCollapsedChange) return <section data-slot="section" aria-labelledby={id} className={box}>{header}{!collapsed && body}</section>;
  // Folding: a Fold, its body opened on the accordion's spring.
  return (
    <Fold asChild open={!collapsed} onOpenChange={(open) => onCollapsedChange(!open)}>
      <section data-slot="section" aria-labelledby={id} className={box}>
        {header}
        <FoldContent inert={collapsed || undefined}>{body}</FoldContent>
      </section>
    </Fold>
  );
}

export type SectionAccordionProps = React.ComponentProps<typeof Accordion>;

/** Several list bands as one accordion: each item folds, one at a time or any. */
function SectionAccordion({ className, ...props }: SectionAccordionProps) {
  return <Accordion data-slot="section-accordion" className={cn('overflow-hidden rounded-lg border bg-card', className)} {...(props as React.ComponentProps<typeof Accordion>)} />;
}

export interface SectionAccordionItemProps extends Omit<React.ComponentProps<typeof AccordionItem>, 'title'> {
  title: React.ReactNode;
  count?: number | string | null;
  meta?: React.ReactNode;
  icon?: React.ReactNode;
  progress?: { done: number; total: number };
}

function SectionAccordionItem({ title, count, meta, icon, progress, children, className, ...props }: SectionAccordionItemProps) {
  return (
    <AccordionItem data-slot="section-accordion-item" className={cn('border-b last:border-b-0', className)} {...props}>
      {/* The band is the trigger; its progress sits after it, outside the button. */}
      <div className="@container/band flex min-h-9 items-center gap-3 bg-muted pe-3 [[data-state=open]>&]:border-b">
        <AccordionTrigger headerClassName="min-w-0 flex-1" className="my-0 min-w-0 flex-1 items-center rounded-none px-3 py-1.5 text-[13px] hover:bg-transparent [&>svg]:translate-y-0 [&>svg]:text-muted-foreground">
          {icon && <span aria-hidden className="flex shrink-0 text-muted-foreground [&_svg]:size-4">{icon}</span>}
          <span className="truncate">{title}</span>
          {count !== undefined && count !== null && <span className="shrink-0 font-normal text-muted-foreground tabular-nums">{count}</span>}
          {meta && <span className="shrink-0 truncate text-xs font-normal text-muted-foreground">{meta}</span>}
        </AccordionTrigger>
        {progress && <SectionProgress {...progress} />}
      </div>
      <AccordionContent className="p-0">{children}</AccordionContent>
    </AccordionItem>
  );
}

export { Section, SectionHeader, SectionAccordion, SectionAccordionItem };
