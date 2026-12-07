// AttachmentTile: a file waiting in the composer to go with the message. The tile is the derived FileTile, one shape for every file (a
// square: the picture, or the file's icon and type; its name cut in its middle; an upload's ring); this adds the app's controls, round,
// 32 px with a mouse and 40 px under a finger (2 Dec 2026: "bigger click targets"), hanging off its corners, shown
// while it is pointed at or focused and always where there is no hover: remove (top right, on every tile),
// and on a picture mark up (the image editor) and caption. A picture that has a caption or marks keeps that
// button shown. A failed one shows the chat's FailedMark in its icon's place: press twice to retry, a
// modifier and a press to discard, point at it for both.
//
//   <AttachmentTile name="board.png" size={2400} previewUrl={url} caption={c} onCaptionChange={setC} onDraw={open} onRemove={drop} />
import * as React from 'react';
import { MessageSquare, MessageSquarePlus, Pencil, X } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from '../base/button';
import { Popover, PopoverAnchor, PopoverContent } from '../base/popover';
import { Textarea } from '../base/textarea';
import { Tooltip, TooltipContent, TooltipTrigger } from '../base/tooltip';
import { FailedMark } from './failed-mark';
import { FileTile, fileKind } from '../derived/file-tile';
import { ImageLayers } from './image-editor/layer-shape';
import type { ImageLayer } from './image-editor/image-layers';

export interface AttachmentUpload {
  status: 'uploading' | 'error' | 'done';
  /** 0 to 100. Left at its last value on an error, so a bar does not snap back. */
  progress: number;
  error?: string;
}

export interface AttachmentTileProps {
  name: string;
  size?: number;
  /** A picture's local preview: with it the tile is the picture. */
  previewUrl?: string;
  caption?: string;
  /** The caption field (a picture's): capped at `captionMax`. */
  onCaptionChange?(text: string): void;
  captionMax?: number;
  /** Mark up the picture: the tile's pencil, and a press on the picture. */
  onDraw?(): void;
  layers?: readonly ImageLayer[];
  natural?: { width: number; height: number };
  upload?: AttachmentUpload;
  onRemove?(): void;
  onRetry?(): void;
  className?: string;
}

export { fileKind };

// The tile's controls are round and hang off its corners, a picture's and a file's alike (30 Nov 2026), so they cover as little as possible.
const CONTROL = 'absolute z-10 size-8 rounded-full border bg-popover text-foreground shadow-xs backdrop-blur hover:bg-accent pointer-coarse:size-10 [&_svg]:size-4 transition-opacity';

function AttachmentTile({ name, size, previewUrl, caption = '', onCaptionChange, captionMax = 500, onDraw, layers = [], natural, upload, onRemove, onRetry, className }: AttachmentTileProps) {
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(caption);
  const picture = previewUrl !== undefined;
  const uploading = upload?.status === 'uploading';
  const failed = upload?.status === 'error';
  const hasCaption = caption.trim() !== '';
  // Shown while the tile is pointed at or holds the focus, and always on a touch screen.
  const reveal = 'opacity-0 group-hover/tile:opacity-100 group-focus-within/tile:opacity-100 pointer-coarse:opacity-100';
  const openCaption = () => { setDraft(caption); setEditing(true); };
  const closeCaption = (keep: boolean) => { if (keep) onCaptionChange?.(draft.trim()); setEditing(false); };

  const remove = onRemove && (
    <Button variant="ghost" size="icon-xs" aria-label={uploading ? `Cancel and remove ${name}` : `Remove ${name}`} onClick={onRemove}
      className={cn(CONTROL, '-top-3 -right-3', reveal)}><X /></Button>
  );
  const mark = failed ? <FailedMark label="Upload failed" detail={upload.error} onRetry={onRetry} onDiscard={onRemove} className="size-10 rounded-full" iconClassName="size-4.5" /> : undefined;
  const tile = (
    <FileTile name={name} size={size} previewUrl={previewUrl} caption={caption} progress={uploading ? upload.progress : undefined}
      error={failed ? upload.error ?? 'Upload failed' : undefined} mark={mark}
      onOpen={onDraw} openLabel={onDraw ? `Mark up ${name}` : name}
      overlay={natural && <ImageLayers layers={layers} width={natural.width} height={natural.height} fit="cover" />}
      corners={(
        <>
          {remove}
          {picture && onDraw && !uploading && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-xs" aria-label={`Mark up ${name}`} onClick={onDraw} className={cn(CONTROL, '-bottom-3 -left-3', layers.length > 0 ? 'opacity-100' : reveal)}><Pencil /></Button>
              </TooltipTrigger>
              <TooltipContent>{layers.length > 0 ? `Mark up (${layers.length} mark${layers.length === 1 ? '' : 's'})` : 'Mark up'}</TooltipContent>
            </Tooltip>
          )}
          {picture && onCaptionChange && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-xs" aria-label={hasCaption ? `Edit the caption of ${name}` : `Add a caption to ${name}`} onClick={openCaption}
                  className={cn(CONTROL, '-right-3 -bottom-3', hasCaption ? 'opacity-100' : reveal)}>{hasCaption ? <MessageSquare /> : <MessageSquarePlus />}</Button>
              </TooltipTrigger>
              <TooltipContent>{hasCaption ? 'Edit caption' : 'Add caption'}</TooltipContent>
            </Tooltip>
          )}
        </>
      )} />
  );

  return (
    <li data-slot="attachment-tile" data-kind={picture ? 'picture' : 'file'} data-state={upload?.status} className={cn('group/tile relative shrink-0', className)}>
      {picture ? (
        <Popover open={editing} onOpenChange={(o) => { if (!o) closeCaption(true); }}>
          <PopoverAnchor asChild><div>{tile}</div></PopoverAnchor>
          <PopoverContent side="top" align="start" className="grid w-72 gap-2 p-2.5" onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).querySelector('textarea')?.focus(); }}>
            <label className="grid gap-1.5">
              <span className="truncate text-xs font-medium text-muted-foreground">Caption for {name}</span>
              <Textarea value={draft} maxLength={captionMax} rows={3} placeholder="What should the agent see here?"
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); closeCaption(true); }
                  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeCaption(false); }
                }} className="min-h-16 resize-none text-sm" />
            </label>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground tabular-nums">{draft.length}/{captionMax}</span>
              {hasCaption && <Button size="xs" variant="ghost" className="ms-auto text-muted-foreground" onClick={() => { setDraft(''); onCaptionChange?.(''); setEditing(false); }}>Remove</Button>}
              <Button size="xs" className={cn(!hasCaption && 'ms-auto')} onClick={() => closeCaption(true)}>Done</Button>
            </div>
          </PopoverContent>
        </Popover>
      ) : tile}
    </li>
  );
}

export { AttachmentTile };
