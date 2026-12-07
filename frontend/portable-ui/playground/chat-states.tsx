// The States view's the app pages: a table per widget set, each widget across by the states it can be in.
// The same sets as the components' The app pages (pages/chat/).
import { Trash2 } from 'lucide-react';
import { Composer } from '../src/chat/composer';
import { MarkdownComposer } from '../src/chat/markdown-composer';
import { TOOLS } from './pages/chat/fixtures';
import { MessageRow, type ChatMessage } from '../src/chat/message-list';
import { MessageRail } from '../src/chat/message-rail/message-rail';
import { ChatQuestion, type ChatQuestionData } from '../src/chat/chat-question';
import { MessageActions } from '../src/chat/message-actions';
import { AnnotationEditor, AnnotationPin, MessageQuote, QuoteTray, type PendingQuote, type SentQuote } from '../src/chat/annotations/annotations';
import { AttachmentTile } from '../src/chat/attachment-tile';
import { DayLanes, type DayLane } from '../src/chat/day-lanes';
import { type Matrix, tablesPage } from './matrix';
import type { PageEntry } from './Pages';
import { DRAWN, SAMPLE_SHOT, SHOT_SIZE, actionsFor, history, railOf } from './pages/chat/fixtures';
import { OpenRailPane, railDayAnchor } from './pages/chat/RailOpen';

const tables = (...ms: Matrix[]) => tablesPage(ms);
const noop = () => undefined;
/** A state the widget cannot be in. */
const Na = () => <span className="block p-2 text-muted-foreground">Does not apply</span>;
const AT = '2026-11-29T14:05:00Z';

/** AutoName in one of its states, held still for the States table. */

const message = (name: string, c: string): ChatMessage => {
  const base: ChatMessage = { id: `${name}-${c}`, kind: name === 'Person' || name === 'With reply' ? 'user' : name === 'Status' ? 'status' : 'agent', authorName: name === 'Person' || name === 'With reply' ? 'Murillo' : name === 'Status' ? 'The app' : 'Agent', authorId: 1, text: name === 'Status' ? 'Deploy **#214** finished.' : 'The archive is in.', createdAt: AT };
  if (c === 'Sending' || c === 'Failed') base.delivery = c.toLowerCase() as 'sending' | 'failed';
  if (name === 'With reply') base.replyTo = { id: 'x', authorName: 'Agent', text: 'Runs keep 30 days by default' };
  if (name === 'With annotations') base.quotes = [{ id: 'q', quotedText: '30 days', sourceMessageId: 'x', sourceAuthor: 'Agent', note: 'Make it 90' }];
  return base;
};

const SENT: SentQuote[] = [
  { id: 'a', quotedText: 'Runs keep 30 days by default', sourceMessageId: 'x', sourceAuthor: 'Agent', note: 'Make it 90 for the paid plan.' },
  { id: 'b', quotedText: '24 pass', sourceMessageId: 'y', sourceAuthor: 'Agent' },
];
const PENDING: PendingQuote[] = SENT.map((q) => ({ localId: q.id, quotedText: q.quotedText, sourceMessageId: q.sourceMessageId, sourceAuthor: q.sourceAuthor, note: q.note }));

const question = (c: string, two: boolean): ChatQuestionData => {
  const questions = two ? [{ question: 'Deploy now?', options: ['Yes', 'No'] }, { question: 'Which region?', options: ['eu-west-1', 'us-east-1'] }] : [{ question: 'Which database?', options: ['Postgres', 'MySQL'] }];
  const answers = c === 'Answered' ? Object.fromEntries(questions.map((q) => [q.question, q.options[0]])) : {};
  return { status: c === 'Answered' ? 'answered' : c === 'Dismissed' ? 'cancelled' : 'pending', questions, answers, answeredBy: c === 'Answered' || c === 'Dismissed' ? 'Murillo' : null, answeredAt: null };
};


