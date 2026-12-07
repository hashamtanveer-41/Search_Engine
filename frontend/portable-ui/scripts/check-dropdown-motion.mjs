#!/usr/bin/env node
// Checks every frame of a select's list opening and closing (3 Dec 2026: "a script that checks automatically for pixel
// drifts"):
//
//   npm run check:dropdown-motion                         every case, dark and light, desktop and phone; exit 1 on a flagged frame
//   npm run check:dropdown-motion -- --case far-up --theme dark --width 1710
//   npm run check:dropdown-motion -- --frames out/        also a PNG of every frame, and out/<case>.mp4 of them slowed down
//   npm run check:dropdown-motion -- --url http://127.0.0.1:4173
//
// It runs the playground's Watcher form (?page=area-automation, its Workspace select) in headless Chromium on a clock of its own:
// requestAnimationFrame and performance.now are held, and the page is stepped one 60 Hz frame at a time, so every frame is drawn and
// measured, none skipped however slow the machine. On each frame it reads the box as drawn (its frame while it grows, else the list)
// and the chosen row, and flags:
//   - the box across the chosen row while it closes (the edge that would cross stops at the row and goes on with it);
//   - an edge going back (opening, edges only go out; closing, only in towards the trigger);
//   - a jolt: an edge's speed changing by more than 40 px in one frame after it has set out;
//   - the chosen row moving while the list opens (it lies on the trigger all the way);
//   - a drift: the chosen row's last frame more than half a pixel off the trigger before the trigger's own words come back.
// It needs the playground's dev server (`npx vite --config playground/vite.config.ts --port 10000`), or --url.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(join(root, 'package.json'))('playwright-core');
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i < 0 ? fallback : args[i + 1]; };
const url = flag('url', 'http://127.0.0.1:10000');
const framesDir = flag('frames', null);

const FAR_UP = 'Instant Previews Improvement (box stopped)', FAR_DOWN = 'Mobile Chat Polish (box stopped)';
/** Each case: the row chosen first (in real time), then what is done on the held clock. */
const CASES = {
  'far-up': { start: FAR_DOWN, close: { choose: FAR_UP } },
  'far-down': { start: FAR_UP, close: { choose: FAR_DOWN } },
  near: { start: FAR_DOWN, close: { choose: 'Docs runtime' } },
  escape: { start: FAR_DOWN, close: { key: 'Escape' } },
  'mid-open': { start: FAR_DOWN, openFor: 4, close: { choose: 'visible' } },
};
const cases = flag('case', null) ? [flag('case')] : Object.keys(CASES);
const looks = flag('theme', null) ? [[flag('theme'), Number(flag('width', '1710'))]] : [['dark', 1710], ['light', 1710], ['dark', 390]];

// The page's clock, held: rAF callbacks wait for __step, which runs them at the next 60 Hz frame's time.
function holdClock() {
  const raf = window.requestAnimationFrame.bind(window), cancel = window.cancelAnimationFrame.bind(window), now = performance.now.bind(performance);
  let t = 0, queue = [];
  window.__held = false;
  window.requestAnimationFrame = (cb) => { if (!window.__held) return raf(cb); queue.push(cb); return 1e9 + queue.length; };
  window.cancelAnimationFrame = (id) => { if (id > 1e9) queue[id - 1e9 - 1] = null; else cancel(id); };
  performance.now = () => (window.__held ? t : now());
  window.__hold = (on) => { if (on) t = now(); window.__held = on; };
  window.__step = () => { t += 1000 / 60; const q = queue; queue = []; q.forEach((cb) => cb && cb(t)); };
  window.__look = () => {
    const list = document.querySelector("[data-slot='select-content']");
    if (!list || list.style.opacity === '0') return null;
    const frame = document.querySelector("[data-slot='pop-frame']");
    const drawn = frame && frame.style.visibility !== 'hidden' && frame.style.opacity !== '0';
    // (clipped but its frame not out yet, nothing of it shows; or in the DOM, unclipped, before its first frame)
    if (!drawn && (list.dataset.clipping !== undefined || !list.hasAttribute('data-open-seen'))) return null;
    list.setAttribute('data-open-seen', '');
    const box = (drawn ? frame : list).getBoundingClientRect();
    const row = list.querySelector("[data-slot='select-item'][data-state='checked']")?.getBoundingClientRect();
    const words = list.querySelector("[data-slot='select-item'][data-state='checked'] [data-slot='select-item-text']")?.getBoundingClientRect();
    return {
      top: box.top, bottom: box.bottom, left: box.left, right: box.right, width: innerWidth,
      row: row && { top: row.top, bottom: row.bottom }, words: words && { left: words.left, right: words.right }, closing: list.dataset.closing !== undefined,
    };
  };
}

