// Nothing pulses (2 Dec 2026: "never pulsing, show a spinner instead"): a state under way is the kit's Spinner. A skeleton, a line
// of placeholder that waits, is the one place that pulses (base/skeleton.tsx). Tests are not scanned: they name the classes they check.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = resolve(__dirname);
const SKELETON = 'base/skeleton.tsx';

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return sources(p);
    return /\.(tsx?|css)$/.test(n) && !/\.test\./.test(n) ? [p] : [];
  });
}

describe('nothing pulses', () => {
  it('no animate-ping or animate-pulse outside the skeleton', () => {
    const found = sources(SRC)
      .filter((p) => relative(SRC, p) !== SKELETON)
      .flatMap((p) => readFileSync(p, 'utf8').split('\n').flatMap((line, i) => /animate-(ping|pulse)\b|ui-status-pulse|status-dot-pulse/.test(line) ? [`${relative(SRC, p)}:${i + 1}`] : []));
    expect(found).toEqual([]);
  });
});
