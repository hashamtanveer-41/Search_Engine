// The Fields page: its controls, and a select with more rows than fit, to see a list scroll and its arrows.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FieldsPage, TIME_ZONES } from './ComponentPages';

afterEach(cleanup);

describe('the Fields page', () => {
  it('has a time zone select with a long list, chosen in its middle so both of its edges have more past them', () => {
    render(<FieldsPage />);
    expect(screen.getByRole('combobox', { name: 'Time zone' }).textContent).toBe('Europe/Berlin');
    expect(TIME_ZONES.length).toBeGreaterThan(40);
    expect(new Set(TIME_ZONES).size).toBe(TIME_ZONES.length);
    const at = TIME_ZONES.indexOf('Europe/Berlin');
    expect(at).toBeGreaterThan(10);
    expect(TIME_ZONES.length - at).toBeGreaterThan(10);
  });
  it('draws no shim on a list: an arrow shows where it can scroll instead (1 Dec 2026)', () => {
    const css = readFileSync(join(__dirname, '../../src/styles.css'), 'utf8');
    expect(css).not.toContain('menu-shim');
    expect(css).not.toContain('--menu-list');
  });
});
