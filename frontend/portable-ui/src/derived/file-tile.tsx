// FileTile: a file as a tile, to send or sent, one shape for every file: a square (a picture's is itself, any other file's its type's icon
// and its type on the muted ground), its name under it and, under that, its caption, or its type and size. The name is cut in
// its middle, never its end, so its extension stays ("release-no…tes.md"), and has a line of its own
// (30 Nov 2026: "almost none of the text is visible"). Uploading, a ring round the icon (over a
// picture, in its middle) fills as it goes, with the percentage in words; failed, `mark` sits in the square's middle.
// It holds no controls of its own: `corners` hang over the square's corners, `end` goes under the tile (The app's AttachmentTile adds
// remove, mark up and caption).
//
//   <FileTile name="release-notes.md" size={24_000} progress={40} end={<Button …><X /></Button>} />
import * as React from 'react';
import { File as FileIcon, FileArchive, FileCode, FileText, Film, Music, type LucideIcon } from 'lucide-react';
import { cn } from '../lib/utils';
import type { ColorIconName } from '../base/color-icon';
import { matchRanges } from './text-highlight';
import { fileSize } from './lightbox';

const KIND: readonly [RegExp, LucideIcon, string][] = [
  [/\.(md|markdown|txt|text|rtf|docx?|odt|log)$/i, FileText, 'Document'],
  [/\.pdf$/i, FileText, 'PDF'],
  [/\.(json|ya?ml|toml|ini|xml|html?|csv|tsv|[cm]?[jt]sx?|py|rs|go|rb|sh|css|sql)$/i, FileCode, 'Code'],
  [/\.(zip|tar|gz|tgz|7z|rar)$/i, FileArchive, 'Archive'],
  [/\.(mp4|mov|webm|mkv)$/i, Film, 'Video'],
  [/\.(mp3|wav|ogg|m4a|flac)$/i, Music, 'Audio'],
];

/** A file's colour icon (base/color-icon), from its name: a picture, a video, a sound, code, an archive, a document. */
export function fileColorIcon(name: string): ColorIconName {
  if (/\.(png|jpe?g|gif|webp|avif|svg|heic)$/i.test(name)) return 'picture';
  if (/\.(mp4|mov|webm|mkv)$/i.test(name)) return 'video';
  if (/\.(mp3|wav|ogg|m4a|flac)$/i.test(name)) return 'audio';
  if (/\.(json|ya?ml|toml|ini|xml|html?|csv|tsv|[cm]?[jt]sx?|py|rs|go|rb|sh|css|sql)$/i.test(name)) return 'code';
  if (/\.(zip|tar|gz|tgz|7z|rar)$/i.test(name)) return 'archive';
  if (/\.(md|markdown|txt|text|rtf|docx?|odt|log|pdf)$/i.test(name)) return 'document';
  return 'file';
}

/** A file's icon and the word for its type, from its name. */
export function fileKind(name: string): { icon: LucideIcon; label: string } {
  const hit = KIND.find(([re]) => re.test(name));
  const ext = /\.([a-z0-9]{1,6})$/i.exec(name)?.[1]?.toUpperCase();
  return hit ? { icon: hit[1], label: hit[2] === 'Document' || hit[2] === 'Code' ? (ext ?? hit[2]) : hit[2] } : { icon: FileIcon, label: ext ?? 'File' };
}

/** A name cut in its middle: the start shrinks, its last characters and the extension always show. With `query`, what a
 *  search matched is marked and never cut either: the parts around it shrink instead (30 Nov 2026). */
export function FileName({ name, query, className }: { name: string; query?: string; className?: string }) {
  const m = /^(.*?)(.{0,4}\.[a-z0-9]{1,6})$/i.exec(name);
  const tailAt = m && m[1] ? m[1].length : name.length;
  const marks = query ? matchRanges(name, query) : [];
  const cuts = [...new Set([0, tailAt, name.length, ...marks.flat()])].sort((x, y) => x - y);
  const parts = cuts.slice(0, -1).map((at, i) => ({ at, end: cuts[i + 1], hit: marks.some(([s, e]) => at >= s && at < e) })).filter((p) => p.end > p.at);
  return (
    <span data-slot="file-name" title={name} className={cn('flex min-w-0', className)}>
      {parts.map((p) => (p.hit
        ? <mark key={p.at} className="shrink-0 rounded-[2px] bg-warn-soft whitespace-pre text-foreground ring-1 ring-warn-line ring-inset">{name.slice(p.at, p.end)}</mark>
        : <span key={p.at} className={p.at >= tailAt ? 'shrink-0 whitespace-pre' : 'min-w-0 truncate whitespace-pre'}>{name.slice(p.at, p.end)}</span>))}
    </span>
  );
}