function flags(frames, trigger, value, after) {
  const out = [];
  const phase = (closing) => frames.map((f, i) => ({ ...f, i })).filter((f) => f.closing === closing);
  for (const closing of [false, true]) {
    const fs = phase(closing);
    fs.forEach((f, k) => {
      const at = `${closing ? 'closing' : 'opening'} frame ${k}`;
      if (f.left < -0.5 || f.right > f.width + 0.5) out.push(`${at}: the box leaks out of the window (${f.left.toFixed(1)}–${f.right.toFixed(1)} of ${f.width})`);
      if (closing && f.row && (f.top > f.row.top + 0.5 || f.bottom < f.row.bottom - 0.5)) out.push(`${at}: the box crosses the chosen row (box ${f.top.toFixed(1)}–${f.bottom.toFixed(1)}, row ${f.row.top.toFixed(1)}–${f.row.bottom.toFixed(1)})`);
      if (!closing && f.row && fs[0].row && Math.abs(f.row.top - fs[0].row.top) > 0.5) out.push(`${at}: the chosen row moved while opening (${fs[0].row.top.toFixed(1)} → ${f.row.top.toFixed(1)})`);
      const p = fs[k - 1], pp = fs[k - 2];
      if (!p) return;
      for (const edge of ['top', 'bottom']) {
        const v = f[edge] - p[edge];
        const out_ = edge === 'top' ? -1 : 1; // which way is out
        if ((closing ? -v : v) * out_ < -0.5) out.push(`${at}: the ${edge} edge goes back ${Math.abs(v).toFixed(1)} px`);
        if (pp && k > 2 && Math.abs(v - (p[edge] - pp[edge])) > 40) out.push(`${at}: the ${edge} edge jolts (${(p[edge] - pp[edge]).toFixed(1)} → ${v.toFixed(1)} px a frame)`);
      }
    });
    if (closing && fs.length) {
      const last = fs[fs.length - 1];
      if (last.row && trigger) {
        const off = last.row.top + (last.row.bottom - last.row.top) / 2 - (trigger.y + trigger.height / 2);
        if (Math.abs(off) > 0.5) out.push(`closing, last frame: the chosen row is ${off.toFixed(2)} px off the trigger (a drift before the swap)`);
      }
      // its words where the trigger's are, and no wider than the field shows them (they end in … where the trigger's do)
      if (last.words && value) {
        if (Math.abs(last.words.left - value.x) > 0.5) out.push(`closing, last frame: the chosen row's words are ${(last.words.left - value.x).toFixed(2)} px off the trigger's, sideways`);
        if (last.words.right > value.x + value.width + 0.5) out.push(`closing, last frame: the chosen row's words run ${(last.words.right - value.x - value.width).toFixed(1)} px past the trigger's (not cut to the field)`);
      }
    }
  }
  // the field the same size once closed: no layout jump from a long choice
  if (trigger && after && (Math.abs(after.width - trigger.width) > 0.5 || Math.abs(after.x - trigger.x) > 0.5)) {
    out.push(`after closing: the field moved or changed width (${trigger.x.toFixed(1)}+${trigger.width.toFixed(1)} → ${after.x.toFixed(1)}+${after.width.toFixed(1)}), a layout jump`);
  }
  if (after && after.x + after.width > after.window + 0.5) out.push(`after closing: the field runs past the window (${(after.x + after.width).toFixed(1)} of ${after.window})`);
  return out;
}

