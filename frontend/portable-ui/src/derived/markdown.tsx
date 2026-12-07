// Markdown: text people wrote (a chat message, a comment, a doc page) drawn with the kit's own type:
// paragraphs, headings, lists (nested, numbered, with tasks), quotes, code (inline and fenced), tables,
// rules, links, bold, italics and struck words. It is safe: HTML in the text is shown as text and only
// http, https, mailto and in-app links are links. `variant` sets the scale: `chat` and `comment` keep
// headings small, `doc` gives them their full size. `mark` marks the words a filter found in its plain text.
// A list item goes on over a blank line while the next line is indented under it: a paragraph of its own.
//
//   <Markdown source={message.text} variant="chat" />
import * as React from 'react';
import { cn } from '../lib/utils';
import { Code } from './code';
import { Link } from './link';
import { TextHighlight } from './text-highlight';

export type MarkdownVariant = 'chat' | 'comment' | 'doc';

export interface MarkdownProps extends React.ComponentProps<'div'> {
  source: string;
  variant?: MarkdownVariant;
  /** Draws a link in place of the kit's Link (an app whose links open panes). */
  renderLink?(href: string, children: React.ReactNode): React.ReactNode;
  /** Where a picture's address points: a relative one against the file it is in (a Markdown attachment). Null: drawn
   *  as its alt text. Without it, only http(s) and site-relative addresses are drawn. */
  resolveImage?(src: string): string | null;
  /** Draws a secret's name (The app's chat): a `[🔒 NAME]` marker (`marked`), or a code span that may be one. Null: drawn as it is. */
  renderSecret?(name: string, marked: boolean): React.ReactNode | null;
  /** The words a filter is looking for: marked where they are in the text (not inside code or a link's address). */
  mark?: string;
}

/** A picture's address as drawn without a resolver: http(s) or one on this site; anything else (javascript:, data:) is not. */
const safeImage = (src: string) => /^(https?:\/\/|\/(?!\/))/i.test(src.trim()) ? src.trim() : null;

