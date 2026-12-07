// FileInput: a button that opens the file picker, and checks what comes back against the limits
// (types, size, how many), handing on the files that pass and saying why the others did not.
// DropZone: the same, as a region files can also be dropped on: it lights up while something is
// dragged over it, and wraps what it is for (a list of files) or shows its own prompt.
//
//   <FileInput accept={['image/*', '.pdf']} maxSize={50e6} multiple onFiles={upload} onReject={say}>Upload slides</FileInput>
//   <DropZone onFiles={upload} onReject={say} hint="Drop slides here, or" />
import * as React from 'react';
import { FolderOpen, Upload } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from '../base/button';
import { Spinner } from './spinner';

export interface RejectedFile { file: File; reason: 'type' | 'size' | 'count' }

interface Limits {
  /** Extensions (".png"), types ("image/png") or groups ("image/*"). */
  accept?: readonly string[];
  multiple?: boolean;
  /** Bytes. */
  maxSize?: number;
  maxFiles?: number;
}

/** The files that pass the limits, and the others with why. */
export function checkFiles(files: readonly File[], { accept, multiple = false, maxSize, maxFiles }: Limits): { ok: File[]; rejected: RejectedFile[] } {
  const ok: File[] = [];
  const rejected: RejectedFile[] = [];
  const most = multiple ? (maxFiles ?? Infinity) : 1;
  const fits = (f: File) => !accept?.length || accept.some((a) => {
    const t = a.trim().toLowerCase();
    if (t.startsWith('.')) return f.name.toLowerCase().endsWith(t);
    if (t.endsWith('/*')) return f.type.toLowerCase().startsWith(t.slice(0, -1));
    return f.type.toLowerCase() === t;
  });
  for (const f of files) {
    if (!fits(f)) rejected.push({ file: f, reason: 'type' });
    else if (maxSize !== undefined && f.size > maxSize) rejected.push({ file: f, reason: 'size' });
    else if (ok.length >= most) rejected.push({ file: f, reason: 'count' });
    else ok.push(f);
  }
  return { ok, rejected };
}

export interface FileInputProps extends Limits, Omit<React.ComponentProps<typeof Button>, 'onClick' | 'children'> {
  onFiles(files: File[]): void;
  /** Files refused, and why: without it a refusal says nothing, so pass it. */
  onReject?(rejected: RejectedFile[]): void;
  /** A folder's files, in place of files. */
  directory?: boolean;
  /** An upload is running: it shows it, and takes no presses. */
  busy?: boolean;
  children?: React.ReactNode;
}

function usePicker(limits: Limits, onFiles: (f: File[]) => void, onReject?: (r: RejectedFile[]) => void) {
  return React.useCallback((files: readonly File[]) => {
    const { ok, rejected } = checkFiles(files, limits);
    if (ok.length) onFiles(ok);
    if (rejected.length) onReject?.(rejected);
  }, [limits.accept, limits.multiple, limits.maxSize, limits.maxFiles, onFiles, onReject]); // eslint-disable-line react-hooks/exhaustive-deps
}

function FileInput({ onFiles, onReject, accept, multiple, maxSize, maxFiles, directory = false, busy = false, variant = 'outline', disabled, children, ...props }: FileInputProps) {
  const input = React.useRef<HTMLInputElement>(null);
  const take = usePicker({ accept, multiple: multiple || directory, maxSize, maxFiles }, onFiles, onReject);
  // A folder picker is an attribute React does not know: set on the element itself.
  React.useEffect(() => { input.current?.toggleAttribute('webkitdirectory', directory); }, [directory]);
  return (
    <>
      <Button {...props} type="button" variant={variant} disabled={disabled || busy} aria-busy={busy || undefined} onClick={() => input.current?.click()}>
        {busy ? <Spinner /> : directory ? <FolderOpen /> : <Upload />}
        {children ?? (directory ? 'Choose folder' : multiple ? 'Choose files' : 'Choose a file')}
      </Button>
      <input ref={input} type="file" hidden tabIndex={-1} accept={accept?.join(',')} multiple={multiple || directory}
        onChange={(e) => { take([...(e.target.files ?? [])]); e.target.value = ''; }} />
    </>
  );
}

export interface DropZoneProps extends Limits, Omit<React.ComponentProps<'div'>, 'onDrop'> {
  onFiles(files: File[]): void;
  onReject?(rejected: RejectedFile[]): void;
  /** The prompt while nothing is in it. */
  hint?: React.ReactNode;
  buttonLabel?: React.ReactNode;
  /** No button and no prompt: the dropping alone, round what it wraps. */
  buttonless?: boolean;
  busy?: boolean;
  disabled?: boolean;
}

function DropZone({ onFiles, onReject, accept, multiple, maxSize, maxFiles, hint = 'Drop files here, or', buttonLabel, buttonless = false, busy, disabled, className, children, ...props }: DropZoneProps) {
  const [over, setOver] = React.useState(false);
  const depth = React.useRef(0);
  const take = usePicker({ accept, multiple, maxSize, maxFiles }, onFiles, onReject);
  const hasFiles = (e: React.DragEvent) => e.dataTransfer?.types?.includes('Files');
  return (
    <div data-slot="drop-zone" data-over={over || undefined} aria-disabled={disabled || undefined}
      className={cn('relative rounded-lg border border-dashed transition-colors', over ? 'border-info bg-info-soft' : 'border-input', disabled && 'opacity-50', className)}
      onDragEnter={(e) => { if (disabled || !hasFiles(e)) return; e.preventDefault(); depth.current++; setOver(true); }}
      onDragOver={(e) => { if (disabled || !hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }}
      onDragLeave={() => { if (--depth.current <= 0) { depth.current = 0; setOver(false); } }}
      onDrop={(e) => { if (disabled) return; e.preventDefault(); depth.current = 0; setOver(false); take([...e.dataTransfer.files]); }}
      {...props}>
      {children ?? (!buttonless && (
        <div className="flex flex-col items-center gap-2 px-6 py-8 text-center text-sm text-muted-foreground">
          <Upload aria-hidden className="size-5" />
          <span>{hint}</span>
          <FileInput size="sm" onFiles={onFiles} onReject={onReject} accept={accept} multiple={multiple} maxSize={maxSize} maxFiles={maxFiles} busy={busy} disabled={disabled}>{buttonLabel ?? (multiple ? 'Choose files' : 'Choose a file')}</FileInput>
        </div>
      ))}
      {over && <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center rounded-lg text-sm font-medium text-info">{children ? 'Drop to add' : null}</div>}
    </div>
  );
}

export { FileInput, DropZone };
