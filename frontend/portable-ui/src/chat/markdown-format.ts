// Carried over from the app's kit as it is (packages/ui/src/logic/chat/doc/markdownFormat.ts, 29 Nov 2026).
// The formatting bar over Markdown text (2026-10-31: "add ui things on top of composer"): what Bold, a list or a link does to the draft when the
// draft is Markdown — the web composer's Markdown mode and the phone's composer. The web's formatted mode applies the same formats to its
// editor instead; both bars list FORMATS, so the two offer the same things in the same order. Pure text in, text and a selection out: no DOM,
// no React Native, so it runs under vitest and the phone's node tests alike.

export type FormatId = "bold" | "italic" | "strike" | "code" | "link" | "bulletList" | "orderedList" | "taskList" | "blockquote" | "codeBlock";

export interface FormatDef {
  id: FormatId;
  label: string;
  /** As the web shows it: "Mod+B". The phone has no shortcuts. */
  shortcut?: string;
  /** The bar draws a divider before this one. */
  group: "inline" | "block";
}

export const FORMATS: readonly FormatDef[] = [
  { id: "bold", label: "Bold", shortcut: "Mod+B", group: "inline" },
  { id: "italic", label: "Italic", shortcut: "Mod+I", group: "inline" },
  { id: "strike", label: "Strikethrough", shortcut: "Mod+Shift+S", group: "inline" },
  { id: "code", label: "Inline code", shortcut: "Mod+E", group: "inline" },
  { id: "link", label: "Link", group: "inline" },
  { id: "bulletList", label: "Bulleted list", shortcut: "Mod+Shift+8", group: "block" },
  { id: "orderedList", label: "Numbered list", shortcut: "Mod+Shift+7", group: "block" },
  { id: "taskList", label: "Checklist", shortcut: "Mod+Shift+9", group: "block" },
  { id: "blockquote", label: "Quote", shortcut: "Mod+Shift+B", group: "block" },
  { id: "codeBlock", label: "Code block", shortcut: "Mod+Alt+C", group: "block" },
];

export interface FormatRange {
  start: number;
  end: number;
}

export interface FormatResult {
  text: string;
  selection: FormatRange;
}

const WRAP: Partial<Record<FormatId, string>> = { bold: "**", italic: "*", strike: "~~", code: "`" };

/** The marker really ends at `at` (or starts there): `*` is not the end of a `**`. */
function markerBefore(text: string, at: number, marker: string): boolean {
  if (text.slice(at - marker.length, at) !== marker) return false;
  return marker !== "*" || text[at - 2] !== "*" || text.slice(at - 3, at) === "***";
}

function markerAfter(text: string, at: number, marker: string): boolean {
  if (text.slice(at, at + marker.length) !== marker) return false;
  return marker !== "*" || text[at + 1] !== "*" || text.slice(at, at + 3) === "***";
}

function wrapInline(text: string, sel: FormatRange, marker: string): FormatResult {
  let { start, end } = sel;
  // Spaces at the edges of a selection stay outside the marks: "** bold**" is not bold in Markdown.
  while (start < end && /\s/.test(text[start])) start++;
  while (end > start && /\s/.test(text[end - 1])) end--;
  const n = marker.length;
  // Already marked just outside the selection (or an empty pair the caret sits in): take the marks off.
  if (markerBefore(text, start, marker) && markerAfter(text, end, marker)) {
    return { text: text.slice(0, start - n) + text.slice(start, end) + text.slice(end + n), selection: { start: start - n, end: end - n } };
  }
  const inner = text.slice(start, end);
  // The selection takes in its own marks: the same, from the inside.
  if (inner.length >= 2 * n && inner.startsWith(marker) && inner.endsWith(marker) && (marker !== "*" || !inner.startsWith("**") || inner.startsWith("***"))) {
    const bare = inner.slice(n, inner.length - n);
    return { text: text.slice(0, start) + bare + text.slice(end), selection: { start, end: start + bare.length } };
  }
  if (marker === "`" && inner.includes("`")) {
    // A code span holding a backtick needs a longer fence, padded so the inner one is not read as part of it.
    const fence = "``";
    const out = `${fence} ${inner} ${fence}`;
    return { text: text.slice(0, start) + out + text.slice(end), selection: { start: start + 3, end: start + 3 + inner.length } };
  }
  return { text: text.slice(0, start) + marker + inner + marker + text.slice(end), selection: { start: start + n, end: end + n } };
}

const looksLikeUrl = (s: string): boolean => /^(https?:\/\/|mailto:|www\.)\S+$/i.test(s.trim());

function link(text: string, sel: FormatRange): FormatResult {
  const inner = text.slice(sel.start, sel.end);
  const before = text.slice(0, sel.start);
  const after = text.slice(sel.end);
  if (looksLikeUrl(inner)) {
    // A URL selected: it becomes the address, and the caret waits for the words to show.
    const url = inner.trim();
    return { text: `${before}[](${url})${after}`, selection: { start: before.length + 1, end: before.length + 1 } };
  }
  const words = inner || "text";
  const url = "https://";
  const out = `[${words}](${url})`;
  // The address is selected, to type over; with nothing selected the words are, first.
  const at = inner ? before.length + words.length + 3 : before.length + 1;
  const len = inner ? url.length : words.length;
  return { text: before + out + after, selection: { start: at, end: at + len } };
}

