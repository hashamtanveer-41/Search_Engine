// Tabs: a row of tabs over the panel of the chosen one. A derived widget: its row is the base ChoiceRow as
// a tab list (base/choice-row.tsx), so tabs look and move as every choice row does: a bar under the current
// tab that slides between them and can be dragged, the arrows choosing as they move. Each panel is drawn
// only while its tab is current, named by it for a screen reader, and is a Tab stop only when nothing in it takes the focus. A chosen panel is there at once, with no fade or slide: its
// box, a dialog or pop-up, springs to its height, and a fading panel left it half drawn or blank through the switch.
//
//   <Tabs defaultValue="questions">
//     <TabsList aria-label="Course"><TabsTrigger value="questions">Questions</TabsTrigger>…</TabsList>
//     <TabsContent value="questions">…</TabsContent>
//   </Tabs>
import * as React from 'react';
import { cn } from '../lib/utils';
import { ChoiceRow, ChoiceRowItem, useSingleChoice, type ChoiceRowItemProps, type ChoiceRowProps } from '../base/choice-row';

interface TabsContext { value: string; choose(v: string): void; id: string }
const Ctx = React.createContext<TabsContext>({ value: '', choose: () => undefined, id: '' });
const idOf = (id: string, part: 'tab' | 'panel', value: string) => `${id}-${part}-${value.replace(/\s+/g, '-')}`;

export interface TabsProps extends Omit<React.ComponentProps<'div'>, 'defaultValue' | 'onChange'> {
  value?: string;
  defaultValue?: string;
  onValueChange?(value: string): void;
}

function Tabs({ value, defaultValue, onValueChange, className, ...props }: TabsProps) {
  const [current, choose] = useSingleChoice(value, defaultValue, onValueChange);
  const id = React.useId();
  return (
    <Ctx.Provider value={{ value: current, choose, id }}>
      <div data-slot="tabs" className={cn('flex flex-col gap-2', className)} {...props} />
    </Ctx.Provider>
  );
}

function TabsList(props: Omit<ChoiceRowProps, 'value' | 'defaultValue' | 'onValueChange' | 'role'>) {
  const tabs = React.useContext(Ctx);
  return <ChoiceRow data-slot="tabs-list" indicatorSlot="tabs-indicator" {...props} role="tablist" value={tabs.value} onValueChange={tabs.choose} />;
}

function TabsTrigger({ value, ...props }: ChoiceRowItemProps) {
  const { id } = React.useContext(Ctx);
  return <ChoiceRowItem data-slot="tabs-trigger" id={idOf(id, 'tab', value)} aria-controls={idOf(id, 'panel', value)} value={value} {...props} />;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

function TabsContent({ value, className, ...props }: React.ComponentProps<'div'> & { value: string }) {
  const tabs = React.useContext(Ctx);
  const id = idOf(tabs.id, 'panel', value);
  // A Tab stop only when nothing in it can take the focus, and then with the kit's ring (a panel of buttons was an extra stop
  // that showed nothing), as the ARIA tabs pattern has it.
  const [stop, setStop] = React.useState(true);
  React.useLayoutEffect(() => { const el = document.getElementById(id); if (el) setStop(!el.querySelector(FOCUSABLE)); });
  if (tabs.value !== value) return null;
  return (
    <div role="tabpanel" data-slot="tabs-content" data-state="active" id={id} aria-labelledby={idOf(tabs.id, 'tab', value)} tabIndex={stop ? 0 : undefined}
      className={cn('flex-1 rounded-md outline-none ui-focus-inset', className)} {...props} />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent };
