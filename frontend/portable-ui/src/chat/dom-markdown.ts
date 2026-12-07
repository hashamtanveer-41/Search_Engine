// The way back from the composer's formatted view: its DOM written out as the Markdown the kit's Markdown
// widget reads (paragraphs, headings, bold, italics, struck words, code, links, lists with tasks, quotes,
// code blocks, rules). What a person types there is the browser's own markup (b, i, strike, div, br), so
// both spellings are read. Decorations (an icon in a link, a pin) are aria-hidden and left out.

const inlineOf = (node: Node): string => {
  if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? '').replace(/ /g, ' ');
  if (!(node instanceof HTMLElement)) return '';
  // Decorations and words only for screen readers (a link's "opens in a new tab") are not the message's.
  if (node.getAttribute('aria-hidden') === 'true' || node.tagName === 'svg' || node.classList.contains('sr-only')) return '';
  const inner = () => Array.from(node.childNodes).map(inlineOf).join('');
  const wrap = (mark: string) => {
    const text = inner();
    // Marks hug the words: "** bold**" is not bold, so the spaces go outside.
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(text)!;
    return m[2] ? `${m[1]}${mark}${m[2]}${mark}${m[3]}` : text;
  };
  switch (node.tagName) {
    case 'STRONG': case 'B': return wrap('**');
    case 'EM': case 'I': return wrap('*');
    case 'S': case 'DEL': case 'STRIKE': return wrap('~~');
    case 'CODE': return `\`${node.textContent ?? ''}\``;
    case 'A': { const href = node.getAttribute('href') ?? ''; const text = inner(); return href && href !== text ? `[${text}](${href})` : text; }
    case 'BR': return '\n';
    case 'INPUT': return '';
    default: return inner();
  }
};

const BLOCKS = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'BLOCKQUOTE', 'PRE', 'HR', 'TABLE']);

function listOf(list: HTMLElement, depth: number): string[] {
  const ordered = list.tagName === 'OL';
  const lines: string[] = [];
  let n = 1;
  for (const li of Array.from(list.children)) {
    if (li.tagName !== 'LI') continue;
    const box = li.querySelector<HTMLInputElement>(':scope > input[type=checkbox]');
    const own = Array.from(li.childNodes).filter((c) => !(c instanceof HTMLElement && (c.tagName === 'UL' || c.tagName === 'OL')));
    const text = own.map(inlineOf).join('').replace(/\n+/g, ' ').trim();
    const marker = ordered ? `${n++}.` : '-';
    lines.push(`${'  '.repeat(depth)}${marker} ${box ? (box.checked ? '[x] ' : '[ ] ') : ''}${text}`);
    for (const sub of Array.from(li.children)) if (sub.tagName === 'UL' || sub.tagName === 'OL') lines.push(...listOf(sub as HTMLElement, depth + 1));
  }
  return lines;
}

function blockOf(el: HTMLElement): string {
  switch (el.tagName) {
    case 'H1': case 'H2': case 'H3': case 'H4': case 'H5': case 'H6': return `${'#'.repeat(Number(el.tagName[1]))} ${inlineOf(el).trim()}`;
    case 'UL': case 'OL': return listOf(el, 0).join('\n');
    case 'BLOCKQUOTE': return blocksOf(el).split('\n').map((l) => `> ${l}`.trimEnd()).join('\n');
    case 'PRE': return `\`\`\`${el.dataset.lang ?? ''}\n${(el.textContent ?? '').replace(/\n$/, '')}\n\`\`\``;
    case 'HR': return '---';
    case 'TABLE': {
      const rows = Array.from(el.querySelectorAll('tr')).map((tr) => Array.from(tr.children).map((c) => inlineOf(c).trim().replace(/\|/g, '\\|')));
      if (rows.length === 0) return '';
      return [rows[0], rows[0].map(() => '---'), ...rows.slice(1)].map((r) => `| ${r.join(' | ')} |`).join('\n');
    }
    default: {
      // A paragraph, or the browser's own block for a new line (a div): its inline Markdown, and blocks inside it in turn.
      if (Array.from(el.children).some((c) => BLOCKS.has(c.tagName))) return blocksOf(el);
      return inlineOf(el).replace(/\n$/, '');
    }
  }
}

/** Where each top-level block went in the Markdown: the nodes it came from and its span in the text. */
export interface BlockSpan { nodes: Node[]; start: number; end: number }

/** A container's children as Markdown blocks, a blank line between them, with where each went. Loose text and inline marks between blocks make a paragraph of their own. */
export function markdownBlocks(root: HTMLElement): { text: string; spans: BlockSpan[] } {
  const parts: { md: string; nodes: Node[] }[] = [];
  let run = '';
  let runNodes: Node[] = [];
  const flush = () => { if (run.trim()) parts.push({ md: run.replace(/\n$/, ''), nodes: runNodes }); run = ''; runNodes = []; };
  for (const child of Array.from(root.childNodes)) {
    if (child instanceof HTMLElement && BLOCKS.has(child.tagName)) {
      flush();
      const md = blockOf(child);
      // An empty line the person made (an empty div) stays a blank line.
      if (md.trim() || child.tagName === 'DIV') parts.push({ md, nodes: [child] });
    } else { run += inlineOf(child); runNodes.push(child); }
  }
  flush();
  let text = '';
  const spans: BlockSpan[] = [];
  parts.forEach((p, i) => {
    if (i > 0) text += '\n\n';
    spans.push({ nodes: p.nodes, start: text.length, end: text.length + p.md.length });
    text += p.md;
  });
  return { text, spans };
}

export const blocksOf = (root: HTMLElement): string => markdownBlocks(root).text.replace(/\n{3,}/g, '\n\n').trim();

/** The element whose children are the formatted view's blocks. */
export const blockRoot = (root: HTMLElement): HTMLElement => root.querySelector<HTMLElement>('[data-slot=markdown]') ?? root;

/** The formatted view's contents as Markdown. */
export const domToMarkdown = (root: HTMLElement): string => blocksOf(blockRoot(root));
