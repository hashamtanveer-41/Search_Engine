// @vitest-environment node
// Each guard on a small snippet: what it catches, and the right way beside it that it lets through.
import { describe, expect, it } from 'vitest';
import { applyAllowList, checkSource, format, inScope } from './rules.mjs';

const rules = (src, file = 'src/derived/x.tsx') => checkSource(src, file).map((f) => f.rule);

describe('which files', () => {
  it('the kit outside base, and the playground; not tests or base', () => {
    expect(inScope('src/derived/page.tsx')).toBe(true);
    expect(inScope('src/chat/top-bar.tsx')).toBe(true);
    expect(inScope('playground/pages/chat/CloudPages.tsx')).toBe(true);
    expect(inScope('src/base/dialog.tsx')).toBe(false);
    expect(inScope('src/derived/page.test.tsx')).toBe(false);
    expect(inScope('scripts/guard-file.mjs')).toBe(false);
    expect(inScope('src/styles.css')).toBe(true);
    expect(inScope('src/base/x.css')).toBe(false);
    expect(inScope('README.md')).toBe(false);
  });
});

describe('raw-radix', () => {
  it('a Radix primitive outside base', () => {
    expect(rules(`import { Dialog as D } from 'radix-ui';`)).toEqual(['raw-radix']);
    expect(rules(`import * as Popover from '@radix-ui/react-popover';`)).toEqual(['raw-radix']);
  });
  it('the base widget', () => {
    expect(rules(`import { Dialog, DialogContent } from '../base/dialog';`)).toEqual([]);
  });
});

describe('create-portal', () => {
  it('createPortal, imported or through ReactDOM', () => {
    expect(rules(`import { createPortal } from 'react-dom';`)).toEqual(['create-portal']);
    expect(rules(`import ReactDOM from 'react-dom'; ReactDOM.createPortal(<div />, document.body);`)).toEqual(['create-portal']);
  });
  it('react-dom for anything else', () => {
    expect(rules(`import { flushSync } from 'react-dom';`)).toEqual([]);
  });
});

describe('fixed-overlay', () => {
  it('a class string with fixed and inset-0, also behind a variant or in a template', () => {
    expect(rules(`<div className="fixed inset-0 z-50 bg-black/50" />`)).toEqual(['fixed-overlay']);
    expect(rules(`<div className={cn('sm:fixed inset-0', x)} />`)).toEqual(['fixed-overlay']);
    expect(rules('<div className={`fixed inset-0 ${tone}`} />')).toEqual(['fixed-overlay']);
  });
  it('fixed without inset-0, or inset-0 without fixed', () => {
    expect(rules(`<div className="fixed bottom-4 right-4" />`)).toEqual([]);
    expect(rules(`<div className="absolute inset-0" />`)).toEqual([]);
  });
});

describe('dialog-role', () => {
  it('role="dialog" or "alertdialog" on a plain element', () => {
    expect(rules(`<div role="dialog" aria-label="Edit" />`)).toEqual(['dialog-role']);
    expect(rules(`<section role={'alertdialog'} />`)).toEqual(['dialog-role']);
  });
  it('on the base DialogContent', () => {
    expect(rules(`<DialogContent role="alertdialog">Delete?</DialogContent>`)).toEqual([]);
  });
});

describe('conditional-overlay', () => {
  it('a base overlay, or a component named …Dialog or …Sheet, mounted only while a condition holds', () => {
    expect(rules(`<>{open && <Dialog open onOpenChange={setOpen}><DialogContent /></Dialog>}</>`)).toEqual(['conditional-overlay']);
    expect(rules(`<>{task && (<TaskDialog task={task} />)}</>`)).toEqual(['conditional-overlay']);
    expect(rules(`<>{editing ? <FiltersSheet /> : null}</>`)).toEqual(['conditional-overlay']);
    expect(rules(`<>{!editing ? undefined : <ui.AlertDialog />}</>`)).toEqual(['conditional-overlay']);
    expect(rules(`<>{at && <Popover open={shown}><PopoverAnchor /></Popover>}</>`)).toEqual(['conditional-overlay']);
  });
  it('a menu mounted already open, even with its trigger', () => {
    expect(rules(`<>{x && <DropdownMenu defaultOpen><DropdownMenuTrigger /></DropdownMenu>}</>`)).toEqual(['conditional-overlay']);
    expect(rules(`<>{x && <DropdownMenu open={true}><DropdownMenuTrigger /></DropdownMenu>}</>`)).toEqual(['conditional-overlay']);
  });
  it('kept mounted and driven by open; a menu that comes and goes with its own trigger; a ternary between two things', () => {
    expect(rules(`<Dialog open={open} onOpenChange={setOpen}><DialogContent /></Dialog>`)).toEqual([]);
    expect(rules(`<TaskDialog task={held} open={task !== null} />`)).toEqual([]);
    expect(rules(`<>{rows.length > 0 && <DropdownMenu><DropdownMenuTrigger /><DropdownMenuContent /></DropdownMenu>}</>`)).toEqual([]);
    expect(rules(`<>{picture ? <Popover open={editing}><PopoverAnchor /></Popover> : <Tile />}</>`)).toEqual([]);
    expect(rules(`<>{open && <DialogContent />}{open && <Menu />}</>`)).toEqual([]);
  });
});

