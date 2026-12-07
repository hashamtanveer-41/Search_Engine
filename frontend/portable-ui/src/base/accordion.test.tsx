// The accordion (0.13): the chevron leads the label and turns a quarter as it opens; the row takes a
// fill under the pointer, never an underline; what opens sits under the label, not the chevron.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from './accordion';

afterEach(cleanup);

describe('the accordion', () => {
  it('leads each label with its chevron, turned a quarter when open', () => {
    render(
      <Accordion type="single" collapsible>
        <AccordionItem value="a"><AccordionTrigger>How is progress saved?</AccordionTrigger><AccordionContent>On your account.</AccordionContent></AccordionItem>
      </Accordion>,
    );
    const trigger = screen.getByRole('button', { name: 'How is progress saved?' });
    expect(trigger.firstElementChild!.tagName.toLowerCase()).toBe('svg');
    expect(trigger.className).toContain('[&[data-state=open]>svg]:rotate-90');
    expect(trigger.className).toContain('hover:bg-accent');
    expect(trigger.className).not.toContain('hover:underline');
    fireEvent.click(trigger);
    expect(trigger.getAttribute('data-state')).toBe('open');
    // the panel gives no padding of its own: its body is what the caller passes, no more
    expect(document.querySelector('[data-slot=accordion-body]')!.className).not.toMatch(/\bp[lrtb]?-/);
  });
});
