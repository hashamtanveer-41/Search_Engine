import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// What the version indicator shows: the package version, the commit it was built from (when
// there is a git checkout) and when it was built.
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };
const commit = (() => { try { return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } })();

// Served, the root is the package and the playground's page answers at /, so every file is a plain path under it: no
// /@fs/ and no dot folder (the dependency cache is node_modules/vite-cache), which a client-side-only host such as a
// preview host refuses. / goes to /playground/ (its page loads ./main.tsx beside it). Built, the root stays
// playground/, so dist/playground is unchanged.
const playgroundPage: Plugin = {
  name: 'playground-page',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const [path, query] = (req.url ?? '/').split('?');
      if (path !== '/' && path !== '/index.html') return next();
      res.statusCode = 302;
      res.setHeader('Location', '/playground/' + (query ? `?${query}` : ''));
      res.end();
    });
  },
  // When its live-reload socket drops (a laptop asleep, the server restarted), Vite's client waits for
  // the server to come back by knocking from a SharedWorker made from a blob: URL. In a frame on another
  // site (a preview host) that worker has none of the page's cookies, so its knock carries
  // no sign-in, is refused, and the page keeps knocking. Without SharedWorker, Vite knocks from the page
  // itself, cookies and all. Served only (nothing here is built).
  transformIndexHtml: {
    order: 'pre',
    handler: () => [{ tag: 'script', children: 'window.SharedWorker = undefined;', injectTo: 'head-prepend' }],
  },
};

// Built and previewed (`vite preview`, as an instant preview is served now: 30 Nov 2026, "instant preview taking too long to
// load"), the page is at /: a link made for the dev server, /playground/?theme=dark, goes there with its query.
const playgroundAtRoot: Plugin = {
  name: 'playground-at-root',
  configurePreviewServer(server) {
    server.middlewares.use((req, res, next) => {
      const [path, query] = (req.url ?? '/').split('?');
      if (path !== '/playground' && path !== '/playground/' && path !== '/playground/index.html') return next();
      res.statusCode = 302;
      res.setHeader('Location', '/' + (query ? `?${query}` : ''));
      res.end();
    });
  },
};

// The component playground: `npm run dev:playground` (from the repo root or ui/).
// `vite preview` counts as serve, but serves what the build wrote, so it keeps the build's root.
export default defineConfig(({ command, isPreview }) => ({
  root: fileURLToPath(new URL(command === 'serve' && !isPreview ? '..' : '.', import.meta.url)),
  cacheDir: fileURLToPath(new URL('../node_modules/vite-cache', import.meta.url)),
  plugins: [react(), tailwindcss(), playgroundPage, playgroundAtRoot],
  resolve: { dedupe: ['react', 'react-dom'] },
  define: {
    __PG_VERSION__: JSON.stringify(pkg.version),
    __PG_COMMIT__: JSON.stringify(commit),
    __PG_BUILT__: JSON.stringify(new Date().toISOString()),
  },
  // warmup: the playground's own files are transformed as the server starts, so the first visit does not wait for them one by one.
  server: { host: '127.0.0.1', port: 5174, open: false, fs: { strict: true }, warmup: { clientFiles: ['./playground/main.tsx', './playground/App.tsx', './playground/pages/*.tsx', './src/index.ts'] } },
  build: {
    outDir: '../dist/playground', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 6000,
    // No module-preload polyfill: it fetches the chunks with credentials "omit", and a preview link refuses a request without the viewer's sign-in.
    modulePreload: { polyfill: false },
    // A few big chunks rather than one per module: through a preview link each file is a round trip, and the mockup took 136 of them
    // (30 Nov 2026: "taking too long to load, why so many fetches"). The libraries and the kit are a
    // chunk each, loaded together; KaTeX stays apart for the few pages that draw maths; the playground's other pages keep their own.
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules/katex')) return 'katex';
          if (id.includes('node_modules')) return 'vendor';
          if (id.includes('/portable-ui/src/')) return 'kit';
        },
      },
    },
  },
  optimizeDeps: { entries: ['playground/index.html'], esbuildOptions: { target: 'es2022' } },
}));
