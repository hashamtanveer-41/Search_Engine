// Annotations: passages of messages marked and commented on, sent with the next message. In a
// thread: select words, Add to chat, write a comment; a pin beside the line, the chip in the composer, and
// once sent, a card over the message whose passages go back to where they were marked.
import * as React from 'react';
import { MessageList, type ChatMessage, type MessageListHandle } from '../../../src/chat/message-list';
import type { ComposerAttachment } from '../../../src/chat/composer';
import { MarkdownComposer } from '../../../src/chat/markdown-composer';
import { AnnotationEditor, AnnotationPin, MessageQuote, QuoteTray, type PendingQuote } from '../../../src/chat/annotations/annotations';
import { Row, Section } from '../../parts';
import { RECENT, TOOLS, SUGGEST, useFinishLineSample } from './fixtures';

const THREAD: ChatMessage[] = RECENT.slice(2, 6);
const SENT = [
  { id: 'a', quotedText: 'Runs keep 30 days by default', sourceMessageId: '4', sourceAuthor: 'Agent', note: 'Make it 90 for the paid plan.' },
  { id: 'b', quotedText: '24 pass', sourceMessageId: '5', sourceAuthor: 'Agent' },
  { id: 'c', quotedText: 'An older message, since deleted', sourceMessageId: null, sourceAuthor: 'Agent', note: 'Still reads, but goes nowhere.' },
];
const PENDING: PendingQuote[] = SENT.map((q) => ({ localId: q.id, quotedText: q.quotedText, sourceMessageId: q.sourceMessageId, sourceAuthor: q.sourceAuthor, note: q.note }));

export function AnnotationsPage() {
  const [quotes, setQuotes] = React.useState<PendingQuote[]>([]);
  const [draft, setDraft] = React.useState('');
  const [files, setFiles] = React.useState<ComposerAttachment[]>([]);
  const finishLine = useFinishLineSample();
  const [lit, setLit] = React.useState<string | null>(null);
  const [note, setNote] = React.useState('Not for the free plan');
  const [compact, setCompact] = React.useState(false);
  const list = React.useRef<MessageListHandle>(null);
  return (
    <>
      <Section title="In a thread" layer="chat">
        <p className="text-sm text-muted-foreground">Select words in a message, press Add to chat, and write a comment.</p>
        <div className="grid grid-rows-[auto_auto] overflow-hidden rounded-xl border bg-background">
          <MessageList ref={list} rail={false} label="Thread to annotate" messages={THREAD} me="me" quotes={quotes} onQuotesChange={setQuotes} litQuote={lit} className="max-h-96" />
          <div className="p-3 pt-0">
            <MarkdownComposer value={draft} onValueChange={setDraft} onSend={() => { setQuotes([]); setDraft(''); setFiles([]); }} placeholder="Message the agent"
              attachments={files} onAttachmentsChange={setFiles} tools={TOOLS} suggest={SUGGEST} finishLine={finishLine} later={{ onQueue: () => setQuotes([]), onSchedule: () => setQuotes([]) }}
              tray={<QuoteTray quotes={quotes} onRemove={(id) => setQuotes(quotes.filter((q) => q.localId !== id))} onClear={() => setQuotes([])}
                onEdit={(id, n) => setQuotes(quotes.map((q) => (q.localId === id ? { ...q, note: n } : q)))} onPoint={setLit} onShow={(id) => list.current?.showQuote(id)} />} />
          </div>
        </div>
      </Section>
      <Section title="Pieces" layer="chat">
        <Row label="Pins"><AnnotationPin number={1} /><AnnotationPin number={2} lit /><AnnotationPin number={12} /></Row>
        <Row label="Comment"><AnnotationEditor number={1} note={note} onChange={setNote} onDone={() => undefined} onRemove={() => setNote('')} className="w-96" /></Row>
        <Row label="Chip"><QuoteTray quotes={PENDING} onRemove={() => undefined} onClear={() => undefined} onEdit={() => undefined} /></Row>
        <Row label="Sent">
          <MessageQuote quotes={SENT} onJumpToSource={() => undefined} onShowAll={() => undefined} compact={compact} onCompactChange={setCompact} className="w-[28rem]" />
        </Row>
      </Section>
    </>
  );
}