async function run(name, theme, width) {
  const c = CASES[name];
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width, height: 896 }, colorScheme: theme });
  await page.addInitScript(holdClock);
  await page.goto(`${url}/playground/?page=area-automation${width < 500 ? '&size=phone' : ''}`);
  const section = page.locator('#db-automation-watcher');
  await section.waitFor();
  const trigger = section.getByRole('combobox').first();
  await trigger.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 200));
  await page.waitForTimeout(300);
  await trigger.click(); await page.waitForTimeout(700);
  await page.getByRole('option', { name: c.start, exact: true }).click(); await page.waitForTimeout(900);
  const box = await trigger.boundingBox();
  const rect = (sel) => page.evaluate((q) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r && { x: r.left, width: r.width, window: innerWidth }; }, sel);

  const shotDir = framesDir && join(resolve(framesDir), `${name}-${theme}-${width}`);
  if (shotDir) mkdirSync(shotDir, { recursive: true });
  // (a phone's whole width, so whatever runs past the field or the screen shows)
  const clip = width < 500 ? { x: 0, y: 0, width, height: 896 } : { x: Math.max(0, box.x - 16), y: 0, width: Math.min(width - Math.max(0, box.x - 16), box.width + 48), height: 896 };
  const frames = [];
  let n = 0;
  const step = async (count) => {
    for (let i = 0; i < count; i++) {
      await page.evaluate(() => window.__step());
      const look = await page.evaluate(() => window.__look());
      if (look) frames.push(look);
      if (shotDir) await page.screenshot({ path: join(shotDir, `${String(n++).padStart(3, '0')}.png`), clip });
    }
  };
  await page.evaluate(() => window.__hold(true));
  await trigger.click();
  await step(c.openFor ?? 30);
  if (c.close.key) await page.keyboard.press(c.close.key);
  else {
    // (a press as Radix reads one: by events, as the page's clock is held and Playwright's own waits are frames)
    const chosen = await page.evaluate((want) => {
      const rows = [...document.querySelectorAll("[data-slot='select-content'] [data-slot='select-item']")];
      const frame = document.querySelector("[data-slot='pop-frame']")?.getBoundingClientRect();
      const row = want === 'visible'
        // half open: a row wholly in view that is not the chosen one
        ? rows.find((r) => { const b = r.getBoundingClientRect(); return r.dataset.state !== 'checked' && frame && b.top >= frame.top && b.bottom <= frame.bottom; })
        : rows.find((r) => r.textContent.trim() === want);
      if (!row) return null;
      for (const type of ['pointerdown', 'pointerup']) row.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'mouse', button: 0 }));
      row.click();
      return row.textContent.trim();
    }, c.close.choose);
    if (!chosen) throw new Error(`${name}: no row to choose (${c.close.choose})`);
  }
  await step(36);
  await page.evaluate(() => window.__hold(false));
  await page.waitForTimeout(400);
  const after = await rect("#db-automation-watcher [data-slot='select-trigger']");
  // (the trigger's words as the choice left them: where the chosen row's must land, as wide as the field shows them)
  const value = await rect("#db-automation-watcher [data-slot='select-trigger'] [data-slot='select-value']");
  await browser.close();
  if (shotDir && n) {
    try {
      // slowed down four times: each 60 Hz frame shown for 1/15 s
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '15', '-i', join(shotDir, '%03d.png'), '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-pix_fmt', 'yuv420p', `${shotDir}.mp4`]);
      console.log(`${shotDir}.mp4`);
    } catch { /* no ffmpeg: the PNGs are there */ }
  }
  return { frames: frames.length, flagged: flags(frames, box, value, after), shots: shotDir ? readdirSync(shotDir).length : 0 };
}

let bad = 0;
for (const [theme, width] of looks) {
  for (const name of cases) {
    const r = await run(name, theme, width);
    const head = `${name} · ${theme} · ${width}px: ${r.frames} frames`;
    if (r.flagged.length) { bad += r.flagged.length; console.log(`✗ ${head}`); r.flagged.forEach((f) => console.log(`    ${f}`)); }
    else console.log(`✓ ${head}, nothing flagged`);
  }
}
console.log(bad ? `${bad} flagged` : 'every frame clean');
process.exit(bad ? 1 : 0);
