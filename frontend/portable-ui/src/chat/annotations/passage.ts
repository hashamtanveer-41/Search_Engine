// Carried over from the app's kit as it is (components/MessageList/passage.web.ts).
// Forked because a passage is the DOM's (text nodes, `Range`). Native has no selection inside a message, so nothing there asks for one.
/** A passage as offsets into a message's text, with the text it had there. */
export interface QuoteRange { start: number; end: number; text: string }

/** Where a passage is: its text, and the part of each text node that is in it. */
export interface Passage { text: string; parts: Range[] }

/** The message's own text nodes. Not the pins beside its blocks, nor the list markers: neither is in what a reader selects, and a pin that comes must not move what comes after it. */
function* textNodes(root: Element): Generator<Text> {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, (node) => {
    if (node instanceof Element) return node.matches('[data-quote-pin], [aria-hidden="true"]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
    return NodeFilter.FILTER_ACCEPT;
  });
  for (let node = walker.nextNode(); node; node = walker.nextNode()) yield node as Text;
}

/** A selected range as offsets into the message's text, without the whitespace a drag or a triple click picks up at either end. Null when no text is in it. */
export function rangeIn(root: Element, selected: Range): QuoteRange | null {
  let at = 0;
  let start = -1;
  let text = "";
  for (const node of textNodes(root)) {
    const length = node.data.length;
    if (selected.intersectsNode(node)) {
      const from = node === selected.startContainer ? selected.startOffset : 0;
      const to = node === selected.endContainer ? selected.endOffset : length;
      if (to > from) {
        if (start < 0) start = at + from;
        text += node.data.slice(from, to);
      }
    }
    at += length;
  }
  if (start < 0 || !text.trim()) return null;
  const lead = text.length - text.trimStart().length;
  const trimmed = text.trim();
  return { start: start + lead, end: start + lead + trimmed.length, text: trimmed };
}

function partsOf(root: Element, start: number, end: number): Passage | null {
  const parts: Range[] = [];
  let at = 0;
  let text = "";
  for (const node of textNodes(root)) {
    const from = Math.max(start, at) - at;
    const to = Math.min(end, at + node.data.length) - at;
    if (to > from) {
      const part = document.createRange();
      part.setStart(node, from);
      part.setEnd(node, to);
      parts.push(part);
      text += node.data.slice(from, to);
    }
    at += node.data.length;
    if (at >= end) return parts.length > 0 ? { text, parts } : null;
  }
  return null;
}

/** The passage at a place, or null when the message was edited and no longer reads so there. */
export function passageAt(root: Element, range: QuoteRange): Passage | null {
  const found = partsOf(root, range.start, range.end);
  return found && found.text === range.text ? found : null;
}

/** The first place the message reads as `quoted`, spacing aside: a selection's text has the line breaks between blocks, which the text nodes have not. */
export function passageOf(root: Element, quoted: string): Passage | null {
  const wanted = quoted.replace(/\s+/g, "");
  if (!wanted) return null;
  let bare = "";
  const offsets: number[] = [];
  let at = 0;
  for (const node of textNodes(root)) {
    for (let i = 0; i < node.data.length; i += 1) {
      if (/\s/.test(node.data[i])) continue;
      bare += node.data[i];
      offsets.push(at + i);
    }
    at += node.data.length;
  }
  const found = bare.indexOf(wanted);
  return found < 0 ? null : partsOf(root, offsets[found], offsets[found + wanted.length - 1] + 1);
}
