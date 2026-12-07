// The finish line, as the app's chat has it: what must be true when the work is done; the agent keeps working until
// it is, then reports in the chat. It takes no room until it is used: a flag on the composer's send row, and, only
// while one is set or being written, a one-line strip at the top of the composer: its first line (press it for all
// of it and its status), Change, and Stop (pressed twice: the first press turns it red and says so in its tooltip).
// Change keeps the header line where it is and opens the editor under it like a sheet rising. Writing one: ⌘/Ctrl+Enter
// saves, Escape cancels.
//
//   <Composer … finishLine={{ text: line, status: 'Set by Murillo 5 min ago…', onSet: setLine, onStop: () => setLine(null) }} />
import * as React from 'react';
import { CircleAlert, Flag, Pencil } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from '../base/button';
import { Fold, FoldContent, FoldTrigger } from '../base/fold';
import { Textarea } from '../base/textarea';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../base/tooltip';

export const FINISH_LINE_MAX = 1500;

export interface ComposerFinishLine {
  /** The finish line set now, or null for none. */
  text: string | null;
  /** The line under it: who set it and when, or why it has not reached the agent. */
  status?: string;
  /** It has not been handed to the agent yet (`status` says why): a warning in place of the flag. */
  undelivered?: boolean;
  onSet(text: string): void;
  onStop(): void;
}

/** Why a draft cannot be set yet, or '' when it can. */
export function finishLineProblem(draft: string): string {
  const t = draft.trim();
  if (!t) return 'Say what should be true when the work is done.';
  if (t.length > FINISH_LINE_MAX) return `Keep it under ${FINISH_LINE_MAX} characters; put the detail in a doc and link it.`;
  return '';
}

/** A circle with a square in it: Stop. A bare square reads as a checkbox. */
function CircleStop(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
      <circle cx="12" cy="12" r="10" /><rect x="9" y="9" width="6" height="6" rx="1" />
    </svg>
  );
}

export interface FinishLineStripProps {
  line: ComposerFinishLine;
  editing: boolean;
  onEditingChange(editing: boolean): void;
}

