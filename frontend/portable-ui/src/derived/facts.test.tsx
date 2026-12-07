// Facts: an icon per term, the value in its kind's or tone's colour, a standard state as its badge, and "Not yet" for nothing yet.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { Eye, GitBranch, Server, Timer } from 'lucide-react';
import { FactLine, Facts } from './facts';
import { RUN } from '../lib/states';

afterEach(cleanup);

describe('Facts', () => {
  it('draws each fact with its icon, its colour, a state as its badge, and "Not yet" for none', () => {
    render(<Facts facts={[
      { term: 'Machine', icon: Server, value: 'omen-16' },
      { term: 'Commit', kind: 'commit', value: 'a3f9c21', mono: true },
      { term: 'Left', tone: 'warn', value: '12%', note: 'measured' },
      { term: 'Ended', icon: Timer, value: null },
      { term: 'State', state: RUN.running },
    ]} />);
    const terms = screen.getAllByRole('term');
    expect(terms).toHaveLength(5);
    expect(terms[0].querySelector('svg')).not.toBeNull();
    expect(terms[1].querySelector('svg')).not.toBeNull(); // the kind's own icon
    expect(screen.getByText('a3f9c21').className).toContain('text-commit');
    expect(screen.getByText('a3f9c21').className).toContain('font-mono');
    expect(screen.getByText('12%').className).toContain('text-warn');
    expect(screen.getByText('measured')).toBeTruthy();
    expect(screen.getByText('Not yet').getAttribute('data-slot')).toBe('fact-missing');
    expect(screen.queryByText('—')).toBeNull();
    expect(screen.getByText(RUN.running.word).closest('[data-slot=state-badge]')).toBeTruthy();
  });
});

describe('FactLine', () => {
  it('one line of facts, each an icon in place of its term, named by its tooltip and to a screen reader; none left out, true the icon alone', () => {
    render(<FactLine facts={[
      { term: 'Runs on', icon: Server, value: 'AWS' },
      { term: 'Branch', icon: GitBranch, value: 'main', mono: true },
      { term: 'Address', icon: Server, value: undefined },
      { term: 'Read-only', icon: Eye, value: true },
      { term: 'State', state: RUN.running },
    ]} />);
    const facts = document.querySelectorAll('[data-slot=fact-line] [data-slot=fact]');
    expect(Array.from(facts).map((f) => f.getAttribute('title'))).toEqual(['Runs on: AWS', 'Branch: main', 'Read-only', 'State']);
    expect(facts[0].querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
    expect(facts[0].textContent).toBe('Runs on: AWS'); // the term is read, not shown
    expect(facts[0].querySelector('.sr-only')!.textContent).toBe('Runs on: ');
    expect(screen.getByText('main').className).toContain('font-mono');
    expect(screen.getByText('main').className).toContain('truncate');
    expect(facts[2].textContent).toBe('Read-only');
    expect(facts[2].querySelector('svg')).not.toBeNull();
    expect(facts[3].querySelector('[data-slot=state-badge]')!.textContent).toBe(RUN.running.word);
  });
  it('draws nothing when no fact has a value', () => {
    const { container } = render(<FactLine facts={[{ term: 'Address', icon: Server, value: '' }]} />);
    expect(container.innerHTML).toBe('');
  });
});
