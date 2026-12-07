// @vitest-environment node
// scripts/guard-file.mjs as the Claude Code hook runs it: the hook's JSON on stdin, exit 2 with the findings on stderr, 0 when clean or
// when the file is not the kit's. The files are written in a throwaway copy of the kit's folders (PORTABLE_UI_GUARD_ROOT).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const SCRIPT = path.resolve(__dirname, '../guard-file.mjs');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-file-'));
afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

const write = (rel, text) => { const p = path.join(root, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); return p; };
const hook = (input, args = []) => spawnSync(process.execPath, [SCRIPT, ...args], { input, encoding: 'utf8', cwd: root, env: { ...process.env, PORTABLE_UI_GUARD_ROOT: root } });
const edit = (file, extra = {}) => JSON.stringify({ session_id: 's', hook_event_name: 'PostToolUse', tool_name: 'Edit', cwd: root, tool_input: { file_path: file, old_string: 'a', new_string: 'b' }, ...extra });

const BAD = `import { createPortal } from 'react-dom';
export function NewThing({ open }: { open: boolean }) {
  return <>{open && <NewThingDialog />}<button onClick={() => {}}>Go</button></>;
}
`;
const GOOD = `import { Button } from '../base/button';
export function NewThing({ open }: { open: boolean }) {
  return <><NewThingDialog open={open} /><Button onClick={() => {}}>Go</Button></>;
}
`;

describe('guard-file.mjs, as the hook', () => {
  it('a page written with hand-made parts: exit 2, each finding with what to use instead, on stderr', () => {
    const file = write('playground/pages/chat/BadPage.tsx', BAD);
    const r = hook(edit(file));
    expect(r.status).toBe(2);
    expect(r.stdout).toBe('');
    expect(r.stderr).toContain('portable-ui guards: 3 to fix');
    expect(r.stderr).toContain('playground/pages/chat/BadPage.tsx:1:10  create-portal');
    expect(r.stderr).toContain('playground/pages/chat/BadPage.tsx:3:21  conditional-overlay  <NewThingDialog> inside a condition');
    expect(r.stderr).toMatch(/raw-button {2}<button>: a plain <button>\.\n {4}Instead: use the kit's Button/);
    expect(r.stderr).toContain('scripts/guards/allow-list.mjs');
  });

  it('the same written right: exit 0, nothing said', () => {
    const file = write('src/derived/good-thing.tsx', GOOD);
    const r = hook(JSON.stringify({ tool_name: 'Write', cwd: root, tool_input: { file_path: file, content: GOOD } }));
    expect([r.status, r.stderr]).toEqual([0, '']);
  });

  it('a path relative to the session\'s cwd', () => {
    write('src/chat/rel.tsx', BAD);
    const r = hook(JSON.stringify({ tool_name: 'Edit', cwd: path.join(root, 'src'), tool_input: { file_path: 'chat/rel.tsx' } }));
    expect(r.status).toBe(2);
  });

  it('not the kit\'s source: base, a test, another folder, a file outside, a tool with no file, not JSON: exit 0', () => {
    for (const rel of ['src/base/dialog.tsx', 'src/derived/x.test.tsx', 'scripts/x.tsx']) expect(hook(edit(write(rel, BAD))).status, rel).toBe(0);
    expect(hook(edit(path.join(os.tmpdir(), 'elsewhere.tsx'))).status).toBe(0);
    expect(hook(JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'ls' } })).status).toBe(0);
    expect(hook('not json').status).toBe(0);
  });

  it('files named on the command line, and --all', () => {
    expect(hook('', ['src/chat/rel.tsx']).status).toBe(2);
    expect(hook('', ['src/derived/good-thing.tsx']).status).toBe(0);
    const all = hook('', ['--all']);
    expect(all.status).toBe(2);
    expect(all.stdout).toMatch(/^\d+ files: \d+ to fix/);
  });
});

