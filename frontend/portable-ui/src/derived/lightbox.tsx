// Lightbox: files seen large, one at a time, over the page: a picture (click or Z for its actual
// size), a video or a recording that plays, a PDF in a frame, Markdown formatted with its pictures, a CSV or
// TSV as a table, JSON laid out, code and text with line numbers (FileView; Markdown and CSV switch to their
// source, and any of them can be copied), anything else as a card with Download.
// ← → (or the buttons) move through them, the header says which of how many and its name, Download
// saves it, Escape closes. One still uploading says so and offers no download. AttachmentGallery: a
// message's files as a grid of tiles (pictures as thumbnails, the rest as cards); a tile opens the
// Lightbox on it.
//
//   <AttachmentGallery items={message.files} />
import * as React from 'react';
import { Braces, Check, ChevronLeft, ChevronRight, Copy, Download, FileCode, FileText, Film, Image as ImageIcon, Maximize2, Minimize2, Music, Sheet } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from '../base/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../base/dialog';
import { ImageFrame } from './image-frame';
import { Spinner } from './spinner';
import { FilePeek, FileView, hasSourceView, textKindOf, type TextKind } from './file-view';

export type LightboxKind = 'image' | 'video' | 'audio' | 'pdf' | TextKind | 'file';

export interface LightboxItem {
  /** Missing while it is still uploading. */
  url?: string;
  name: string;
  kind?: string;
  caption?: string;
  /** Bytes. */
  size?: number;
  /** The file itself, when it is in the page already (just attached, or made here): a text kind is read from it,
   *  not fetched, so a page whose policy allows no blob: fetches still shows it. */
  file?: Blob;
}

const KINDS: readonly LightboxKind[] = ['image', 'video', 'audio', 'pdf', 'markdown', 'csv', 'json', 'code', 'text'];
const BY_EXT: Record<string, LightboxKind> = { png: 'image', jpg: 'image', jpeg: 'image', gif: 'image', webp: 'image', avif: 'image', svg: 'image', bmp: 'image',
  mp4: 'video', webm: 'video', mov: 'video', m4v: 'video', mp3: 'audio', wav: 'audio', ogg: 'audio', m4a: 'audio', flac: 'audio', pdf: 'pdf' };
/** What a file is: its `kind` when it is one the Lightbox knows, otherwise what its name says. */
export const kindOf = (item: LightboxItem): LightboxKind => {
  if (KINDS.includes(item.kind as LightboxKind)) return item.kind as LightboxKind;
  return BY_EXT[/\.([a-z0-9]+)$/i.exec(item.name)?.[1]?.toLowerCase() ?? ''] ?? textKindOf(item.name) ?? 'file';
};
const isText = (k: LightboxKind): k is TextKind => k === 'markdown' || k === 'csv' || k === 'json' || k === 'code' || k === 'text';
/** The word for a kind on a tile. */
export const KIND_WORD: Record<LightboxKind, string> = { image: 'Image', video: 'Video', audio: 'Audio', pdf: 'PDF', markdown: 'Markdown', csv: 'Table', json: 'JSON', code: 'Code', text: 'Text', file: 'File' };

/** A size in the units people read: 840 KB, 12.4 MB. */
export function fileSize(bytes: number | undefined): string {
  if (bytes === undefined) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  let n = bytes, u = 0;
  while (n >= 1000 && u < units.length - 1) { n /= 1000; u++; }
  return `${u === 0 ? n : n >= 100 ? Math.round(n) : n.toFixed(1)} ${units[u]}`;
}

export interface LightboxProps {
  items: readonly LightboxItem[];
  /** The one shown; null: closed. */
  index: number | null;
  onIndexChange(index: number | null): void;
}

function Shown({ item, zoomed, onZoom, view, onText }: { item: LightboxItem; zoomed: boolean; onZoom(z: boolean): void; view: 'formatted' | 'source'; onText(t: string): void }) {
  const kind = kindOf(item);
  if (!item.url) return <div className="grid place-items-center gap-2 text-sm text-muted-foreground"><Spinner size={20} />Still uploading…</div>;
  if (kind === 'image') return <ImageFrame src={item.url} alt={item.caption ?? item.name} zoomable zoomed={zoomed} onZoomChange={onZoom} checker className="size-full border-0 bg-transparent" />;
  if (kind === 'video') return <video src={item.url} controls className="max-h-full max-w-full rounded-md" aria-label={`Video: ${item.name}`} />;
  if (kind === 'audio') return <div className="grid w-full max-w-md justify-items-center gap-3"><Music aria-hidden className="size-10 text-muted-foreground" /><audio src={item.url} controls className="w-full" aria-label={`Audio: ${item.name}`} /></div>;
  if (kind === 'pdf') return <iframe src={item.url} title={item.name} className="size-full rounded-md border bg-paper" />;
  if (isText(kind)) return <FileView key={item.url} url={item.url} file={item.file} name={item.name} kind={kind} size={item.size} view={view} onText={onText} />;
  return (
    <div className="grid justify-items-center gap-3 rounded-xl border bg-card p-8 text-center">
      <FileText aria-hidden className="size-10 text-muted-foreground" />
      <div className="grid gap-0.5"><span className="text-sm font-medium">{item.name}</span>{item.size !== undefined && <span className="text-xs text-muted-foreground">{fileSize(item.size)}</span>}</div>
      <Button asChild size="sm"><a href={item.url} download={item.name}><Download />Download</a></Button>
    </div>
  );
}

