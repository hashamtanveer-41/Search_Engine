// The formatted view's DOM back to Markdown: what the Markdown widget draws, and what a browser writes as a person types.
import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Markdown } from '../derived/markdown';
import { domToMarkdown } from './dom-markdown';

const roundTrip = (md: string) => {
  const root = document.createElement('div');
  root.innerHTML = renderToStaticMarkup(React.createElement(Markdown, { source: md }));
  return domToMarkdown(root);
};

describe('domToMarkdown', () => {
  it('gives back the Markdown the widget drew', () => {
    for (const md of [
      'Ship the **archive** with *care* and ~~haste~~, see `keep()`.',
      '- one\n  - two\n- [x] done\n- [ ] todo',
      '1. first\n2. second',
      '> quoted words',
      '```bash\nnpm run deploy\n```',
      'A [link](https://example.com/docs) here.',
    ]) expect(roundTrip(md)).toBe(md);
  });
  it('reads what a browser writes as a person types', () => {
    const root = document.createElement('div');
    root.innerHTML = 'first <b>bold</b><div><i>second</i> line</div><div><br></div><div><strike>gone</strike></div>';
    expect(domToMarkdown(root)).toBe('first **bold**\n\n*second* line\n\n\n\n~~gone~~'.replace(/\n{3,}/g, '\n\n'));
  });
  it('keeps the spaces outside a mark', () => {
    const root = document.createElement('div');
    root.innerHTML = 'a<b> bold </b>b';
    expect(domToMarkdown(root)).toBe('a **bold** b');
  });
});
