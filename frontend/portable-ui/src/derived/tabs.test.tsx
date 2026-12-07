// Tabs and the keyboard: a panel is a Tab stop only when nothing in it can take the focus, and then shows the kit's ring.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './tabs';

afterEach(cleanup);

const tabs = (panel: React.ReactNode) => render(
  <Tabs defaultValue="a">
    <TabsList aria-label="Parts"><TabsTrigger value="a">A</TabsTrigger><TabsTrigger value="b">B</TabsTrigger></TabsList>
    <TabsContent value="a">{panel}</TabsContent>
  </Tabs>,
);

describe('a tab panel', () => {
  it('of text alone is a Tab stop, with the ring', () => {
    tabs(<p>Nothing to press here.</p>);
    const panel = screen.getByRole('tabpanel');
    expect(panel.tabIndex).toBe(0);
    expect(panel.className).toContain('ui-focus-inset');
  });

  it('with a button in it is not: Tab goes straight to the button', () => {
    tabs(<button type="button">Retry</button>);
    expect(screen.getByRole('tabpanel').hasAttribute('tabindex')).toBe(false);
  });
});

describe('choosing a tab', () => {
  it('shows its panel at once, with no fade or slide, and the tab row stays where it is', () => {
    render(
      <Tabs defaultValue="a">
        <TabsList aria-label="Parts"><TabsTrigger value="a">A</TabsTrigger><TabsTrigger value="b">B</TabsTrigger></TabsList>
        <TabsContent value="a"><p>First</p></TabsContent>
        <TabsContent value="b"><p>Second</p></TabsContent>
      </Tabs>,
    );
    const list = screen.getByRole('tablist');
    fireEvent.click(screen.getByRole('tab', { name: 'B' }));
    const panel = screen.getByRole('tabpanel');
    expect(panel.textContent).toBe('Second');
    expect(screen.queryByText('First')).toBeNull();
    expect(panel.className).not.toMatch(/animate-in|fade-in|slide-in/);
    expect(screen.getByRole('tablist')).toBe(list);
  });
});
