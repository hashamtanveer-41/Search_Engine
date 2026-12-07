// ChatQuestion: an agent's question in the chat, one question to a page, its options as numbered rows: a
// click or the keys 1 to 9 answer (redesigned 30 Nov 2026, Murillo picked the numbered list). The last row,
// "Something else…", opens a field inside itself for an answer in one's own words: that is also where a note
// for the agent goes. Picking an option moves on to the next question. With several questions the footer has
// Back, where you are (a bar per question, and "3 of 8" in words past five) and Next, or Send on the last; with one, a tap sends.
// Sending and a failure take the header's place (its words and its icon), with Retry, as a message's mark takes the avatar's. Clicking
// around never changes its height: the field opens in its row, the footer is always there, and every page
// keeps room for the question with the most options (a shift moved everything under it, 30 Nov 2026).
// Answered, it lists each question with what was chosen, by whom and when; dismissed, that it was.
// `attached` draws it inside the composer's box, with no border of its own.
// Folding is the accordion's (2 Dec 2026: "use base accordion here and at other places as well"), a Fold: the body
// opens and closes on its spring, turning round from where it is when pressed mid-way. The header keeps the question as its
// title open or folded, so no words swap.
//
//   <ChatQuestion question={q} onAnswer={send} onDismiss={dismiss} />
import * as React from 'react';
import { Check, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, CircleHelp, RotateCw } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from '../base/button';
import { Fold, FoldContent, FoldTrigger } from '../base/fold';
import { Spinner } from '../derived/spinner';
import { StateIcon } from '../derived/state-badge';
import { ANSWER } from '../lib/states';
import { Timestamp } from '../derived/timestamp';
import { describeError } from '../derived/describe-error';

export interface ChatQuestionData {
  status: 'pending' | 'answered' | 'cancelled';
  questions: readonly { question: string; options: readonly string[] }[];
  /** Keyed by the question: the option chosen or what was typed. */
  answers: Readonly<Record<string, string>>;
  message?: string;
  answeredBy: string | null;
  /** ISO 8601. */
  answeredAt: string | null;
}

export interface ChatQuestionProps extends Omit<React.ComponentProps<'section'>, 'onSubmit'> {
  question: ChatQuestionData;
  agentName?: string;
  attached?: boolean;
  busy?: 'answer' | 'dismiss' | null;
  error?: unknown;
  onRetry?(): void;
  onAnswer(answers: Record<string, string>, message?: string): void;
  /** Folded to its header, which then names the question; the chevron folds and opens it. Uncontrolled by default. */
  collapsed?: boolean;
  defaultCollapsed?: boolean;
  onCollapsedChange?(collapsed: boolean): void;
  onDismiss(): void;
}

/** Which of how many, where the question's icon is (2 Dec 2026: "replace this with 1/2… and show multiple of the icons underneath,
 *  for how many questions there are, capped at 5"): the count on a chip, with a card under it for each further question, at most four, so
 *  the deck's depth says how many at a glance. */
function QuestionDeck({ at, of, folded }: { at: number; of: number; folded: boolean }) {
  const under = Math.min(of, 5) - 1;
  return (
    // open, the pager under the options says it to a screen reader; folded, this does
    <span data-slot="chat-question-count" role={folded ? 'img' : undefined} aria-hidden={folded ? undefined : true} aria-label={`Question ${at} of ${of}`} className="relative isolate inline-grid shrink-0" style={{ paddingBottom: under * 2 }}>
      {Array.from({ length: under }, (_, i) => (
        <span key={i} aria-hidden data-slot="chat-question-deck" className="absolute inset-x-0 top-0 h-5 rounded-full border border-info-line bg-card"
          style={{ translate: `0 ${(i + 1) * 2}px`, scale: `${1 - (i + 1) * 0.1} 1`, zIndex: -1 - i }} />
      ))}
      <span aria-hidden className="h-5 rounded-full border border-info-line bg-info-soft px-1.5 font-mono text-[11px] leading-[18px] text-info tabular-nums">{at}/{of}</span>
    </span>
  );
}

const OTHER = '\u0000other';
/** A row's height: an option's and the field's in "Something else…" are the same, so opening it moves nothing. */
const ROW = 'h-10';