export const CHAT_STATES: PageEntry[] = [
  {
    id: 'chat-messages', title: 'Message rows', group: 'Chat', wide: true,
    Page: tables({
      title: 'Message', columns: ['Sent', 'Sending', 'Failed', 'Highlighted'], align: 'start',
      rows: ['Agent', 'Person', 'Continued', 'With reply', 'With annotations', 'Status'].map((name) => ({
        name,
        // As in a thread: on the thread's own background, the row's own padding.
        cell: (c: string) => name === 'Status' && c !== 'Sent' ? <Na /> : (
          <div className="overflow-hidden rounded-lg border bg-background py-1"><MessageRow message={message(name, c)} head={name !== 'Continued'} highlighted={c === 'Highlighted'} onRetry={noop} onDiscard={noop} /></div>
        ),
      })),
    }, {
      // The app's ticks on a message to the agent: one grey on its way, two grey while it waits, two green once the agent has it.
      title: 'To the agent (ticks)', columns: ['On its way', 'Queued', 'Held', 'Read', 'Handled'], align: 'start',
      rows: ['Person', 'Continued'].map((name) => ({
        name,
        cell: (c: string) => {
          const toAgent = ({ 'On its way': 'pending', Queued: 'queued', Held: 'held', Read: 'delivered', Handled: 'handled' } as const)[c as 'Queued'];
          return <div className="overflow-hidden rounded-lg border bg-background py-1"><MessageRow message={{ ...message('Person', 'Sent'), toAgent }} agentName="Claude" head={name !== 'Continued'} /></div>;
        },
      })),
    }),
  },
  {
    id: 'chat-rail', title: 'Rail', group: 'Chat', wide: true,
    Page: tables(
      {
        title: 'Rail at rest, by how long the thread is', columns: ['7 (none)', '8', '24', '80'],
        rows: [{ name: 'Mixed authors', cell: (c: string) => <div className="relative h-48 w-16 rounded-md border bg-background"><MessageRail messages={railOf(history(parseInt(c, 10)))} activeId={null} currentUserId="me" currentUsername="murillo" onJump={noop} /></div> }],
      },
      {
        title: 'Pane open, held still: what the pane shows with a row pointed at', columns: ['Short thread', 'Long thread', 'A new day and a gap'],
        rows: [{ name: 'Pane', cell: (c: string) => {
          const messages = railOf(history(c === 'Short thread' ? 8 : 60));
          return <OpenRailPane messages={messages} anchor={c === 'A new day and a gap' ? railDayAnchor(messages) : Math.floor(messages.length / 2)} />;
        } }],
      },
    ),
  },
  {
    id: 'chat-annotations', title: 'Annotations', group: 'Chat', wide: true,
    Page: tables(
      { title: 'Pin', columns: ['Rest', 'Lit'], rows: [{ name: 'Pin', cell: (c: string) => <AnnotationPin number={1} lit={c === 'Lit'} /> }] },
      { title: 'Comment', columns: ['Empty', 'Written'], align: 'start', rows: [{ name: 'Editor', cell: (c: string) => <AnnotationEditor number={1} note={c === 'Written' ? 'Not for the free plan' : ''} onChange={noop} onDone={noop} onRemove={noop} /> }] },
      { title: 'Waiting to send (the chip)', columns: ['One', 'Two'], rows: [{ name: 'Chip', cell: (c: string) => <QuoteTray quotes={c === 'One' ? PENDING.slice(0, 1) : PENDING} onRemove={noop} onClear={noop} /> }] },
      {
        title: 'Sent with a message', columns: ['Full', 'Compact', 'Source gone'], align: 'start',
        rows: [{ name: 'Card', cell: (c: string) => <MessageQuote compact={c === 'Compact'} onCompactChange={noop} onJumpToSource={noop} quotes={c === 'Source gone' ? SENT.map((q) => ({ ...q, sourceMessageId: null })) : SENT} /> }],
      },
    ),
  },
  {
    id: 'chat-composer', title: 'Composer', group: 'Chat', wide: true,
    Page: tables(
      {
        title: 'Composer', columns: ['Empty', 'Written', 'Sending', 'Disabled'], align: 'start',
        rows: [false, true].map((later) => ({
          name: later ? 'Send later' : 'Plain',
          cell: (c: string) => <Composer value={c === 'Empty' || c === 'Disabled' ? '' : 'Ship it'} onValueChange={noop} onSend={noop}
            sending={c === 'Sending'} disabledReason={c === 'Disabled' ? 'The agent is offline' : undefined} later={later ? { onQueue: noop } : undefined} onAttachmentsChange={noop} tools={TOOLS} />,
        })),
      },
      {
        title: 'Markdown composer', columns: ['Empty', 'Written', 'Disabled'], align: 'start',
        rows: [{ name: 'Markdown', cell: (c: string) => <MarkdownComposer value={c === 'Written' ? 'Ship the **archive**' : ''} onValueChange={noop} onSend={noop} disabledReason={c === 'Disabled' ? 'The agent is offline' : undefined} onAttachmentsChange={noop} tools={TOOLS} /> }],
      },
    ),
  },
  {
    id: 'chat-attachments', title: 'Attachments', group: 'Chat', wide: true,
    Page: tables({
      title: 'Attachment tile', columns: ['Rest', 'Captioned', 'Marked', 'Uploading', 'Failed'], align: 'start',
      rows: (['Picture', 'File'] as const).map((name) => ({
        name,
        cell: (c: string) => name === 'File' && (c === 'Captioned' || c === 'Marked') ? <Na /> : (
          <ul className="flex p-2 pt-3">
            <AttachmentTile name={name === 'Picture' ? 'board.png' : 'release-notes.md'} size={24_000} previewUrl={name === 'Picture' ? SAMPLE_SHOT : undefined}
              caption={c === 'Captioned' ? 'After the archive' : undefined} layers={c === 'Marked' ? DRAWN : undefined} natural={SHOT_SIZE}
              upload={c === 'Uploading' ? { status: 'uploading', progress: 40 } : c === 'Failed' ? { status: 'error', progress: 40, error: 'The connection dropped' } : undefined}
              onCaptionChange={name === 'Picture' ? noop : undefined} onDraw={name === 'Picture' ? noop : undefined} onRetry={noop} onRemove={noop} />
          </ul>
        ),
      })),
    }),
  },
  {
    id: 'chat-question', title: 'Question card', group: 'Chat', wide: true,
    Page: tables({
      title: 'Question card', columns: ['One question', 'Two questions'], align: 'start',
      rows: ['Pending', 'Folded', 'Sending', 'Failed', 'Answered', 'Dismissed'].map((state) => ({
        name: state,
        cell: (c: string) => <ChatQuestion question={question(state, c === 'Two questions')} defaultCollapsed={state === 'Folded'} busy={state === 'Sending' ? 'answer' : null} error={state === 'Failed' ? 'Couldn’t send the answer' : undefined} onRetry={noop} onAnswer={noop} onDismiss={noop} />,
      })),
    }),
  },
  {
    id: 'chat-actions', title: 'Message actions', group: 'Chat', wide: true,
    Page: tables({
      title: 'Toolbar', columns: ['Rest'],
      rows: [
        { name: 'Reply, copy, link', cell: () => <MessageActions mode="toolbar" actions={actionsFor(message('Agent', 'Sent'))} /> },
        { name: 'With delete', cell: () => <MessageActions mode="toolbar" actions={[...actionsFor(message('Agent', 'Sent')), { id: 'del', label: 'Delete', icon: Trash2, destructive: true, onSelect: noop }]} /> },
      ],
    }),
  },
  {
    id: 'chat-day-lanes', title: 'Day lanes', group: 'Chat', wide: true,
    Page: tables({ title: 'A lane', columns: ['Working', 'Waiting for you', 'Idle', 'Nothing', 'A whole day, merged'], align: 'start', rows: (['Today, up to now', 'An earlier day'] as const).map((name) => ({ name, cell: (c: string) => {
      const spans: DayLane['spans'] = c === 'Working' ? [{ from: 9, to: 16, state: 'working' }] : c === 'Waiting for you' ? [{ from: 9, to: 13, state: 'working' }, { from: 13, to: 16, state: 'waiting' }] : c === 'Idle' ? [{ from: 9, to: 16, state: 'idle' }] : c === 'Nothing' ? [] : [{ from: 7, to: 11, state: 'working' }, { from: 11, to: 12, state: 'waiting' }, { from: 12, to: 15, state: 'working' }, { from: 15, to: 17, state: 'idle' }];
      return <DayLanes className="w-[30rem]" label={name} from={6} to={18} now={name === 'Today, up to now' ? 15 : null} lanes={[{ id: 'a', label: 'Planner', spans, marks: c === 'A whole day, merged' ? [{ at: 14, kind: 'merged', label: 'Merged' }] : [] }]} />;
    } })) }),
  },
];