function Lightbox({ items, index, onIndexChange }: LightboxProps) {
  const [zoomed, setZoomed] = React.useState(false);
  const [view, setView] = React.useState<'formatted' | 'source'>('formatted');
  const [text, setText] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  React.useEffect(() => { setZoomed(false); setView('formatted'); setText(null); setCopied(false); }, [index]);
  const copy = () => { if (text === null) return; void navigator.clipboard?.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); };
  const item = index === null ? undefined : items[index];
  const go = (by: number) => { if (index !== null && items.length > 1) onIndexChange((index + by + items.length) % items.length); };
  return (
    <Dialog open={index !== null && !!item} onOpenChange={(o) => { if (!o) onIndexChange(null); }}>
      <DialogContent showCloseButton fullOnPhone aria-describedby={undefined}
        className="flex h-[min(90dvh,60rem)] w-[min(96vw,80rem)] max-w-none flex-col gap-0 p-0 sm:max-w-none"
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
          else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
          else if ((e.key === 'z' || e.key === 'Z') && item && kindOf(item) === 'image') setZoomed((z) => !z);
        }}>
        {item && (
          <>
            <div className="flex min-h-12 items-center gap-2 border-b py-2 ps-4 pe-12">
              <DialogTitle className="min-w-0 truncate text-sm font-medium">{item.name}</DialogTitle>
              {items.length > 1 && <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{index! + 1} of {items.length}</span>}
              <div className="ms-auto flex shrink-0 items-center gap-1">
                {kindOf(item) === 'image' && item.url && <Button variant="ghost" size="icon-sm" aria-label={zoomed ? 'Fit to the window' : 'Actual size'} aria-pressed={zoomed} onClick={() => setZoomed(!zoomed)}>{zoomed ? <Minimize2 /> : <Maximize2 />}</Button>}
                {(() => { const k = kindOf(item); return isText(k) && hasSourceView(k) && item.url; })() && (
                  <Button variant="ghost" size="xs" aria-pressed={view === 'source'} onClick={() => setView(view === 'source' ? 'formatted' : 'source')}>
                    {view === 'source' ? <><FileText />Formatted</> : <><FileCode />Source</>}
                  </Button>
                )}
                {isText(kindOf(item)) && text !== null && <Button variant="ghost" size="icon-sm" aria-label={copied ? 'Copied' : 'Copy the text'} onClick={copy}>{copied ? <Check /> : <Copy />}</Button>}
                {item.url && <Button asChild variant="ghost" size="icon-sm"><a href={item.url} download={item.name} aria-label="Download"><Download /></a></Button>}
              </div>
            </div>
            <div className="relative grid min-h-0 flex-1 place-items-center bg-muted p-4">
              <Shown item={item} zoomed={zoomed} onZoom={setZoomed} view={view} onText={setText} />
              {items.length > 1 && (
                <>
                  <Button variant="outline" size="icon" aria-label="Previous" onClick={() => go(-1)} className="absolute top-1/2 left-3 -translate-y-1/2 rounded-full bg-card shadow-sm"><ChevronLeft /></Button>
                  <Button variant="outline" size="icon" aria-label="Next" onClick={() => go(1)} className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full bg-card shadow-sm"><ChevronRight /></Button>
                </>
              )}
            </div>
            {item.caption && <DialogDescription className="border-t px-4 py-2.5 text-sm">{item.caption}</DialogDescription>}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

const ICON: Record<LightboxKind, React.ReactElement> = { image: <ImageIcon />, video: <Film />, audio: <Music />, pdf: <FileText />, markdown: <FileText />, csv: <Sheet />, json: <Braces />, code: <FileCode />, text: <FileText />, file: <FileText /> };

export interface AttachmentGalleryProps extends React.ComponentProps<'ul'> {
  items: readonly LightboxItem[];
}

function AttachmentGallery({ items, className, ...props }: AttachmentGalleryProps) {
  const [open, setOpen] = React.useState<number | null>(null);
  return (
    <>
      <ul data-slot="attachment-gallery" aria-label="Attachments" className={cn('grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2', className)} {...props}>
        {items.map((it, i) => {
          const kind = kindOf(it);
          return (
            <li key={`${it.name}-${i}`}>
              <button type="button" onClick={() => setOpen(i)} aria-label={`Open ${it.name}`}
                className="group/tile grid w-full overflow-hidden rounded-lg border bg-card text-start outline-none ui-focus hover:border-input">
                {kind === 'image' && it.url
                  ? <ImageFrame src={it.url} alt="" fit="cover" className="aspect-[4/3] w-full rounded-none border-0" />
                  : isText(kind) && it.url
                    ? <FilePeek url={it.url} file={it.file} name={it.name} kind={kind} size={it.size} className="aspect-[4/3] w-full border-b"
                        fallback={<span className="grid aspect-[4/3] place-items-center bg-muted text-muted-foreground [&_svg]:size-6">{ICON[kind]}</span>} />
                    : <span className="grid aspect-[4/3] place-items-center bg-muted text-muted-foreground [&_svg]:size-6">{it.url ? ICON[kind] : <Spinner size={18} />}</span>}
                <span className="grid gap-px px-2.5 py-1.5">
                  <span className="truncate text-xs font-medium">{it.name}</span>
                  <span className="text-[11px] text-muted-foreground">{it.url ? `${KIND_WORD[kind]}${it.size !== undefined ? ` · ${fileSize(it.size)}` : ''}` : 'Uploading…'}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <Lightbox items={items} index={open} onIndexChange={setOpen} />
    </>
  );
}

export { Lightbox, AttachmentGallery };
