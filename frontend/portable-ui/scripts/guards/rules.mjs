// The kit's guards (3 Dec 2026: "make sure these don't come back"): what portable-ui keeps out of its own source, so a
// fix made once (overlays kept mounted Button for every press one page frame no sticky headers) is not
// undone by the next page.
// One module, used by both the vitest suite (scripts/guards/guards.test.mjs, `npm run check:guards`) and the hook that runs after an
// agent writes a file (scripts/guard-file.mjs). It reads each file's syntax tree with TypeScript's parser: no regex over JSX.
//
// Each finding is { rule, file, line, col, text }; a rule says what is wrong and what to use instead. What may truly differ is in
// allow-list.mjs, with a reason per entry.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

// Loaded with require, and only once a file is checked: importing TypeScript's 9 MB CommonJS file as ESM scans it for named exports
// first, which cost the hook a second and a half on every file, and a hook on a file outside the kit should not load it at all.
let ts;

/** The rules: what each one catches, and what to use instead (printed with every finding). */
export const RULES = {
  'raw-radix': {
    what: 'a Radix primitive imported outside src/base',
    instead: 'use the kit\'s base widget (src/base: Dialog, Sheet, Popover, DropdownMenu, ContextMenu via derived/context-menu, Tooltip, RadioGroup…); if it lacks something, add it to the base widget',
  },
  'create-portal': {
    what: 'createPortal outside src/base: an overlay built by hand',
    instead: 'use the base Dialog, Sheet, Popover, DropdownMenu or Tooltip: they portal, layer and animate for you',
  },
  'fixed-overlay': {
    what: '`fixed inset-0`: a full-screen layer built by hand',
    instead: 'use the base Dialog or Sheet (its backdrop, focus trap and open/close motion)',
  },
  'dialog-role': {
    what: 'role="dialog"/"alertdialog" on a plain element: a dialog built by hand',
    instead: 'use DialogContent or SheetContent from src/base (a confirm in a dialog: <DialogContent role="alertdialog">)',
  },
  'conditional-overlay': {
    what: 'an overlay rendered only while a condition holds: it mounts already open and unmounts at once, so it has no open or close motion',
    instead: 'keep it mounted and drive it with open/onOpenChange; hold what it shows while it closes (useHeld) and start each open afresh with useOpenKey (src/lib/use-held.ts)',
  },
  'raw-button': {
    what: 'a plain <button>',
    instead: 'use the kit\'s Button (src/base/button: variant, size, asChild for a link); a row or tile that presses is <Button variant="ghost" asChild> or a base widget',
  },
  'button-data-slot': {
    what: 'a data-slot given to the kit\'s Button: Button always marks itself data-slot="button" (its press and styles find it by that), so the name is lost and whatever looks for it finds nothing',
    instead: 'give it its own data attribute as its hook (data-usage-zone-chip, data-workspace-link…) and look for that',
  },
  'sticky': {
    what: 'a sticky part (`sticky`, `position: sticky`): on a phone a header that stays takes the room the page needs',
    instead: 'let headers and section headers scroll with the page (3 Dec 2026: "no header is sticky on pages normally"); a very few places may stay, each in allow-list.mjs with its reason',
  },
  'mono-menu': {
    what: 'font-mono on, or inside, a dropdown\'s trigger, value or entry (Select, DropdownMenu, a ContextMenu\'s items, Combobox): the field shows one font and its open list another, and a menu reads as code',
    instead: 'leave a dropdown in the UI font, ids and model names too (3 Dec 2026: "no dropdowns with monospaced text"); mono stays for code, paths and plain text Inputs',
  },
  'fake-select': {
    what: 'a DropdownMenu made to look like a select: a Button with a down chevron opening only a radio group (a label, a separator)',
    instead: 'use the kit\'s Select (src/base/select: <Select value onValueChange><SelectTrigger width=…><SelectValue /></SelectTrigger><SelectContent>…<SelectItem>), its own arrow, a row\'s icon in its words, a count as SelectItem detail (3 Dec 2026: "use the actual dropdown widgets here"); a menu of actions stays a DropdownMenu',
  },
  'hand-checkbox': {
    what: 'a checkbox drawn by hand: a small bordered square holding a Check icon',
    instead: 'use the kit\'s Checkbox (src/base/checkbox), or CheckboxMark where the whole row or card is the control; `color` checks it in a workspace\'s own colour (3 Dec 2026: "use the kits checkbox")',
  },
  'page-frame': {
    what: 'a page framed by hand',
    instead: 'make every page with the kit\'s Page (src/derived/page.tsx): <Page data-page={id} width="column|wide|full" title=… summary=… actions=…> (bare for a screen that fills the window with its own frame); the page\'s h1 is Page\'s title',
  },
};

