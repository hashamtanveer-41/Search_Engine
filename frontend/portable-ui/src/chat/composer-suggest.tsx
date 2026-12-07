// Autocomplete in the composer, as the app's chat has it: `@` opens the people and agents to mention, `/` at the start
// of a line the chat's commands. The list sits over the composer, the field keeps the focus: ↑ ↓ move, Enter or Tab
// takes one, Escape closes it, a space with no match just goes on typing. Taking one writes `@handle ` (or `/command `)
// in place of what was typed: the literal text is what the server reads.
//
//   <Composer … suggest={{ mentions: PEOPLE, commands: COMMANDS }} />
import * as React from 'react';
import { AtSign, Bot, SquareSlash, User } from 'lucide-react';
import { cn } from '../lib/utils';

export interface SuggestItem {
  /** What is written after the `@` or `/`. */
  value: string;
  /** Its name in the list. */
  label: string;
  /** A short line beside it: a role, what a command does. */
  hint?: string;
  kind?: 'agent' | 'person' | 'command';
}

export interface ComposerSuggest {
  mentions?: readonly SuggestItem[];
  commands?: readonly SuggestItem[];
}

export interface SuggestQuery { char: '@' | '/'; start: number; query: string }

/** The `@query` or `/query` the caret is in, or null. An `@` starts a mention at the start or after a space or an
 *  opening bracket or quote (not inside an address); a `/` starts a command only at the start of a line. Whitespace
 *  between it and the caret ends it. */
export function detectQuery(text: string, caret: number, { mentions = true, commands = true } = {}): SuggestQuery | null {
  const upTo = text.slice(0, Math.max(0, Math.min(caret, text.length)));
  const m = /(^|[\s([{"'“])([@/])([^\s@/]*)$/.exec(upTo);
  if (!m) return null;
  const char = m[2] as '@' | '/';
  const start = upTo.length - m[3].length - 1;
  if (char === '@' ? !mentions : !commands) return null;
  if (char === '/' && start > 0 && upTo[start - 1] !== '\n') return null;
  return { char, start, query: m[3] };
}

/** How well `query` matches `s`: its letters in order, runs and a prefix scoring higher; null when they are not all there. */
function score(s: string, query: string): number | null {
  const c = s.toLowerCase(), q = query.toLowerCase();
  let at = 0, run = 0, total = 0;
  for (const ch of q) {
    const i = c.indexOf(ch, at);
    if (i === -1) return null;
    run = i === at ? run + 1 : 0;
    total += i === at ? 3 + run : 1;
    if (i === 0) total += 5;
    at = i + 1;
  }
  return total;
}

/** The items for what was typed, best first; the list's own order when nothing is typed or as a tiebreak. */
export function rankSuggestions<T extends SuggestItem>(items: readonly T[], query: string): T[] {
  if (!query) return [...items];
  return items
    .map((item, i) => ({ item, i, s: Math.max(score(item.value, query) ?? -1, score(item.label, query) ?? -1) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.item);
}

/** The text with what was typed replaced by the item, a space after it, and where the caret goes. */
export function acceptSuggestion(text: string, q: SuggestQuery, value: string): { text: string; caret: number } {
  const before = text.slice(0, q.start), after = text.slice(q.start + 1 + q.query.length);
  // One space after it, kept if one is there already, and the caret past it.
  const put = `${q.char}${value}${after.startsWith(' ') ? '' : ' '}`;
  return { text: before + put + after, caret: before.length + put.length + (after.startsWith(' ') ? 1 : 0) };
}

const KIND_ICON = { agent: Bot, person: User, command: SquareSlash } as const;

export interface SuggestListProps {
  id: string;
  query: SuggestQuery;
  items: readonly SuggestItem[];
  active: number;
  onActive(index: number): void;
  onPick(item: SuggestItem): void;
}

/** The list over the composer, drawn in the base Popover the composer opens it in. Its options are pressed with the pointer without
 *  taking the focus from the field. */
export function SuggestList({ id, query, items, active, onActive, onPick }: SuggestListProps) {
  const list = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { list.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView?.({ block: 'nearest' }); }, [active]);
  return (
    <div ref={list} id={id} role="listbox" aria-label={query.char === '@' ? 'Mention' : 'Commands'} data-slot="composer-suggest"
      className="grid max-h-64 overflow-y-auto overscroll-contain p-1">
      <p className="flex items-center gap-1.5 px-2 pt-1 pb-1.5 text-xs text-muted-foreground">
        {query.char === '@' ? <AtSign aria-hidden className="size-3" /> : <SquareSlash aria-hidden className="size-3" />}
        {query.char === '@' ? 'Mention' : 'Commands'}
      </p>
      {items.map((item, i) => {
        const Icon = KIND_ICON[item.kind ?? (query.char === '/' ? 'command' : 'person')];
        return (
          <div key={item.value} id={`${id}-${i}`} role="option" aria-selected={i === active} data-index={i}
            onPointerMove={() => onActive(i)} onPointerDown={(e) => e.preventDefault()} onClick={() => onPick(item)}
            className={cn('flex min-w-0 cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm', i === active && 'bg-accent text-accent-foreground')}>
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"><Icon aria-hidden className="size-3.5" /></span>
            <span className="shrink-0 font-medium">{item.label}</span>
            <span className="shrink-0 text-xs text-muted-foreground">{query.char}{item.value}</span>
            {item.hint && <span className="ms-auto min-w-0 truncate text-xs text-muted-foreground">{item.hint}</span>}
          </div>
        );
      })}
    </div>
  );
}
