// LogViewer: output that grows as it runs (a deploy, a watcher, a device's log), in monospace, a line
// a row: errors in the bad tone, warnings in warn, debug faded, each with its time and tag when it has
// them. It follows the end while the reader is there; once they scroll up it stays where they are and
// offers "Jump to latest", and follows again when they come back down. Long lines wrap (or scroll
// sideways, `wrap={false}`).
//
//   <LogViewer label="Log of deploy 42" text={output} />
import * as React from 'react';
import { ArrowDown } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from '../base/button';

export type LogLevel = 'error' | 'warn' | 'info' | 'debug';
export interface LogLine { id: string | number; text: string; level?: LogLevel; time?: string; tag?: string }

export interface LogViewerProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  /** The whole text, cut into lines; or `lines`. */
  text?: string;
  lines?: readonly LogLine[];
  /** The log's name. */
  label: string;
  wrap?: boolean;
  /** The tallest it grows, in px, before it scrolls. */
  maxHeight?: number;
  onFollowChange?(following: boolean): void;
}

/** A line's level from its words, for whole text: ERROR, WARN, DEBUG. */
export function levelOf(text: string): LogLevel | undefined {
  if (/\b(error|fatal|failed|exception|traceback)\b/i.test(text)) return 'error';
  if (/\b(warn|warning|deprecated)\b/i.test(text)) return 'warn';
  if (/\bdebug\b/i.test(text)) return 'debug';
  return undefined;
}

const INK: Record<LogLevel, string> = { error: 'text-bad bg-bad-soft', warn: 'text-warn', info: '', debug: 'text-muted-foreground' };

function LogViewer({ text, lines, label, wrap = true, maxHeight = 360, onFollowChange, className, ...props }: LogViewerProps) {
  const rows: LogLine[] = React.useMemo(() => lines ? [...lines] : (text ?? '').replace(/\n$/, '').split('\n').map((t, i) => ({ id: i, text: t, level: levelOf(t) })), [lines, text]);
  const box = React.useRef<HTMLDivElement>(null);
  const [following, setFollowing] = React.useState(true);
  const follow = (f: boolean) => { setFollowing(f); onFollowChange?.(f); };
  React.useLayoutEffect(() => { if (following && box.current) box.current.scrollTop = box.current.scrollHeight; }, [rows, following]);
  const onScroll = () => {
    const el = box.current;
    if (!el) return;
    const atEnd = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
    if (atEnd !== following) follow(atEnd);
  };
  return (
    <div data-slot="log-viewer" className={cn('relative overflow-hidden rounded-lg border bg-card', className)} {...props}>
      <div ref={box} role="log" aria-label={label} aria-live="off" tabIndex={0} onScroll={onScroll} style={{ maxHeight }}
        className="overflow-auto py-2 font-mono text-[12px] leading-5 outline-none ui-focus-inset">
        {rows.length === 0 ? <p className="px-3 text-muted-foreground">Nothing yet.</p> : rows.map((r, i) => (
          // The numbers' column is as wide as the longest number, not a fixed width that leaves a gap before a short one.
          <div key={r.id} data-level={r.level} className={cn('grid gap-x-3 px-3 pe-4', r.level && INK[r.level])} style={{ gridTemplateColumns: `${String(rows.length).length}ch minmax(0,1fr)` }}>
            <span aria-hidden className="text-right text-muted-foreground select-none tabular-nums">{i + 1}</span>
            <span className={cn('min-w-0', wrap ? 'break-words whitespace-pre-wrap' : 'whitespace-pre')}>
              {r.time && <span className="me-2 text-muted-foreground">{r.time}</span>}
              {r.tag && <span className="me-2 text-info">{r.tag}</span>}
              {r.text || ' '}
            </span>
          </div>
        ))}
      </div>
      {!following && (
        <Button type="button" size="xs" variant="secondary" onClick={() => { follow(true); }} className="absolute right-3 bottom-3 shadow-md">
          <ArrowDown />Jump to latest
        </Button>
      )}
    </div>
  );
}

export { LogViewer };
