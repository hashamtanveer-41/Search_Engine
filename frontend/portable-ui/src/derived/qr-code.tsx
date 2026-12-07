// QRCode: a link or a code to scan with a phone (pairing a device, opening a preview), drawn crisp at
// any size in the text's colour on the card's. The encoder is the app's (qrcode-generator, say), loaded
// when a code is first drawn, so the kit carries none; `label` says what it opens, as no screen reader
// can scan it.
//
//   <QRCode value={url} label="Opens the preview on your phone" encode={async (v, level) => (await import('./qr')).matrix(v, level)} />
import * as React from 'react';
import { cn } from '../lib/utils';
import { Spinner } from './spinner';

export type QrLevel = 'L' | 'M' | 'Q' | 'H';

export interface QRCodeProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  value: string;
  label: string;
  /** Its side, in px. */
  size?: number;
  level?: QrLevel;
  /** The value as rows of dark (true) and light modules. */
  encode(value: string, level: QrLevel): boolean[][] | Promise<boolean[][]>;
}

function QRCode({ value, label, size = 160, level = 'M', encode, className, style, ...props }: QRCodeProps) {
  const [cells, setCells] = React.useState<boolean[][] | null>(null);
  React.useEffect(() => {
    let live = true;
    Promise.resolve(encode(value, level)).then((m) => { if (live) setCells(m); }, () => { if (live) setCells([]); });
    return () => { live = false; };
  }, [value, level, encode]);
  const n = cells?.length ?? 0;
  // One path of the dark modules, with a quiet zone of four round them.
  const d = cells?.flatMap((row, y) => row.map((on, x) => (on ? `M${x + 4} ${y + 4}h1v1h-1z` : ''))).join('') ?? '';
  return (
    <div data-slot="qr-code" role="img" aria-label={label} className={cn('inline-grid place-items-center rounded-lg border bg-paper p-1 text-paper-ink', className)} style={{ width: size, height: size, ...style }} {...props}>
      {cells === null ? <Spinner size={20} className="text-muted-foreground" /> : n === 0 ? <span className="text-xs text-muted-foreground">No code</span>
        : <svg viewBox={`0 0 ${n + 8} ${n + 8}`} shapeRendering="crispEdges" className="size-full"><path d={d} fill="currentColor" /></svg>}
    </div>
  );
}

export { QRCode };