/** Base overlays: rendered conditionally they lose their motion. Also any component whose name ends in Dialog or Sheet. */
export const OVERLAYS = new Set(['Dialog', 'AlertDialog', 'Sheet', 'Popover', 'DropdownMenu', 'ContextMenu']);
export const isOverlayName = (name) => OVERLAYS.has(name) || /(Dialog|Sheet)$/.test(name);

/** A dropdown's parts: font-mono on one of these, or anywhere inside one (a span in an item, an item passed as a ContextMenu's
 *  `items`), is a mono-menu finding. Not the menu's whole content: a text field in a menu (a path typed in) is an Input. */
export const MENU_PARTS = /^(Select(Trigger|Value|Item)|(DropdownMenu|ContextMenu)(Item|CheckboxItem|RadioItem|SubTrigger|Label)|Combobox|MultiSelect)$/;

/** The files the guards read: the kit's source outside src/base (base is where overlays and buttons are made), and the playground:
 *  .ts/.tsx, and .css for the rule that applies to it (sticky). Not tests (they render what they check), not declarations. `rel` is
 *  relative to portable-ui, with forward slashes. */
export function inScope(rel) {
  if (!/\.(tsx?|mts|css)$/.test(rel) || /\.d\.m?ts$/.test(rel) || /\.test\.tsx?$/.test(rel)) return false;
  if (rel.startsWith('src/base/')) return false;
  return rel.startsWith('src/') || rel.startsWith('playground/');
}

/** The one page frame. */
export const PAGE_FILE = 'src/derived/page.tsx';

/** Where pages are made: the playground's pages and the chat kit's screens. */
const PAGE_SCOPE = (rel) => rel.startsWith('playground/pages/') || rel.startsWith('src/chat/');