/** How far an upload is: a ring that fills, with nothing in words (the tile says the percentage). */
export function UploadRing({ value, size = 36, className }: { value: number; size?: number; className?: string }) {
  const r = size / 2 - 2;
  const around = 2 * Math.PI * r;
  return (
    <svg data-slot="progress-ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}
      className={cn('-rotate-90', className)}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={2.5} className="stroke-track" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={2.5} strokeLinecap="round" className="stroke-info transition-[stroke-dashoffset] duration-200"
        strokeDasharray={around} strokeDashoffset={around * (1 - Math.max(0, Math.min(100, value)) / 100)} />
    </svg>
  );
}

export interface FileTileProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  name: string;
  size?: number;
  /** A picture's preview: with it the tile is the picture. */
  previewUrl?: string;
  /** Drawn over the picture, fitted to it (its marks). */
  overlay?: React.ReactNode;
  /** Pressing the picture (open it, mark it up); `openLabel` names it. */
  onOpen?(): void;
  openLabel?: string;
  /** 0 to 100 while it uploads; leave it out once it is up. */
  progress?: number;
  /** It failed: why, in the meta line, and `mark` in the icon's place. */
  error?: string;
  mark?: React.ReactNode;
  /** A picture's caption, under its name. */
  caption?: string;
  /** Controls over the square's corners (positioned by the caller); `end`, anything under the tile. */
  corners?: React.ReactNode;
  end?: React.ReactNode;
}

function FileTile({ name, size, previewUrl, overlay, onOpen, openLabel, progress, error, mark, caption, corners, end, className, ...props }: FileTileProps) {
  const picture = previewUrl !== undefined;
  const uploading = progress !== undefined;
  const failed = error !== undefined;
  const kind = fileKind(name);
  const percent = uploading ? `${Math.round(progress)}%` : '';
  const meta = [kind.label, size !== undefined ? fileSize(size) : ''].filter(Boolean).join(' · ');

  // One tile for every file (2 Dec 2026: "all attachments uses one type of file only"): a square, the picture itself or the
  // file's icon and type on the muted ground, then its name, and under it the caption, the failure or the type and size.
  return (
    <div data-slot="file-tile" data-kind={picture ? 'picture' : 'file'} data-state={failed ? 'error' : uploading ? 'uploading' : undefined}
      className={cn('group/tile grid w-28 content-start gap-1.5', className)} {...props}>
      <div className={cn('relative aspect-square rounded-lg border bg-muted', failed && 'border-bad-line bg-bad-soft')}>
        <button type="button" disabled={!onOpen || uploading} onClick={onOpen} aria-label={openLabel ?? name}
          className="relative block size-full overflow-hidden rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-default">
          {picture
            ? <img src={previewUrl} alt="" draggable={false} className={cn('size-full object-cover', (uploading || failed) && 'opacity-50')} />
            : (
              <span data-slot="file-tile-icon" className={cn('grid size-full place-content-center justify-items-center gap-1 text-muted-foreground', (uploading || failed) && 'opacity-40')}>
                <kind.icon aria-hidden className="size-7" />
                <span className="text-[11px] font-semibold tracking-wide uppercase">{kind.label}</span>
              </span>
            )}
          {overlay}
        </button>
        {(uploading || failed) && (
          <span className="pointer-events-none absolute inset-0 grid place-items-center">
            {failed ? <span className="pointer-events-auto">{mark}</span> : (
              <span className="relative grid place-items-center rounded-full bg-background backdrop-blur-sm">
                <UploadRing value={progress!} size={40} />
                <span className="absolute text-[10px] font-semibold tabular-nums">{percent}</span>
              </span>
            )}
          </span>
        )}
        {corners}
      </div>
      <span className="grid min-w-0 gap-0.5 text-xs leading-tight">
        <FileName name={name} className="font-medium" />
        {failed ? <span className="truncate text-bad" title={error}>{error}</span>
          : uploading ? <span className="truncate text-muted-foreground tabular-nums">Uploading · {percent}</span>
          : caption ? <span className="truncate text-muted-foreground" title={caption}>{caption}</span>
          : picture ? null : <span className="truncate text-muted-foreground tabular-nums">{meta}</span>}
      </span>
      {end}
    </div>
  );
}

export { FileTile };
