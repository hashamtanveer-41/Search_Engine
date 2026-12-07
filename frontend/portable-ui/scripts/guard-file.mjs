#!/usr/bin/env node
// The kit's guards on one file, fast (no vitest): run by the Claude Code hook after an agent writes or edits a file (.claude/settings.json,
// and the portable-ui-kit skill's own hook), and by hand.
//
//   node scripts/guard-file.mjs < hook.json          the hook: {"tool_input":{"file_path":"/abs/path.tsx"}, …} on stdin
//   node scripts/guard-file.mjs src/x.tsx [more…]    these files (relative to portable-ui, or absolute)
//   node scripts/guard-file.mjs --all                every file in scope, with what the allow-list covers counted
//
// A file outside portable-ui's src/ and playground/ (or src/base, a test) is not checked. Exit 0: nothing found. Exit 2: findings, on
// stderr, each with what to use instead: Claude Code shows a PostToolUse hook's stderr to the agent when it exits 2, so it fixes them.
// The rules are scripts/guards/rules.mjs, the exceptions scripts/guards/allow-list.mjs: the same the vitest suite checks.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyAllowList, checkFile, format, inScope, sourceFiles } from './guards/rules.mjs';
import { ALLOW_LIST } from './guards/allow-list.mjs';

// portable-ui; its tests point it at a throwaway copy of the kit's folders instead.
const ROOT = process.env.PORTABLE_UI_GUARD_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** The file paths a hook's JSON names (Write, Edit, MultiEdit: tool_input.file_path). */
export function hookPaths(json) {
  let data;
  try { data = JSON.parse(json); } catch { return []; }
  const p = data?.tool_input?.file_path ?? data?.tool_input?.path;
  return typeof p === 'string' ? [p] : [];
}

/** A path as portable-ui-relative, or null when it is outside portable-ui. */
function relative(p, cwd) {
  const rel = path.relative(ROOT, path.resolve(cwd, p));
  return rel.startsWith('..') || path.isAbsolute(rel) ? null : rel.split(path.sep).join('/');
}

async function main(argv) {
  const all = argv.includes('--all');
  let files;
  if (all) files = sourceFiles(ROOT);
  else if (argv.length) files = argv.map((a) => relative(a, process.cwd()));
  else {
    let input = '';
    for await (const chunk of process.stdin) input += chunk;
    let cwd = process.cwd();
    try { cwd = JSON.parse(input)?.cwd ?? cwd; } catch { /* not JSON: nothing to check */ }
    files = hookPaths(input).map((p) => relative(p, cwd));
  }
  files = files.filter((f) => f && inScope(f) && fs.existsSync(path.join(ROOT, f)));
  const findings = files.flatMap((f) => checkFile(ROOT, f));
  const { open, used } = applyAllowList(findings, ALLOW_LIST);
  if (all) {
    const allowed = [...used.values()].reduce((a, b) => a + b, 0);
    console.log(`${files.length} files: ${open.length} to fix, ${allowed} on the allow-list`);
  }
  if (!open.length) return 0;
  process.stderr.write(`portable-ui guards: ${open.length} to fix (rules: scripts/guards/rules.mjs; the skill: .claude/skills/portable-ui-kit/SKILL.md)\n\n`
    + open.map(format).join('\n') + '\n\nOnly when it truly must differ: an entry in scripts/guards/allow-list.mjs, with its reason.\n');
  return 2;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