/** Every finding in one file's text. */
export function checkSource(text, rel) {
  if (rel.endsWith('.css')) return checkCss(text, rel);
  ts ??= createRequire(import.meta.url)('typescript');
  const sf = ts.createSourceFile(rel, text, ts.ScriptTarget.Latest, true, rel.endsWith('.ts') || rel.endsWith('.mts') ? ts.ScriptKind.TS : ts.ScriptKind.TSX);
  const out = [];
  const add = (rule, node, detail) => {
    const { line, character } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
    out.push({ rule, file: rel, line: line + 1, col: character + 1, text: detail });
  };
  const pages = PAGE_SCOPE(rel);

  const visit = (node) => {
    // raw-radix, create-portal (imports)
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const from = node.moduleSpecifier.text;
      if (from === 'radix-ui' || from.startsWith('@radix-ui/')) add('raw-radix', node, `import from '${from}'`);
      if (from === 'react-dom' && node.importClause?.namedBindings && ts.isNamedImports(node.importClause.namedBindings)) {
        for (const el of node.importClause.namedBindings.elements) if ((el.propertyName ?? el.name).text === 'createPortal') add('create-portal', el, 'createPortal');
      }
    }
    // create-portal (ReactDOM.createPortal(...))
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'createPortal') add('create-portal', node, 'createPortal(…)');
    // fixed-overlay: one class string holding both `fixed` and `inset-0` (variants and ! stripped)
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      const tokens = new Set(node.text.split(/\s+/).map((t) => t.slice(t.lastIndexOf(':') + 1).replace(/^!|!$/g, '')));
      if (!ts.isImportDeclaration(node.parent)) {
        if (tokens.has('fixed') && tokens.has('inset-0')) add('fixed-overlay', node, '"fixed inset-0"');
        const positionValue = ts.isPropertyAssignment(node.parent) && node.parent.name.getText(sf).replace(/['"]/g, '') === 'position';
        if (tokens.has('sticky') && !positionValue) add('sticky', node, '"sticky"');
        if (tokens.has('font-mono')) { const part = menuPartAround(node); if (part) add('mono-menu', node, `font-mono in <${part}>`); }
      }
    }
    // sticky in a style object: { position: 'sticky' }
    if (ts.isPropertyAssignment(node) && node.name.getText(sf).replace(/['"]/g, '') === 'position' && ts.isStringLiteralLike(node.initializer) && node.initializer.text === 'sticky') add('sticky', node, "position: 'sticky'");
    // JSX elements: raw-button, dialog-role, page-frame
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(sf);
      const intrinsic = /^[a-z]/.test(tag) && !tag.includes('.');
      if (intrinsic) {
        if (tag === 'button') add('raw-button', node, '<button>');
        const role = attr(node, 'role');
        if (role === 'dialog' || role === 'alertdialog') add('dialog-role', node, `<${tag} role="${role}">`);
        // Page marks every page data-slot="page" (its own: nothing passed in changes it); the playground's pages were "app-page".
        // Either on a plain element, outside Page itself, is a page made by hand.
        const slot = attr(node, 'data-slot');
        if ((slot === 'page' || slot === 'app-page') && rel !== PAGE_FILE) add('page-frame', node, `<${tag} data-slot="${slot}">: a page made by hand`);
        if (pages && tag === 'h1') add('page-frame', node, '<h1>: a page title outside Page');
      }
      if (tag === 'Button') {
        const slot = attr(node, 'data-slot');
        if (slot !== undefined) add('button-data-slot', node, `<Button data-slot="${slot}">`);
      }
    }
    // hand-checkbox: <span className="… size-4 … rounded… border …">{on && <Check />}</span>
    if (ts.isJsxElement(node) && /^[a-z]/.test(node.openingElement.tagName.getText(sf)) && handCheckbox(node)) add('hand-checkbox', node.openingElement, `<${node.openingElement.tagName.getText(sf)}> drawn as a checkbox`);
    // fake-select: <DropdownMenu> whose trigger is a Button with ChevronDown and whose content is only a radio group
    if (ts.isJsxElement(node) && node.openingElement.tagName.getText(sf) === 'DropdownMenu' && fakeSelect(node)) add('fake-select', node.openingElement, '<DropdownMenu> with a chevron Button and only radio items');
    // conditional-overlay: `cond && <Dialog/>`, `cond ? <Sheet/> : null`
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) overlayBranch(node.right, add);
    // A ternary is the same as && when its other branch draws nothing; one that draws something else there (`picture ? <Popover…> :
    // <Tile/>`) picks between two things on what they are, not on whether the overlay is open.
    if (ts.isConditionalExpression(node)) {
      if (drawsNothing(node.whenFalse)) overlayBranch(node.whenTrue, add);
      if (drawsNothing(node.whenTrue)) overlayBranch(node.whenFalse, add);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out.sort((a, b) => a.line - b.line || a.col - b.col);
}

/** A stylesheet: `position: sticky` outside comments. */
function checkCss(text, rel) {
  const out = [];
  const bare = text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
  for (const m of bare.matchAll(/position\s*:\s*sticky\b/g)) {
    const before = bare.slice(0, m.index).split('\n');
    out.push({ rule: 'sticky', file: rel, line: before.length, col: before.at(-1).length + 1, text: 'position: sticky' });
  }
  return out;
}

/** The nearest dropdown part (MENU_PARTS) a node is on or inside, by its tag's last name; else undefined. */
function menuPartAround(node) {
  for (let n = node.parent; n; n = n.parent) {
    const el = ts.isJsxElement(n) ? n.openingElement : ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n) ? n : null;
    if (!el) continue;
    const tag = el.tagName.getText();
    const name = tag.slice(tag.lastIndexOf('.') + 1);
    if (MENU_PARTS.test(name)) return name;
  }
  return undefined;
}

/** The JSX elements directly under a JSX element, through fragments and `{…}` expressions (a map's or a condition's element). */
function jsxChildren(el) {
  const out = [];
  const take = (n) => {
    if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)) out.push(n);
    else if (ts.isJsxFragment(n)) n.children.forEach(take);
    else if (ts.isJsxExpression(n) || ts.isParenthesizedExpression(n) || ts.isBinaryExpression(n) || ts.isConditionalExpression(n) || ts.isCallExpression(n) || ts.isArrowFunction(n)) ts.forEachChild(n, take);
  };
  (ts.isJsxElement(el) ? el.children : []).forEach(take);
  return out;
}
const tagName = (n) => (ts.isJsxElement(n) ? n.openingElement : n).tagName.getText();
/** Whether a JSX tree holds an element whose tag passes `test`. */
function holds(node, test) {
  if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && test(node.tagName.getText())) return true;
  return ts.forEachChild(node, (c) => holds(c, test) || undefined) ?? false;
}
/** A plain element drawn as a checkbox: its own class string a small square (size-3 to size-5) with a border and rounded corners,
 *  and a Check icon in it (a tick in a box). */
