// Base widgets take any JSX, not only text (29 Nov 2026): an icon, a badge, a layout, another
// widget, in a button, a dropdown's trigger and options, a menu's items, a tab, a toggle.
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { Button } from './button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select';
import { Tabs, TabsList, TabsTrigger } from '../derived/tabs';
import { Toggle } from './toggle';

afterEach(cleanup);
Element.prototype.scrollIntoView ??= () => {};

const Rich = ({ name }: { name: string }) => <span data-rich={name}><svg aria-hidden /><b>{name}</b> <i>2 new</i></span>;

describe('any JSX in base widgets', () => {
  it('a button', () => {
    render(<Button><Rich name="Save" /></Button>);
    expect(screen.getByRole('button').querySelector('[data-rich=Save] b')?.textContent).toBe('Save');
  });

  it('a dropdown: its options, and the chosen one shown in its trigger', async () => {
    render(
      <Select defaultOpen defaultValue="math">
        <SelectTrigger width="md" aria-label="Class"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="math"><Rich name="MATH 232" /></SelectItem>
          <SelectItem value="cs"><Rich name="CS 101" /></SelectItem>
        </SelectContent>
      </Select>,
    );
    await act(async () => {});
    expect(screen.getByRole('option', { name: /CS 101/ }).querySelector('[data-rich] i')?.textContent).toBe('2 new');
    expect(document.querySelector('[data-slot=select-trigger] [data-rich="MATH 232"]')).toBeTruthy();
  });

  it('a menu\'s items and its trigger', () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger><Rich name="Teams" /></DropdownMenuTrigger>
        <DropdownMenuContent><DropdownMenuItem><Rich name="Design" /></DropdownMenuItem></DropdownMenuContent>
      </DropdownMenu>,
    );
    expect(screen.getByRole('menuitem').querySelector('[data-rich=Design]')).toBeTruthy();
  });

  it('a tab and a toggle', () => {
    render(<><Tabs defaultValue="a"><TabsList><TabsTrigger value="a"><Rich name="Lessons" /></TabsTrigger></TabsList></Tabs><Toggle><Rich name="Bold" /></Toggle></>);
    expect(screen.getByRole('tab').querySelector('[data-rich=Lessons]')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Bold/ }).querySelector('[data-rich=Bold]')).toBeTruthy();
  });
});
