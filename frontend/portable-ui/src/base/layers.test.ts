// Base is the fewest single controls; everything composed is derived (29 Nov 2026). So base
// never reaches into derived: a base widget that needs another widget is a derived one.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const dir = __dirname;
const sources = readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !/\.(test|fixture)\.tsx?$/.test(f));

describe('base', () => {
  it('imports nothing from derived', () => {
    for (const f of sources) expect(readFileSync(join(dir, f), 'utf8'), f).not.toMatch(/from ['"]\.\.\/derived\//);
  });

  it('holds no composed widgets: forms, notifications, marks, stats, empty states and lists from a server are derived', () => {
    const composed = ['combobox', 'copy-field', 'inline-field', 'filter-chips', 'mark', 'search-input', 'search-menu', 'tabs', 'page-switch', 'field', 'notifications', 'notify', 'sonner', 'stat', 'empty', 'loading'];
    for (const c of composed) expect(sources.some((f) => f.replace(/\.tsx?$/, '') === c), c).toBe(false);
  });
});