function handCheckbox(el) {
  const cls = classText(el.openingElement);
  if (!cls) return false;
  const t = new Set(cls.split(/\s+/).map((x) => x.slice(x.lastIndexOf(':') + 1)));
  const small = [...t].some((x) => /^size-(3|3\.5|4|4\.5|5|\[1[2-9]px\]|\[20px\])$/.test(x));
  const boxed = t.has('border') && [...t].some((x) => /^rounded(-|$)/.test(x) && x !== 'rounded-full');
  return small && boxed && holds(el, (n) => /^(Check|CheckIcon|LucideCheck)$/.test(n));
}
/** The text of an element's className when it is a string, or the strings in a cn(…) / template there. */
function classText(opening) {
  for (const p of opening.attributes.properties) {
    if (!ts.isJsxAttribute(p) || p.name.getText() !== 'className' || !p.initializer) continue;
    const parts = [];
    const take = (n) => { if (ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) parts.push(n.text); ts.forEachChild(n, take); };
    take(p.initializer);
    return parts.join(' ');
  }
  return '';
}

/** A DropdownMenu that only picks one value, drawn as a select: its trigger a Button with a down chevron, its content a radio
 *  group with at most a label and separators beside it. */
function fakeSelect(menu) {
  const parts = jsxChildren(menu);
  const trigger = parts.find((p) => tagName(p) === 'DropdownMenuTrigger');
  const content = parts.find((p) => tagName(p) === 'DropdownMenuContent');
  if (!trigger || !content) return false;
  if (!holds(trigger, (t) => t === 'Button') || !holds(trigger, (t) => /^Chevrons?(Down|UpDown)(Icon)?$/.test(t))) return false;
  const inside = jsxChildren(content).map(tagName);
  return inside.includes('DropdownMenuRadioGroup') && inside.every((t) => ['DropdownMenuRadioGroup', 'DropdownMenuLabel', 'DropdownMenuSeparator', 'DropdownMenuGroup'].includes(t));
}

/** `null`, `undefined`, `false`, `''` or `<></>`. */
function drawsNothing(expr) {
  while (ts.isParenthesizedExpression(expr)) expr = expr.expression;
  if (expr.kind === ts.SyntaxKind.NullKeyword || expr.kind === ts.SyntaxKind.FalseKeyword) return true;
  if (ts.isIdentifier(expr) && expr.text === 'undefined') return true;
  if (ts.isStringLiteralLike(expr) && expr.text === '') return true;
  return ts.isJsxFragment(expr) && expr.children.every((c) => ts.isJsxText(c) && c.containsOnlyTriviaWhiteSpaces);
}