const LIST_PREFIX = /^(\s*)(?:[-*+] \[[ xX]\] |[-*+] |\d{1,9}[.)] |> ?)/;

function linePrefix(id: FormatId, index: number): string {
  switch (id) {
    case "bulletList":
      return "- ";
    case "orderedList":
      return `${index + 1}. `;
    case "taskList":
      return "- [ ] ";
    default:
      return "> ";
  }
}

function hasPrefix(id: FormatId, line: string): boolean {
  const body = line.replace(/^\s*/, "");
  switch (id) {
    case "bulletList":
      return /^[-*+] (?!\[[ xX]\] )/.test(body);
    case "orderedList":
      return /^\d{1,9}[.)] /.test(body);
    case "taskList":
      return /^[-*+] \[[ xX]\] /.test(body);
    default:
      return /^>/.test(body);
  }
}

/** The whole lines a selection touches, as offsets: from the start of its first line to the end of its last. */
function lineSpan(text: string, sel: FormatRange): FormatRange {
  const start = text.lastIndexOf("\n", sel.start - 1) + 1;
  let end = text.indexOf("\n", sel.end > sel.start && text[sel.end - 1] === "\n" ? sel.end - 1 : sel.end);
  if (end === -1) end = text.length;
  return { start, end };
}

function lines(text: string, sel: FormatRange, id: FormatId): FormatResult {
  const span = lineSpan(text, sel);
  const block = text.slice(span.start, span.end).split("\n");
  // Every line already this kind: the bar takes it off. Otherwise each line becomes it (another list's marker replaced, not stacked).
  const off = block.filter((l) => l.trim()).every((l) => hasPrefix(id, l)) && block.some((l) => l.trim());
  let n = 0;
  const out = block.map((line) => {
    if (!line.trim() && block.length > 1) return line;
    const m = LIST_PREFIX.exec(line);
    const indent = m ? m[1] : /^\s*/.exec(line)?.[0] ?? "";
    const body = m ? line.slice(m[0].length) : line.slice(indent.length);
    return off ? indent + body : indent + linePrefix(id, n++) + body;
  });
  const joined = out.join("\n");
  const result = text.slice(0, span.start) + joined + text.slice(span.end);
  if (sel.start === sel.end) {
    // A caret stays with the words it was in, moved by what was added or taken in front of its line.
    const delta = out[0].length - block[0].length;
    const at = Math.max(span.start, sel.start + delta);
    return { text: result, selection: { start: at, end: at } };
  }
  return { text: result, selection: { start: span.start, end: span.start + joined.length } };
}

function codeBlock(text: string, sel: FormatRange): FormatResult {
  const span = sel.start === sel.end ? { start: sel.start, end: sel.end } : lineSpan(text, sel);
  const inner = text.slice(span.start, span.end);
  const before = text.slice(0, span.start);
  const after = text.slice(span.end);
  // The fence goes on lines of its own.
  const lead = before === "" || before.endsWith("\n") ? "" : "\n";
  const trail = after === "" || after.startsWith("\n") ? "" : "\n";
  const out = `${lead}\`\`\`\n${inner}\n\`\`\`${trail}`;
  const at = before.length + lead.length + 4;
  return { text: before + out + after, selection: { start: at, end: at + inner.length } };
}

/** The format a key press asks for: the shortcuts FORMATS lists (Mod is Ctrl, or Cmd on a Mac). Matched on the physical key for digits and
 *  letters, so Mod+Shift+8 is a bulleted list whatever character the layout puts on that key. Link has none: Mod+K is the app's search. */
export function formatForKey(k: { key: string; code: string; mod: boolean; shift: boolean; alt: boolean }): FormatId | null {
  if (!k.mod) return null;
  const c = k.code.replace(/^(Key|Digit)/, "").toUpperCase() || k.key.toUpperCase();
  const combo = `${k.shift ? "Shift+" : ""}${k.alt ? "Alt+" : ""}${c}`;
  const def = FORMATS.find((f) => f.shortcut && f.shortcut.replace(/^Mod\+/, "") === combo);
  return def ? def.id : null;
}

/** `id` applied to `text` at `selection`: the new text, and what to select in it (the formatted words, or the caret inside an empty pair). */
export function applyFormat(text: string, selection: FormatRange, id: FormatId): FormatResult {
  const sel = { start: Math.max(0, Math.min(selection.start, selection.end, text.length)), end: Math.min(text.length, Math.max(selection.start, selection.end, 0)) };
  const marker = WRAP[id];
  if (marker) return wrapInline(text, sel, marker);
  if (id === "link") return link(text, sel);
  if (id === "codeBlock") return codeBlock(text, sel);
  return lines(text, sel, id);
}