// Every piece moves on the same duration and curve.
const EASE = '[transition-duration:var(--dur-move)] [transition-timing-function:var(--ease-settle)]';
/** A part that opens in place: its grid row grows from nothing, and what is in it rises in as it does. */
const sheet = (open: boolean) => cn('grid transition-[grid-template-rows] [&>*]:min-h-0 [&>*]:overflow-hidden', open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]', EASE);
const rise = (open: boolean) => cn('transition-[opacity,translate]', open ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0', EASE);

/** Stop, pressed twice: the first press turns its icon red and shows what the second does in its tooltip; it
 *  disarms after a few seconds, or when the focus leaves it. */
function StopButton({ onStop }: { onStop(): void }) {
  const [armed, setArmed] = React.useState(false);
  const [hover, setHover] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  React.useEffect(() => () => clearTimeout(timer.current), []);
  const disarm = () => { clearTimeout(timer.current); setArmed(false); };
  return (
    <TooltipProvider>
      <Tooltip open={armed || hover} onOpenChange={setHover}>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon-xs" data-armed={armed || undefined} aria-label={armed ? 'Press again to stop the finish line' : 'Stop the finish line'}
            onBlur={disarm} onClick={() => {
              if (armed) { disarm(); onStop(); return; }
              setArmed(true);
              timer.current = setTimeout(() => setArmed(false), 4000);
            }}
            className={cn('transition-colors', armed && 'bg-bad-soft text-bad hover:bg-bad-soft hover:text-bad')}>
            <CircleStop className={cn('size-3.5', armed && '[&_rect]:fill-current')} />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{armed ? 'Press again to stop' : 'Stop working toward it'}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/** The strip at the top of the composer. Its header line stays put; the editor opens under it like a sheet rising,
 *  and the whole strip grows in the same way when there is first something to show. */
export function FinishLineStrip({ line, editing, onEditingChange }: FinishLineStripProps) {
  const [draft, setDraft] = React.useState('');
  const [open, setOpen] = React.useState(false);
  const [tried, setTried] = React.useState(false);
  const field = React.useRef<HTMLTextAreaElement>(null);
  // Changing starts from the text set, so a small correction is a small edit; the field takes the focus once it has risen in.
  React.useEffect(() => {
    if (!editing) return;
    setDraft(line.text ?? ''); setTried(false); setOpen(false);
    requestAnimationFrame(() => field.current?.focus({ preventScroll: true }));
  }, [editing]); // eslint-disable-line react-hooks/exhaustive-deps
  // The last text shown, so the strip still reads while it folds away after Stop.
  const shown = React.useRef(line.text);
  if (line.text) shown.current = line.text;
  const text = line.text ?? shown.current;
  const visible = !!line.text || editing;
  const problem = finishLineProblem(draft);
  const save = () => { setTried(true); if (problem) return; line.onSet(draft.trim()); onEditingChange(false); };
  const first = text?.split('\n')[0];

  return (
    <div data-slot="finish-line" data-editing={editing || undefined} data-open={visible || undefined} inert={!visible} className={sheet(visible)}>
      <div>
        <div className={cn('border-b', rise(visible))}>
          {/* the whole text, and the editor, open under the header on the accordion's motion */}
          <Fold open={open && !editing} onOpenChange={setOpen}>
          <div className="flex min-w-0 items-center gap-2 px-3 py-1 text-xs">
            {line.undelivered && !editing
              ? <CircleAlert role="img" aria-label="Not handed to the agent yet" className="size-3.5 shrink-0 text-warn" />
              : <Flag aria-hidden className="size-3.5 shrink-0 text-info" />}
            <span className="shrink-0 font-semibold">Finish line</span>
            {text ? (
              <FoldTrigger>
                <button type="button" disabled={editing} title={open ? undefined : text}
                  className="min-w-0 flex-1 truncate rounded-sm text-start outline-none ui-focus enabled:hover:underline">
                  {open ? <span className="text-muted-foreground">Show less</span> : first}
                </button>
              </FoldTrigger>
            ) : <span className="min-w-0 flex-1 truncate text-muted-foreground">the agent keeps working until it is true</span>}
            <div className="flex shrink-0 items-center">
              {line.text && (
                <Button variant="ghost" size="icon-xs" aria-label="Change the finish line" aria-pressed={editing} title="Change the finish line"
                  className="aria-pressed:bg-accent" onClick={() => onEditingChange(!editing)}><Pencil /></Button>
              )}
              {line.text && <StopButton onStop={line.onStop} />}
            </div>
          </div>
          <FoldContent className="grid gap-1 ps-8.5 pe-3 pb-1.5 text-xs">
            <p className="max-h-40 overflow-y-auto whitespace-pre-wrap">{text}</p>
            {line.status && <p className="text-muted-foreground">{line.status}</p>}
          </FoldContent>
          </Fold>
          {line.undelivered && !open && !editing && line.status && <p className="ps-8.5 pe-3 pb-1 text-xs text-warn">{line.status}</p>}
          {/* The editor: a sheet rising under the header. */}
          <Fold open={editing}>
          <FoldContent inert={!editing} aria-labelledby={undefined} className="grid gap-2 px-3 pt-0.5 pb-2.5">
              <Textarea ref={field} rows={2} value={draft} aria-label="Finish line" aria-invalid={tried && !!problem || undefined}
                placeholder="What must be true when the work is done: #12 to #15 done with tests recorded, and pushed."
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onEditingChange(false); }
                  else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); }
                }} className="min-h-14 resize-none text-sm" />
              <div className="flex items-center gap-2">
                <span role={tried && problem ? 'alert' : undefined} className={cn('min-w-0 flex-1 text-xs', tried && problem ? 'text-bad' : 'text-muted-foreground tabular-nums')}>
                  {tried && problem ? problem : `${draft.trim().length}/${FINISH_LINE_MAX}`}
                </span>
                <Button size="xs" variant="ghost" onClick={() => onEditingChange(false)}>Cancel</Button>
                <Button size="xs" onClick={save}>Save</Button>
              </div>
          </FoldContent>
          </Fold>
        </div>
      </div>
    </div>
  );
}