function ChatQuestion({ question, agentName = 'Agent', attached = false, busy = null, error, onRetry, onAnswer, onDismiss, collapsed: shut, defaultCollapsed = false, onCollapsedChange, className, ...props }: ChatQuestionProps) {
  const [ownShut, setOwnShut] = React.useState(defaultCollapsed);
  const folded = shut ?? ownShut;
  const fold = (v: boolean) => { if (shut === undefined) setOwnShut(v); onCollapsedChange?.(v); };
  const [picked, setPicked] = React.useState<Record<string, string>>({});
  const [other, setOther] = React.useState<Record<string, string>>({});
  const [page, setPage] = React.useState(0);
  const qs = question.questions;
  const open = question.status === 'pending';
  const sending = busy !== null;
  const failed = error !== undefined && error !== null;
  const errorText = !failed ? '' : typeof error === 'string' ? error : describeError(error, 'send the answer').title;
  const answer = (q: string) => (picked[q] === OTHER ? other[q]?.trim() ?? '' : picked[q] ?? '');
  const complete = qs.every((q) => answer(q.question));
  const send = (extra?: Record<string, string>) => onAnswer(Object.fromEntries(qs.map((q) => [q.question, extra?.[q.question] ?? answer(q.question)])));
  const many = qs.length > 1;
  const last = page === qs.length - 1;
  const q = qs[Math.min(page, qs.length - 1)];
  const options = [...(q?.options ?? []), OTHER];
  // Every page as tall as the one with the most options.
  const most = Math.max(...qs.map((x) => x.options.length)) + 1;
  const pick = (o: string) => {
    setPicked((p) => ({ ...p, [q.question]: o }));
    if (o === OTHER) return;
    // One question: a tap is the answer. Several: an option is this page's, on to the next.
    if (!many) send({ [q.question]: o });
    else if (!last) setPage(page + 1);
  };

  return (
    <section data-slot="chat-question" data-status={question.status} aria-label={`Question from ${agentName}`} aria-busy={sending || undefined}
      className={cn('grid grid-cols-[minmax(0,1fr)] text-sm', attached ? 'px-3.5 py-3' : 'max-w-xl rounded-xl border bg-card p-4 shadow-xs',
        // A failure tints the whole card, as a failed message's row is (30 Nov 2026).
        failed && open && (attached ? 'bg-bad-soft' : 'border-bad-line bg-bad-soft'), className)} data-failed={failed && open ? '' : undefined} data-collapsed={folded || undefined} {...props}>
      {/* Sending and a failure take the header's place, the most seen line, its words and its icon (30 Nov 2026: an error replaces
          what is most prominent, as a message's mark does): the card keeps its height. */}
      {/* Its icons are the chevron's size, and arrow, icon and title are as far apart (2 Dec 2026: the icon was small and
          close to the arrow): the chevron's button gives back the padding beside its glyph, so the gaps between the glyphs are equal. */}
      <Fold open={!folded} onOpenChange={(o) => fold(!o)}>
      <header className="flex h-6 min-w-0 items-center gap-2.5 text-xs text-muted-foreground" aria-live="polite">
        {/* Folds the card to this line (30 Nov 2026), so several waiting at once take little room. */}
        <FoldTrigger>
          <Button variant="ghost" size="icon-sm" className="-ms-2 -me-2 shrink-0 text-muted-foreground hover:text-foreground"
            aria-label={folded ? 'Show the question' : 'Fold the question'}>
            <ChevronDown className={cn('size-4.5 transition-transform', folded && '-rotate-90')} />
          </Button>
        </FoldTrigger>
        {failed ? (
          <span role="alert" className="flex min-w-0 flex-1 items-center gap-2.5 text-bad">
            <CircleAlert aria-hidden className="size-4.5 shrink-0" />
            <span className="truncate" title={errorText}>{errorText}</span>
          </span>
        ) : busy === 'answer' ? (
          <span className="flex min-w-0 flex-1 items-center gap-2.5"><Spinner size={18} />Sending…</span>
        ) : (
          <>
            {open
              ? many ? <QuestionDeck at={page + 1} of={qs.length} folded={folded} /> : <CircleHelp aria-hidden className="size-4.5 shrink-0 text-info" />
              : <StateIcon look={question.status === 'answered' ? ANSWER.answered : ANSWER.dismissed} className={cn('size-4.5', question.status === 'answered' ? 'text-ok' : 'text-muted-foreground')} />}
            {/* Waiting, the question on screen is the title, open or folded: opening moves no words. A press on it folds or
                opens the card, as the chevron does. Answered or dismissed, who asked. */}
            {open
              ? <span className="flex min-w-0 flex-1 cursor-default items-center gap-2" title={q.question} onClick={() => fold(!folded)}>
                  <span className="min-w-0 truncate text-sm font-semibold text-foreground">{q.question}</span>
                </span>
              // Answered or dismissed, the header says which, in its state's words, and when
              : <span className="flex min-w-0 flex-1 items-center gap-2">
                  <span className={cn('text-sm font-semibold', question.status === 'answered' ? 'text-ok' : 'text-foreground')}>{question.status === 'answered' ? ANSWER.answered.word : ANSWER.dismissed.word}</span>
                  {question.answeredAt && <><span aria-hidden>·</span><Timestamp value={question.answeredAt} className="truncate" /></>}
                </span>}
          </>
        )}
        {/* the kit's button, sized as the card's others, neutral on the red card */}
        {open && failed && onRetry && <Button variant="outline" size="sm" className="-my-1 shrink-0 bg-card" onClick={onRetry}><RotateCw />Try again</Button>}
        {open && !failed && <Button variant="ghost" size="xs" className="-me-1.5 shrink-0 text-muted-foreground" disabled={sending} onClick={onDismiss}>{busy === 'dismiss' && <Spinner size={12} />}Skip</Button>}
      </header>

      {/* Folded, the body closes away (kept, so what was picked or typed stays). */}
      <FoldContent inert={folded || undefined}>
      <div data-slot="chat-question-body" className="grid grid-cols-[minmax(0,1fr)] gap-3 pt-3">
      {open ? (
        <fieldset key={q.question} disabled={sending} className="grid gap-2.5"
          onKeyDown={(e) => {
            const n = Number(e.key);
            if ((e.target as HTMLElement).tagName === 'INPUT' || !(n >= 1 && n <= options.length)) return;
            e.preventDefault(); pick(options[n - 1]);
          }}>
          <legend className="sr-only">{q.question}</legend>
          <div role="radiogroup" aria-label={q.question} className="grid content-start overflow-hidden rounded-lg border bg-card" style={{ minHeight: `calc(${most} * 2.5rem + 2px)` }}>
            {options.map((o, i) => {
              const on = picked[q.question] === o;
              const mark = <kbd aria-hidden className={cn('grid size-5 shrink-0 place-items-center rounded border font-mono text-[11px] text-muted-foreground', on && 'border-info bg-info text-on-tone')}>{i + 1}</kbd>;
              // "Something else…" chosen: the row is the field, in its place and as tall.
              if (o === OTHER && on) return (
                <label key={o} className={cn(ROW, 'flex items-center gap-3 border-t bg-info-soft px-3 first:border-t-0')}>
                  {mark}
                  <input autoFocus aria-label={`Your answer to: ${q.question}, or a note for ${agentName}`} placeholder={`Your answer, or a note for ${agentName}`}
                    value={other[q.question] ?? ''} onChange={(e) => setOther((s) => ({ ...s, [q.question]: e.target.value }))}
                    onKeyDown={(e) => { if (e.key !== 'Enter' || !answer(q.question)) return; e.preventDefault(); if (!last) setPage(page + 1); else if (complete) send(); }}
                    className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground" />
                </label>
              );
              return (
                <button key={o} type="button" data-row-press role="radio" aria-checked={on} onClick={() => pick(o)}
                  className={cn(ROW, 'flex items-center gap-3 border-t px-3 text-start ui-row-focus transition-colors first:border-t-0 hover:bg-accent', on && 'bg-info-soft hover:bg-info-soft')}>
                  {mark}
                  <span className={cn('min-w-0 flex-1 truncate', o === OTHER && 'text-muted-foreground')}>{o === OTHER ? 'Something else…' : o}</span>
                  {on && <Check aria-hidden className="size-4 text-info" />}
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : (
        // Answered or dismissed: each question and its answer as the options' rows were, one list; a note in its own words; then
        // who answered (or dismissed) in the foreground's ink, and who asked.
        <div data-slot="chat-question-done" className="grid gap-2.5">
          <dl className="grid overflow-hidden rounded-lg border bg-card">
            {qs.map((x) => {
              const a = question.answers[x.question];
              return (
                <div key={x.question} className="grid gap-0.5 border-t px-3 py-2 first:border-t-0">
                  <dt className="text-xs text-muted-foreground">{x.question}</dt>
                  {a !== undefined
                    ? <dd className="flex min-w-0 items-start gap-1.5 font-medium"><Check aria-hidden className="mt-0.5 size-3.5 shrink-0 text-ok" /><span className="min-w-0 break-words">{a}</span></dd>
                    : <dd className="text-muted-foreground">{question.status === 'cancelled' ? 'Not answered' : 'No answer'}</dd>}
                </div>
              );
            })}
          </dl>
          {question.message && <blockquote className="border-s-2 ps-3 text-foreground">{question.message}</blockquote>}
          <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
            {question.answeredBy && <>{question.status === 'cancelled' ? 'Dismissed' : 'Answered'} by <span className="font-medium text-foreground">{question.answeredBy}</span><span aria-hidden>·</span></>}
            <span>asked by {agentName}</span>
          </p>
        </div>
      )}

      {/* Always there and always as tall: what it says changes, never the card's height. */}
      {open && (
        // With several questions, three columns: Back, where you are, Next or Send. The sides are equal, so
        // the middle stays put when Next becomes Send (it moved, 30 Nov 2026).
        <footer className={cn('h-8 items-center gap-2', many ? 'grid grid-cols-[1fr_minmax(0,auto)_1fr]' : 'flex')}>
          {many && <Button size="sm" variant="ghost" className="-ms-2 justify-self-start" disabled={page === 0 || sending} onClick={() => setPage(page - 1)}><ChevronLeft />Back</Button>}
          <div className={cn('flex min-w-0 items-center gap-2 text-xs', !many && 'flex-1')} aria-live="polite">
            {many ? (
              // A bar per question; "3 of 8" in words only when there are too many bars to count at a glance.
              <span role="img" aria-label={`Question ${page + 1} of ${qs.length}`} className="flex items-center gap-2 text-muted-foreground tabular-nums">
                {qs.length > 5 && <span aria-hidden>{page + 1} of {qs.length}</span>}
                <span aria-hidden className="flex items-center gap-1">
                  {qs.map((x, i) => <span key={x.question} className={cn('h-1 w-4 rounded-full', answer(x.question) ? 'bg-info' : i === page ? 'bg-mark' : 'bg-track')} />)}
                </span>
              </span>
            ) : (
              <span className="truncate text-muted-foreground">{picked[q.question] === OTHER ? 'Enter sends it.' : `Press 1 to ${options.length} to answer.`}</span>
            )}
          </div>
          {many && (
            <span className="justify-self-end">
              {last
                ? <Button size="sm" disabled={!complete || sending} onClick={() => send()}>Send</Button>
                : <Button size="sm" variant="outline" disabled={sending} onClick={() => setPage(page + 1)}>Next<ChevronRight /></Button>}
            </span>
          )}
          {!many && picked[q.question] === OTHER && <Button size="sm" disabled={!complete || sending} onClick={() => send()}>Send</Button>}
        </footer>
      )}
      </div>
      </FoldContent>
      </Fold>
    </section>
  );
}

export interface ChatQuestionsProps extends Omit<React.ComponentProps<'div'>, 'onChange'> {
  questions: readonly ChatQuestionData[];
  agentName?: string;
  attached?: boolean;
  onAnswer(index: number, answers: Record<string, string>): void;
  onDismiss(index: number): void;
}

/** Several questions waiting: one open at a time (opening one folds the one that was open), the first open to start. */
function ChatQuestions({ questions, agentName, attached, onAnswer, onDismiss, className, ...props }: ChatQuestionsProps) {
  const [open, setOpen] = React.useState<number | null>(0);
  return (
    <div data-slot="chat-questions" className={cn('grid divide-y', className)} {...props}>
      {questions.map((q, i) => (
        <ChatQuestion key={i} attached={attached} agentName={agentName} question={q} collapsed={open !== i}
          onCollapsedChange={(shut) => setOpen(shut ? null : i)}
          onAnswer={(a) => onAnswer(i, a)} onDismiss={() => onDismiss(i)} />
      ))}
    </div>
  );
}

export { ChatQuestion, ChatQuestions };
