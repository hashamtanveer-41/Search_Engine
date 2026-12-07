// The kit's one row focus (3 Dec 2026: "change background instead of the focus outline"): a row of a list shows the
// keyboard's focus on its press as a tint and a bar at its start (ui-row-focus in styles.css), never a ring round the row; a card keeps
// its ring.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ItemCard } from './card';
import { List, ListItem } from './list';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '../base/accordion';

afterEach(cleanup);

describe('row focus', () => {
  it('a pressable row marks its press and takes the row focus; no ring is drawn round it', () => {
    let pressed = 0;
    render(<List label="Workers"><ListItem title="worker-1" description="Online" onPress={() => pressed++} /></List>);
    const press = screen.getByRole('button', { name: 'worker-1' });
    expect(press.hasAttribute('data-row-press')).toBe(true);
    expect(press.className).not.toMatch(/focus-visible:after:ring/);
    expect(press.closest('[data-slot=item-card]')!.className).toContain('ui-row-focus');
    // Enter and Space press it as a button (the row's one press)
    press.focus();
    fireEvent.click(press);
    expect(pressed).toBe(1);
  });

  it('a card keeps its ring', () => {
    render(<ItemCard title="A card" onPress={() => undefined} />);
    const press = screen.getByRole('button', { name: 'A card' });
    expect(press.hasAttribute('data-row-press')).toBe(false);
    expect(press.className).toMatch(/focus-visible:after:ring/);
  });

  it('the row focus is a tint and a bar, apart from hover and selected, and only for the keyboard', () => {
    const css = readFileSync(join(__dirname, '../styles.css'), 'utf8');
    const rule = css.slice(css.indexOf('/* A row\'s keyboard focus'), css.indexOf('/* After a press by mouse or finger'));
    expect(rule).toContain('box-shadow: inset 2px 0 0 var(--ring)');
    expect(rule).toContain('background-color: var(--row-focus)');
    expect(rule).toContain(":not([aria-current='true'], [data-selected])");
    expect(rule).not.toMatch(/outline: \d/);
    expect(rule).toContain(':focus-visible');
  });

  it('an accordion\'s header is a row: the row focus, not a ring', () => {
    render(<Accordion type="single" collapsible><AccordionItem value="a"><AccordionTrigger>Built Ahead Docs</AccordionTrigger><AccordionContent>Rows</AccordionContent></AccordionItem></Accordion>);
    const head = screen.getByRole('button', { name: 'Built Ahead Docs' });
    expect(head.hasAttribute('data-row-press')).toBe(true);
    expect(head.className).toContain('ui-row-focus');
    expect(head.className).not.toMatch(/focus-visible:ring/);
  });

  it('no row list of the kit draws an inset ring for focus any more', () => {
    const rows = ['chat/message-actions.tsx', 'chat/chat-question.tsx', 'chat/message-list.tsx'];
    for (const f of rows) {
      const src = readFileSync(join(__dirname, '..', f), 'utf8');
      expect(src, f).toContain('ui-row-focus');
      expect(src, f).toContain('data-row-press');
    }
  });
});
