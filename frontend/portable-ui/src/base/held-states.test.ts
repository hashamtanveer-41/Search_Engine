// What the States view showed missing (29 Nov 2026), and how it holds a state still: the rules are
// in styles.css, so they are read from it.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { createElement } from 'react';
import { Tabs, TabsList, TabsTrigger } from '../derived/tabs';

const css = readFileSync(resolve(__dirname, '../styles.css'), 'utf8');

describe('held states', () => {
  it('hover, pressed and focus can be held by data-force, as well as happen', () => {
    expect(css).toContain("&:hover:not(:where([data-pointer='coarse'] *)) { @slot; } }\n  &:where([data-force~='hover']:not(:has([data-held])) *, [data-force~='hover'] [data-held]) { @slot; }");
    expect(css).toContain("&:active { @slot; }\n  &:where([data-force~='pressed']:not(:has([data-held])) *, [data-force~='pressed'] [data-held])");
    expect(css).toContain("&:focus-visible { @slot; }\n  &:where([data-force~='focus']:not(:has([data-held])) *, [data-force~='focus'] [data-held])");
    // one part of a widget held, only that part: one segment, not the whole control
    expect(css).toContain(":where([data-force~='focus']) .ui-focus[data-held]");
    
    // a field's focus is its bar, held too, at the same strength as the real one
    expect(css).toContain(":where([data-force~='focus']) :is([data-slot='input'], [data-slot='textarea'], [data-slot='select-trigger'], [data-slot='date-picker']):not([type='checkbox'], [type='radio'])");
  });
  it('an invalid checkbox, radio or switch has a red edge', () => {
    expect(css).toContain(":is([data-slot='checkbox'], [data-slot='radio-group-item'])[aria-invalid='true'] { border-color: var(--destructive); }");
    expect(css).toMatch(/\[data-slot='switch'\]\[aria-invalid='true'\] \{ --switch-edge: var\(--destructive\)/);
  });
  it('a field darkens its outline on hover', () => {
    expect(css).toContain("[data-slot='date-picker']):hover:not(:disabled");
  });
  it('a tab shows the focus ring', () => {
    render(createElement(Tabs, { value: 'a' }, createElement(TabsList, null, createElement(TabsTrigger, { value: 'a' }, 'A'))));
    expect(document.querySelector('[data-slot=tabs-trigger]')!.className).toContain('ui-focus');
  });
});
