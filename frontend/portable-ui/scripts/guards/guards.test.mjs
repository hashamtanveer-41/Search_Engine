// @vitest-environment node
// The kit's guards on the whole tree (`npm run check:guards`): nothing in src/ (outside src/base) or playground/ does by hand what the kit
// does (rules.mjs), except what allow-list.mjs names with its reason. 3 Dec 2026: "make sure these don't come back".
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyAllowList, checkFile, format, RULES, sourceFiles } from './rules.mjs';
import { ALLOW_LIST } from './allow-list.mjs';

const ROOT = path.resolve(__dirname, '../..');
const files = sourceFiles(ROOT);
const findings = files.flatMap((f) => checkFile(ROOT, f));
const { open, used } = applyAllowList(findings, ALLOW_LIST);

describe('the kit\'s guards, on every file', () => {
  it('reads the kit and the playground', () => {
    expect(files.length).toBeGreaterThan(100);
    expect(files).toContain('src/derived/page.tsx');
    expect(files.some((f) => f.startsWith('src/base/'))).toBe(false);
    expect(files.some((f) => /\.test\.tsx?$/.test(f))).toBe(false);
  });

  for (const rule of Object.keys(RULES)) {
    it(`${rule}: nothing new (${RULES[rule].what})`, () => {
      const mine = open.filter((f) => f.rule === rule);
      expect(mine.length, `\n${mine.map(format).join('\n')}\n\nFix them as each says, or (only when it truly must differ) add an entry with its reason to scripts/guards/allow-list.mjs.\n`).toBe(0);
    });
  }
});

describe('the allow-list', () => {
  it('every entry names a rule, a file that is there, and why', () => {
    for (const e of ALLOW_LIST) {
      expect(Object.keys(RULES), JSON.stringify(e)).toContain(e.rule);
      expect(fs.existsSync(path.join(ROOT, e.file)), `${e.file}: no such file (moved or gone? update or remove its entry)`).toBe(true);
      expect(typeof e.reason === 'string' && e.reason.trim().length >= 20, `${e.rule} in ${e.file}: say why it must differ`).toBe(true);
      if (e.max !== undefined) expect(Number.isInteger(e.max) && e.max > 0, `${e.file}: max is a count`).toBe(true);
    }
  });

  it('every entry still covers something (an entry for what is fixed is removed)', () => {
    const stale = ALLOW_LIST.filter((e) => used.get(e) === 0).map((e) => `  ${e.rule} in ${e.file}`);
    expect(stale, `\nThese entries cover nothing now: remove them from scripts/guards/allow-list.mjs\n${stale.join('\n')}\n`).toEqual([]);
  });

  it('a file is listed once per rule', () => {
    const keys = ALLOW_LIST.map((e) => `${e.rule} ${e.file}`);
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
  });
});
