// @vitest-environment node
// The playground's build (vite.config.ts): a few big chunks, so a mockup opens in a handful of requests through a preview link
// (30 Nov 2026: it took 136), and the dev server's /playground/ link still works on the built one.
import { describe, expect, it } from 'vitest';
import config from './vite.config';

const built = (config as (env: { command: 'build' | 'serve'; mode: string; isPreview?: boolean }) => Record<string, any>)({ command: 'build', mode: 'production' });
const chunk = built.build.rollupOptions.output.manualChunks as (id: string) => string | undefined;

describe("the playground's build", () => {
  it('puts the libraries, the kit in a chunk each, KaTeX apart, the other pages their own', () => {
    expect(chunk('/x/node_modules/react-dom/index.js')).toBe('vendor');
    expect(chunk('/x/node_modules/katex/dist/katex.mjs')).toBe('katex');
    expect(chunk('/x/portable-ui/src/base/button.tsx')).toBe('kit');
    expect(chunk('/x/portable-ui/src/chat/composer.tsx')).toBe('kit');
    expect(chunk('/x/portable-ui/playground/pages/ColoursPage.tsx')).toBeUndefined();
  });
  it('has no module-preload polyfill, which fetches chunks without the viewer\'s sign-in (a preview link refuses those)', () => {
    expect(built.build.modulePreload).toEqual({ polyfill: false });
  });
  it('sends a link made for the dev server, /playground/?page=…, to the built page at / with its query', () => {
    const plugin = built.plugins.find((p: { name?: string }) => p?.name === 'playground-at-root');
    let use: (req: { url: string }, res: { statusCode?: number; setHeader(k: string, v: string): void; end(): void }, next: () => void) => void = () => {};
    plugin.configurePreviewServer({ middlewares: { use: (f: typeof use) => { use = f; } } });
    const headers: Record<string, string> = {};
    const res = { statusCode: 0, setHeader: (k: string, v: string) => { headers[k] = v; }, end: () => {} };
    use({ url: '/playground/?page=buttons&theme=dark' }, res, () => { throw new Error('passed on'); });
    expect(res.statusCode).toBe(302);
    expect(headers.Location).toBe('/?page=buttons&theme=dark');
    let passed = false;
    use({ url: '/assets/kit.js' }, res, () => { passed = true; });
    expect(passed).toBe(true);
  });
});