describe('raw-button', () => {
  it('a plain <button>', () => {
    expect(rules(`<button type="button" onClick={go}>Go</button>`)).toEqual(['raw-button']);
    expect(rules(`<button />`)).toEqual(['raw-button']);
  });
  it('the kit\'s Button', () => {
    expect(rules(`<Button variant="ghost" size="sm" onClick={go}>Go</Button>`)).toEqual([]);
  });
});

describe('button-data-slot', () => {
  it('a data-slot on the kit\'s Button, which it would replace with its own', () => {
    expect(rules(`<Button variant="ghost" data-slot="usage-zone-chip">Usage</Button>`)).toEqual(['button-data-slot']);
  });
  it('a hook of its own, or a data-slot on another element', () => {
    expect(rules(`<Button variant="ghost" data-usage-zone-chip>Usage</Button>`)).toEqual([]);
    expect(rules(`<span data-slot="usage-zone-chip">Usage</span>`)).toEqual([]);
  });
});

describe('sticky', () => {
  it('a sticky class (also behind a variant), a style object, a stylesheet', () => {
    expect(rules(`<header className="sticky top-0 z-10 bg-background" />`)).toEqual(['sticky']);
    expect(rules(`<aside className={cn('grid lg:sticky lg:top-6', x)} />`)).toEqual(['sticky']);
    expect(rules(`<div style={{ position: 'sticky', top: 0 }} />`)).toEqual(['sticky']);
    expect(rules(`.bar { color: red; }\n.head th { position:sticky; top: 0 }`, 'src/derived/views/x.css')).toEqual(['sticky']);
    expect(checkSource(`a {}\n  .h { position: sticky }`, 'src/x.css')[0]).toMatchObject({ line: 2, col: 8 });
  });
  it('a header that scrolls with the page; sticky in a comment or a word', () => {
    expect(rules(`<header className="border-b bg-background px-6 pt-5" />`)).toEqual([]);
    expect(rules(`<div style={{ position: 'relative' }} className="non-sticky-ish" />`)).toEqual([]);
    expect(rules(`/* a sticky header row: position: sticky */ .x { position: relative }`, 'src/x.css')).toEqual([]);
  });
});

describe('mono-menu', () => {
  it('font-mono on a select\'s trigger, value or item, or inside one', () => {
    expect(rules(`<SelectTrigger width="full" className="font-mono"><SelectValue /></SelectTrigger>`)).toEqual(['mono-menu']);
    expect(rules(`<SelectValue className={cn('font-mono', x)} placeholder="Choose" />`)).toEqual(['mono-menu']);
    expect(rules(`<SelectItem value={m} className="md:font-mono">{m}</SelectItem>`)).toEqual(['mono-menu']);
    expect(rules(`<SelectItem value={b}><span className="font-mono">{b}</span></SelectItem>`)).toEqual(['mono-menu']);
  });
  it('font-mono on a menu\'s entry or inside one, also an entry passed as a ContextMenu\'s items', () => {
    expect(rules(`<DropdownMenuItem className="font-mono">main</DropdownMenuItem>`)).toEqual(['mono-menu']);
    expect(rules(`<DropdownMenuRadioItem value="a">{a}<span className="font-mono text-xs">{n}</span></DropdownMenuRadioItem>`)).toEqual(['mono-menu']);
    expect(rules(`<ContextMenu label="Run" items={<DropdownMenuItem><code className="font-mono">id</code></DropdownMenuItem>}><Row /></ContextMenu>`)).toEqual(['mono-menu']);
    expect(rules(`<ContextMenuItem className="font-mono">x</ContextMenuItem>`)).toEqual(['mono-menu']);
    expect(rules(`<Combobox inputClassName="font-mono" value={v} onValueChange={setV} options={o} />`)).toEqual(['mono-menu']);
  });
  it('a dropdown in the UI font, mono outside one, and a text field in a menu', () => {
    expect(rules(`<SelectTrigger width="full"><SelectValue /></SelectTrigger>`)).toEqual([]);
    expect(rules(`<SelectItem value={m}>{m}</SelectItem>`)).toEqual([]);
    expect(rules(`<Input className="font-mono" value={id} />`)).toEqual([]);
    expect(rules(`<DropdownMenuContent><DropdownMenuItem>Open</DropdownMenuItem><Input className="h-8 font-mono" value={path} /></DropdownMenuContent>`)).toEqual([]);
    expect(rules(`<span className="font-monospace-ish">x</span>`)).toEqual([]);
  });
  it('says what to do instead', () => {
    const [f] = checkSource(`<SelectItem value="dev" className="font-mono">dev</SelectItem>`, 'src/derived/x.tsx');
    expect(f.text).toBe('font-mono in <SelectItem>');
    expect(format(f)).toMatch(/Instead: leave a dropdown in the UI font/);
  });
});

