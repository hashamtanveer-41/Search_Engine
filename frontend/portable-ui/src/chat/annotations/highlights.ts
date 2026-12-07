// Carried over from the app's kit as it is (components/MessageList/highlights.web.ts); the look is in styles.css (::highlight(db-annotation)).
// Forked because the colour of a passage is the browser's CSS Custom Highlight API: it paints ranges without touching the DOM React draws, and follows the text by itself.
// The look is in interactive.css (`::highlight(db-annotation)`). A browser without it shows the pins and no colour.
interface HighlightSet { add(range: Range): void; delete(range: Range): void; priority: number }
type Registry = Map<string, HighlightSet>;

/** One set a page, shared by every thread on it (two chats side by side): each adds its own ranges and takes only those away. */
function setNamed(name: string, priority: number): HighlightSet | null {
  const registry = (globalThis as { CSS?: { highlights?: Registry } }).CSS?.highlights;
  const Ctor = (globalThis as { Highlight?: new () => HighlightSet }).Highlight;
  if (!registry || !Ctor) return null;
  let set = registry.get(name);
  if (!set) {
    set = new Ctor();
    set.priority = priority;
    registry.set(name, set);
  }
  return set;
}

export interface PaintedPassage { parts: readonly Range[]; lit: boolean }

/** Marks the passages in the highlight colour, the lit ones stronger. Returns the undo. */
export function paintPassages(passages: readonly PaintedPassage[]): () => void {
  const done: [HighlightSet, Range][] = [];
  for (const { parts, lit } of passages) {
    const set = setNamed(lit ? "db-annotation-lit" : "db-annotation", lit ? 1 : 0);
    if (!set) continue;
    for (const part of parts) {
      set.add(part);
      done.push([set, part]);
    }
  }
  return () => { for (const [set, part] of done) set.delete(part); };
}
