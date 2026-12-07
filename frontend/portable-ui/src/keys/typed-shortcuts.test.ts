// Every shortcut the kit shows is written once, as a typed combo, and drawn by Keys (combo.ts, Keys.tsx), so a typo does not compile
// and it looks the same everywhere (2 Dec 2026: "typed hints should be recreated with the key system"). This scan finds the
// ones written by hand instead: a key symbol typed into the page, a Kbd holding typed text, or a combo spelled out in a sentence.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '../..');
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return n === 'node_modules' || n === 'dist' ? [] : files(p);
    return /\.(tsx?)$/.test(n) && !/\.test\.|\.fixture\.|\.d\.ts$/.test(n) ? [p] : [];
  });
}
/** Where a key may be named by hand, and why. */
const EXEMPT: Record<string, string> = {
  'src/keys/combo.ts': 'the key system itself: each key\'s cap, name and spoken word',
  'src/keys/Keys.tsx': 'the key system itself',
  'src/base/kbd.tsx': 'the key cap Keys draws with',
};

/** A line without its comment (a shortcut explained to the next reader is not shown to anybody). */
const code = (line: string) => (/^\s*(\/\/|\*|\/\*)/.test(line) ? '' : line.replace(/\{?\/\*.*?\*\/\}?/g, '').replace(/\s\/\/\s.*$/, ''));

const HAND_TYPED: [RegExp, string][] = [
  [/[⌘⌃⌥⇧↵⏎⌫]/, 'a key symbol typed in'],
  [/<Kbd\b[^>]*>\s*[^<{\s]/, 'a Kbd holding typed text'],
  [/<DropdownMenuShortcut\b[^>]*>\s*[^<{\s]/, 'a menu shortcut holding typed text'],
  [/['"`>][^'"`<>]*\b(Ctrl|Alt|Shift|Cmd)[+ ]\s*[A-Za-z0-9↵]+\b[^'"`<>]*\s[a-z]{3,}/, 'a combo spelled out in a sentence'],
];

describe('shortcuts', () => {
  it('are written as typed combos and drawn by Keys, never typed by hand', () => {
    const found: string[] = [];
    for (const p of [...files(join(ROOT, 'src')), ...files(join(ROOT, 'playground'))]) {
      const rel = relative(ROOT, p);
      if (rel in EXEMPT) continue;
      readFileSync(p, 'utf8').split('\n').forEach((line, i) => {
        const c = code(line);
        for (const [re, what] of HAND_TYPED) if (re.test(c)) found.push(`${rel}:${i + 1}: ${what}`);
      });
    }
    expect(found).toEqual([]);
  });
});