/** Only these lead somewhere: anything else (javascript:, data:) is drawn as text. */
export const safeHref = (href: string) => /^(https?:|mailto:|\/|#|\.{0,2}\/)/i.test(href.trim()) ? href.trim() : null;

type Inline = (text: string, key: string) => React.ReactNode[];

const inline = (renderLink?: MarkdownProps['renderLink'], resolveImage: MarkdownProps['resolveImage'] = safeImage, renderSecret?: MarkdownProps['renderSecret'], mark?: string): Inline => function walk(text, key) {
  const out: React.ReactNode[] = [];
  // Marked, plain text is drawn with its matches marked (a paragraph's line breaks are then spaces).
  const plain = (t: string, k: string): React.ReactNode => (mark?.trim() ? <TextHighlight key={k} text={t.replace(/\s*\n\s*/g, ' ')} query={mark} /> : t);
  // code, link, autolink, bold, italic, strike, picture: the first that starts earliest wins (a picture's `!` is before its `[`).
  const re = /(`+)([^`]+?)\1|\[([^\]]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"])|\*\*([^*]+?)\*\*|__([^_]+?)__|(?<![\w*])\*([^*\s][^*]*?)\*(?!\w)|(?<![\w_])_([^_\s][^_]*?)_(?!\w)|~~([^~]+?)~~|!\[([^\]]*)\]\(([^)\s]+)\)|\[🔒 ?([A-Z_][A-Z0-9_]{0,127})\]/g;
  let at = 0, m: RegExpExecArray | null, n = 0;
  while ((m = re.exec(text))) {
    if (m.index > at) out.push(plain(text.slice(at, m.index), `${key}-t${m.index}`));
    const k = `${key}-${n++}`;
    if (m[2] !== undefined) { const s = renderSecret?.(m[2], false); out.push(s != null ? <React.Fragment key={k}>{s}</React.Fragment> : <Code key={k}>{m[2]}</Code>); }
    else if (m[13] !== undefined) out.push(<React.Fragment key={k}>{renderSecret?.(m[13], true) ?? m[0]}</React.Fragment>);
    else if (m[3] !== undefined) {
      const href = safeHref(m[4]);
      const kids = walk(m[3], k);
      out.push(href ? <React.Fragment key={k}>{renderLink ? renderLink(href, kids) : <Link href={href}>{kids}</Link>}</React.Fragment> : <React.Fragment key={k}>{m[0]}</React.Fragment>);
    } else if (m[5] !== undefined) out.push(<React.Fragment key={k}>{renderLink ? renderLink(m[5], m[5]) : <Link href={m[5]}>{m[5]}</Link>}</React.Fragment>);
    else if (m[6] !== undefined || m[7] !== undefined) out.push(<strong key={k} className="font-semibold">{walk(m[6] ?? m[7], k)}</strong>);
    else if (m[8] !== undefined || m[9] !== undefined) out.push(<em key={k}>{walk(m[8] ?? m[9], k)}</em>);
    else if (m[10] !== undefined) out.push(<s key={k} className="text-muted-foreground">{walk(m[10], k)}</s>);
    else if (m[12] !== undefined) {
      const src = resolveImage(m[12]);
      out.push(src
        ? <img key={k} src={src} alt={m[11]} title={m[11] || undefined} loading="lazy" data-slot="markdown-image" className="my-1 inline-block max-h-[28rem] max-w-full rounded-md border bg-muted align-middle" />
        : <React.Fragment key={k}>{m[11] || m[0]}</React.Fragment>);
    }
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(plain(text.slice(at), `${key}-t${at}`));
  return out;
};

interface ListItem { indent: number; ordered: boolean; text: string; task?: boolean }

function Markdown({ source, variant = 'chat', renderLink, resolveImage, renderSecret, mark, className, ...props }: MarkdownProps) {
  const ink = inline(renderLink, resolveImage, renderSecret, mark);
  const blocks: React.ReactNode[] = [];
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const doc = variant === 'doc';
  const H = ['', doc ? 'text-2xl font-semibold tracking-tight' : 'text-base font-semibold', doc ? 'text-xl font-semibold' : 'text-[15px] font-semibold', doc ? 'text-lg font-semibold' : 'text-sm font-semibold', 'text-sm font-semibold', 'text-sm font-semibold', 'text-sm font-semibold'];
  let i = 0;
  const para: string[] = [];
  // A paragraph keeps its line breaks (a chat message is written line by line).
  const breaks = (nodes: React.ReactNode[]): React.ReactNode[] => nodes.flatMap((n, j): React.ReactNode[] =>
    typeof n === 'string' ? n.split('\n').flatMap((t, q, all) => (q < all.length - 1 ? [t, <br key={`b${j}-${q}`} />] : [t])) : [n]);
  const flush = () => { if (para.length) { blocks.push(<p key={`p${i}-${blocks.length}`}>{breaks(ink(para.join('\n'), `p${blocks.length}`))}</p>); para.length = 0; } };
  while (i < lines.length) {
    const line = lines[i];
    const fence = /^(\s*)(```|~~~)\s*([\w+-]*)/.exec(line);
    if (fence) {
      flush();
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trimStart().startsWith(fence[2])) body.push(lines[i++]);
      i++;
      blocks.push(<pre key={`c${i}`} data-lang={fence[3] || undefined} className="overflow-x-auto rounded-lg border bg-muted px-3 py-2 font-mono text-[12.5px] leading-5"><code>{body.join('\n')}</code></pre>);
      continue;
    }
    const h = /^(#{1,6})\s+(.*?)\s*#*$/.exec(line);
    if (h) { flush(); const L = `h${Math.min(6, h[1].length + (doc ? 0 : 1))}` as 'h2'; blocks.push(<L key={`h${i}`} className={cn(H[h[1].length], 'mt-1')}>{ink(h[2], `h${i}`)}</L>); i++; continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { flush(); blocks.push(<hr key={`r${i}`} className="border-border" />); i++; continue; }
    if (/^\s*>/.test(line)) {
      flush();
      const body: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) body.push(lines[i++].replace(/^\s*>\s?/, ''));
      blocks.push(<blockquote key={`q${i}`} className="border-s-2 ps-3 text-muted-foreground"><Markdown source={body.join('\n')} variant={variant} renderLink={renderLink} mark={mark} /></blockquote>);
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line) && /^\s*\|?(\s*:?-+:?\s*\|)+\s*(:?-+:?\s*)?$/.test(lines[i + 1] ?? '')) {
      flush();
      const cells = (l: string) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = cells(line);
      const align = cells(lines[i + 1]).map((c) => (c.endsWith(':') ? (c.startsWith(':') ? 'center' : 'right') : 'left') as 'left');
      i += 2;
      const body: string[][] = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) body.push(cells(lines[i++]));
      blocks.push(
        <div key={`t${i}`} className="overflow-x-auto rounded-lg border">
          <table className="w-full border-collapse text-sm">
            <thead className="bg-muted"><tr>{head.map((c, j) => <th key={j} style={{ textAlign: align[j] }} className="border-b px-3 py-1.5 font-medium">{ink(c, `th${j}`)}</th>)}</tr></thead>
            <tbody>{body.map((r, q) => <tr key={q} className="border-b last:border-0">{head.map((_, j) => <td key={j} style={{ textAlign: align[j] }} className="px-3 py-1.5">{ink(r[j] ?? '', `td${q}-${j}`)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
      continue;
    }
    if (/^\s*([-*+]|\d+[.)])\s+/.test(line)) {
      flush();
      const items: ListItem[] = [];
      while (i < lines.length && (/^\s*([-*+]|\d+[.)])\s+/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length)
        || (!lines[i].trim() && items.length && /^\s{2,}\S/.test(lines[i + 1] ?? '')))) {
        // a blank line with an indented one after it: the item's next paragraph
        if (!lines[i].trim()) { items[items.length - 1].text += '\n\n'; i++; continue; }
        const m = /^(\s*)([-*+]|\d+[.)])\s+(\[([ xX])\]\s+)?(.*)$/.exec(lines[i]);
        if (m) items.push({ indent: m[1].length, ordered: /\d/.test(m[2]), text: m[5], task: m[4] === undefined ? undefined : m[4] !== ' ' });
        else items[items.length - 1].text += `\n${lines[i].trim()}`;
        i++;
      }
      blocks.push(<React.Fragment key={`l${i}`}>{list(items, 0, ink, `l${i}`)}</React.Fragment>);
      continue;
    }
    if (!line.trim()) { flush(); i++; continue; }
    para.push(line);
    i++;
  }
  flush();
  return (
    <div data-slot="markdown" data-variant={variant} className={cn('grid gap-2.5 text-sm leading-relaxed break-words [&_li>p]:inline', doc && 'gap-3 text-[15px]', className)} {...props}>
      {blocks}
    </div>
  );
}

/** Items at one indent as a list, deeper ones nested under the item before them. */
function list(items: ListItem[], from: number, ink: Inline, key: string): React.ReactNode {
  const base = items[from]?.indent ?? 0;
  const ordered = items[from]?.ordered;
  const out: React.ReactNode[] = [];
  let i = from;
  while (i < items.length && items[i].indent >= base) {
    if (items[i].indent > base) { i++; continue; }
    const it = items[i];
    let j = i + 1;
    while (j < items.length && items[j].indent > base) j++;
    out.push(
      <li key={`${key}-${i}`} className={cn(it.task !== undefined && 'flex list-none items-start gap-2 -ms-5')}>
        {it.task !== undefined && <input type="checkbox" checked={it.task} readOnly disabled aria-label={it.task ? 'Done' : 'Not done'} className="mt-1 size-3.5 accent-foreground" />}
        {it.text.split(/\n\n+/).map((t) => t.trim()).filter(Boolean).map((para, q) => (
          <span key={q} className={cn(it.task && 'text-muted-foreground line-through', q > 0 && 'mt-1.5 block')}>{ink(para, `${key}-${i}-${q}`)}</span>
        ))}
        {j > i + 1 && list(items, i + 1, ink, `${key}-${i}n`)}
      </li>,
    );
    i = j;
  }
  const L = ordered ? 'ol' : 'ul';
  return <L className={cn('grid gap-1 ps-5', ordered ? 'list-decimal' : 'list-disc', 'marker:text-muted-foreground')}>{out}</L>;
}

export { Markdown };
