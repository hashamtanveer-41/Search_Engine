import { describe, expect, it } from 'vitest';
import { pageExports, sectionsOf, widgetIndex } from './widget-index';

describe('the widget search index', () => {
  it('reads which export each page is, and the sections inside that export only', () => {
    const app = `const A = lazyPage(() => import('./pages/X'), 'APage');\nconst B = React.lazy(() => import('./pages/Y').then((m) => ({ default: m.YPage })));\n  { id: 'a', title: 'A', group: 'Base', Page: A },\n  { id: 'b', title: 'B', group: 'Derived', Page: B },`;
    expect([...pageExports(app)]).toEqual([['a', { file: './pages/X', name: 'APage' }], ['b', { file: './pages/Y', name: 'YPage' }]]);
    const src = `export function APage() {\n  return <><Section title="Code block" layer="base" /><Section title="Repositories" count={3} /></>;\n}\nexport function BPage() {\n  return <Demo title="Other" layer="derived" />;\n}`;
    expect(sectionsOf(src, 'APage')).toEqual(['Code block']);
  });
  it('finds the widgets on the real pages', async () => {
    const index = await widgetIndex();
    expect(index.get('code')).toEqual(['Code block', 'Two texts compared']);
    expect(index.get('layout')).toContain('Sections');
  });
});