describe('fake-select', () => {
  const menu = (trigger, content) => `<DropdownMenu><DropdownMenuTrigger asChild>${trigger}</DropdownMenuTrigger><DropdownMenuContent align="start">${content}</DropdownMenuContent></DropdownMenu>`;
  const radios = `<DropdownMenuRadioGroup value={v} onValueChange={setV}><DropdownMenuRadioItem value="a">A</DropdownMenuRadioItem>{xs.map((x) => <DropdownMenuRadioItem key={x} value={x}>{x}</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup>`;
  it('a Button with a down chevron opening only a radio group (with its label)', () => {
    expect(rules(menu(`<Button variant="outline" size="sm"><Users />{label}<ChevronDown className="text-muted-foreground" /></Button>`, `<DropdownMenuLabel>Whose</DropdownMenuLabel>${radios}`))).toEqual(['fake-select']);
    expect(rules(`{many && ${menu('<Button size="sm">{app}<ChevronsUpDown /></Button>', `${radios}<DropdownMenuSeparator />`)}}`)).toEqual(['fake-select']);
  });
  it('a menu of actions, one with a form beside its choice, an icon trigger, or the kit\'s Select', () => {
    expect(rules(menu('<Button variant="outline">Share<ChevronDown /></Button>', '<DropdownMenuItem>Copy link</DropdownMenuItem><DropdownMenuItem>Export</DropdownMenuItem>'))).toEqual([]);
    expect(rules(menu('<Button size="sm"><ChevronDown /></Button>', `${radios}<DropdownMenuSeparator /><form><Input value={p} /></form>`))).toEqual([]);
    expect(rules(menu('<Button variant="ghost" size="icon-sm" aria-label="Theme"><Sun /></Button>', radios))).toEqual([]);
    expect(rules(`<Select value={v} onValueChange={setV}><SelectTrigger width="md"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="a">A</SelectItem></SelectContent></Select>`)).toEqual([]);
  });
});

describe('hand-checkbox', () => {
  it('a small bordered square with a Check in it', () => {
    expect(rules(`<span aria-hidden className={cn('grid size-4 place-items-center rounded-[4px] border', on ? 'bg-info' : 'bg-background')}>{on && <Check className="size-3" />}</span>`)).toEqual(['hand-checkbox']);
    expect(rules(`<div className="size-3.5 rounded-sm border"><Check /></div>`)).toEqual(['hand-checkbox']);
  });
  it('the kit\'s checkbox, a tick alone, a round badge, or a big bordered card with a tick in it', () => {
    expect(rules(`<CheckboxMark checked={on} color="teal" />`)).toEqual([]);
    expect(rules(`<span className="text-ok"><Check className="size-4" /></span>`)).toEqual([]);
    expect(rules(`<span className="size-4 rounded-full border"><Check /></span>`)).toEqual([]);
    expect(rules(`<div className="rounded-lg border p-4"><Check />Done</div>`)).toEqual([]);
  });
});

describe('page-frame', () => {
  it('a page made by hand: data-slot="app-page" on a plain element, or an h1 on a page', () => {
    expect(rules(`<section data-slot="app-page" data-page="x"><h1>Hi</h1></section>`, 'playground/pages/chat/X.tsx')).toEqual(['page-frame', 'page-frame']);
    expect(rules(`<header><h1>Usage</h1></header>`, 'src/chat/usage.tsx')).toEqual(['page-frame']);
    expect(rules(`<div data-slot="page" data-width="wide" />`, 'src/chat/usage.tsx')).toEqual(['page-frame']);
  });
  it('the kit\'s Page (and Page itself); an h1 in a widget\'s fixture', () => {
    expect(rules(`<Page data-page="x" width="wide" title="Hi" summary="2 new">…</Page>`, 'playground/pages/chat/X.tsx')).toEqual([]);
    expect(rules(`<Page bare header={<Bar />}><Card /></Page>`, 'playground/pages/chat/X.tsx')).toEqual([]);
    expect(rules(`<section data-slot="page"><h1>{title}</h1></section>`, 'src/derived/page.tsx')).toEqual([]);
    expect(rules(`<h1>Card</h1>`, 'src/derived/card.fixture.tsx')).toEqual([]);
  });
});

describe('the allow-list and the message', () => {
  const findings = checkSource(`<><button /><button /><button /><div className="fixed inset-0" /></>`, 'src/derived/x.tsx');
  it('an entry covers its rule in its file, up to its max', () => {
    const { open, used } = applyAllowList(findings, [{ rule: 'raw-button', file: 'src/derived/x.tsx', max: 2, reason: 'r' }]);
    expect(open.map((f) => f.rule)).toEqual(['raw-button', 'fixed-overlay']);
    expect([...used.values()]).toEqual([2]);
  });
  it('a folder entry covers every file under it', () => {
    expect(applyAllowList(findings, [{ rule: 'fixed-overlay', file: 'src/derived/', reason: 'r' }]).open.map((f) => f.rule)).toEqual(['raw-button', 'raw-button', 'raw-button']);
  });
  it('says where, what and what to use instead', () => {
    expect(format(findings[0])).toMatch(/^src\/derived\/x\.tsx:1:3 {2}raw-button {2}<button>: a plain <button>\.\n {4}Instead: use the kit's Button/);
  });
});
