// The widget search's index: every page of the playground and the widgets shown on it (its sections' titles),
// read from the playground's own source the first time the search is used, so it never goes stale and the
// first page load carries none of it. App.tsx says which export each page is; each page file's sections are
// the `<Section title="…" layer=…>` inside that export.
const RAW = import.meta.glob(['./App.tsx', './pages/**/*.tsx'], { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>;

/** The page's export: where it lives and its name, by the page's id. */
export function pageExports(app: string): Map<string, { file: string; name: string }> {
  const vars = new Map<string, { file: string; name: string }>();
  for (const m of app.matchAll(/const (\w+) = lazyPage\(\(\) => import\('([^']+)'\), '(\w+)'\)/g)) vars.set(m[1], { file: m[2], name: m[3] });
  for (const m of app.matchAll(/const (\w+) = React\.lazy\(\(\) => import\('([^']+)'\)\.then\(\(m\) => \(\{ default: m\.(\w+) \}\)\)\)/g)) vars.set(m[1], { file: m[2], name: m[3] });
  const out = new Map<string, { file: string; name: string }>();
  for (const m of app.matchAll(/\{ id: '([\w-]+)',[^\n]*?Page: (\w+) \}/g)) { const v = vars.get(m[2]); if (v) out.set(m[1], v); }
  return out;
}

/** The section titles inside one export of a page file. */
export function sectionsOf(source: string, name: string): string[] {
  const start = source.search(new RegExp(`export function ${name}\\b`));
  if (start < 0) return [];
  const rest = source.slice(start + 1);
  const end = rest.search(/\nexport function /);
  const body = end < 0 ? rest : rest.slice(0, end);
  return [...body.matchAll(/<(?:Section|Demo) title="([^"]+)" layer=/g)].map((m) => m[1]);
}

let cached: Promise<Map<string, string[]>> | undefined;

/** Each page's widgets (section titles), by page id. */
export function widgetIndex(): Promise<Map<string, string[]>> {
  cached ??= (async () => {
    const app = await RAW['./App.tsx']();
    const out = new Map<string, string[]>();
    await Promise.all([...pageExports(app)].map(async ([id, { file, name }]) => {
      const load = RAW[`${file}.tsx`];
      if (load) out.set(id, sectionsOf(await load(), name));
    }));
    return out;
  })();
  return cached;
}