/** A JSX attribute's value when it is a plain string (`a="x"` or `a={'x'}`), else undefined. */
function attr(el, name) {
  for (const p of el.attributes.properties) {
    if (!ts.isJsxAttribute(p) || p.name.getText() !== name || !p.initializer) continue;
    const init = p.initializer;
    if (ts.isStringLiteral(init)) return init.text;
    if (ts.isJsxExpression(init) && init.expression && ts.isStringLiteralLike(init.expression)) return init.expression.text;
  }
  return undefined;
}

function overlayBranch(expr, add) {
  while (ts.isParenthesizedExpression(expr)) expr = expr.expression;
  const opening = ts.isJsxElement(expr) ? expr.openingElement : ts.isJsxSelfClosingElement(expr) ? expr : null;
  if (!opening) return;
  const tag = opening.tagName.getText();
  const name = tag.slice(tag.lastIndexOf('.') + 1);
  if (!/^[A-Z]/.test(name) || !isOverlayName(name)) return;
  // A menu or popover that holds its own trigger may come and go with that trigger (`{rows.length > 0 && <DropdownMenu>…</DropdownMenu>}`):
  // its opening is still its own. One with no trigger inside is opened from outside, so the condition IS its opening; one mounted
  // already open (`open`, `open={true}`, `defaultOpen`) skips its motion either way.
  const openedOnMount = opening.attributes.properties.some((p) => ts.isJsxAttribute(p) && (p.name.getText() === 'defaultOpen'
    || (p.name.getText() === 'open' && (!p.initializer || (ts.isJsxExpression(p.initializer) && p.initializer.expression?.kind === ts.SyntaxKind.TrueKeyword)))));
  if (openedOnMount || !hasTrigger(expr)) add('conditional-overlay', opening, `<${tag}> inside a condition`);
}

/** Whether a JSX tree holds a `…Trigger` element (DropdownMenuTrigger, PopoverTrigger, DialogTrigger…). */
function hasTrigger(node) {
  if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && /Trigger$/.test(node.tagName.getText())) return true;
  return ts.forEachChild(node, hasTrigger) ?? false;
}

/** One finding as a line: `file:line:col  rule  what · instead`. */
export function format(f) {
  const r = RULES[f.rule];
  return `${f.file}:${f.line}:${f.col}  ${f.rule}  ${f.text}: ${r.what}.\n    Instead: ${r.instead}.`;
}

/** Splits findings into those an allow-list entry covers and those it does not. An entry covers a rule in a file (`file` exact, or a
 *  prefix ending in `/`), at most `max` findings of it when given (the rest are not covered). Also returns each entry's use count. */
export function applyAllowList(findings, allowList) {
  const used = new Map(allowList.map((e) => [e, 0]));
  const open = [];
  for (const f of findings) {
    const entry = allowList.find((e) => e.rule === f.rule && (e.file === f.file || (e.file.endsWith('/') && f.file.startsWith(e.file))) && (e.max === undefined || used.get(e) < e.max));
    if (entry) used.set(entry, used.get(entry) + 1); else open.push(f);
  }
  return { open, used };
}

/** Every file in scope under portable-ui (`root`), relative and sorted. */
export function sourceFiles(root) {
  const out = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p); continue; }
      const rel = path.relative(root, p).split(path.sep).join('/');
      if (inScope(rel)) out.push(rel);
    }
  };
  for (const d of ['src', 'playground']) if (fs.existsSync(path.join(root, d))) walk(path.join(root, d));
  return out.sort();
}

/** One file under `root` read and checked: its findings, before the allow-list. */
export const checkFile = (root, rel) => checkSource(fs.readFileSync(path.join(root, rel), 'utf8'), rel);
