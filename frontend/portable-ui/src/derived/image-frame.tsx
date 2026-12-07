// ImageFrame: a picture in a frame: fitted (contain, the default) or filling it (cover), on a
// checkerboard when transparency matters, with "No preview" in its place when it fails to load. A
// zoomable one toggles between fitted and its actual size on a click, Enter or Space (then scrolls).
//
//   <ImageFrame src={shot.url} alt="The run board" className="h-64" zoomable />
import * as React from 'react';
import { ImageOff } from 'lucide-react';
import { cn } from '../lib/utils';

export interface ImageFrameProps extends Omit<React.ComponentProps<'div'>, 'onError'> {
  src: string;
  /** '' for a picture that is only decoration. */
  alt: string;
  fit?: 'contain' | 'cover';
  checker?: boolean;
  zoomable?: boolean;
  zoomed?: boolean;
  onZoomChange?(zoomed: boolean): void;
  onError?(): void;
  fallback?: React.ReactNode;
}

const CHECKER = 'bg-[conic-gradient(var(--muted)_25%,var(--card)_0_50%,var(--muted)_0_75%,var(--card)_0)] bg-[length:16px_16px]';

function ImageFrame({ src, alt, fit = 'contain', checker = false, zoomable = false, zoomed, onZoomChange, onError, fallback, className, ...props }: ImageFrameProps) {
  const [own, setOwn] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => setFailed(false), [src]);
  const big = zoomed ?? own;
  const toggle = () => { if (!zoomable) return; setOwn(!big); onZoomChange?.(!big); };
  return (
    <div data-slot="image-frame" data-zoomed={big || undefined} className={cn('relative overflow-hidden rounded-lg border bg-muted', checker && CHECKER, big && 'overflow-auto', className)} {...props}>
      {failed ? (fallback ?? (
        <div className="grid size-full min-h-24 place-items-center gap-1 p-4 text-center text-xs text-muted-foreground"><span className="grid justify-items-center gap-1"><ImageOff aria-hidden className="size-5" />No preview</span></div>
      )) : (
        <img src={src} alt={alt} draggable={false} onError={() => { setFailed(true); onError?.(); }}
          role={zoomable ? 'button' : undefined} tabIndex={zoomable ? 0 : undefined} aria-pressed={zoomable ? big : undefined}
          aria-label={zoomable ? `${alt || 'Picture'}: ${big ? 'fit to the frame' : 'actual size'}` : undefined}
          onClick={toggle} onKeyDown={(e) => { if (zoomable && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(); } }}
          className={cn('outline-none ui-focus-inset', big ? 'max-w-none cursor-zoom-out' : cn('size-full', fit === 'cover' ? 'object-cover' : 'object-contain', zoomable && 'cursor-zoom-in'))} />
      )}
    </div>
  );
}

export { ImageFrame };
