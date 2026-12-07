// Conversation: the thread with the agent as it is used, with everything together: rows,
// the rail, annotations, message actions, and the Markdown composer under it.
import * as React from 'react';
import { ChoiceRow, ChoiceRowItem } from '../../../src/base/choice-row';
import { MessageList, type ChatMessage, type MessageListHandle } from '../../../src/chat/message-list';
import { MessageActions } from '../../../src/chat/message-actions';
import { MarkdownComposer } from '../../../src/chat/markdown-composer';
import type { ComposerAttachment } from '../../../src/chat/composer';
import { QuoteTray, type PendingQuote } from '../../../src/chat/annotations/annotations';
import { Bot } from 'lucide-react';
import { Section } from '../../parts';
import { RECENT, TOOLS, actionsFor, history, SUGGEST, useFinishLineSample } from './fixtures';

const START: ChatMessage[] = [...history(30), ...RECENT];
// A long thread, to try the virtual list on: only the rows near the screen are drawn.
const LONG: ChatMessage[] = [...history(1000), ...RECENT];

export function ConversationPage() {
  const [messages, setMessages] = React.useState(START);
  const [draft, setDraft] = React.useState('');
  const [quotes, setQuotes] = React.useState<PendingQuote[]>([]);
  const [litQuote, setLitQuote] = React.useState<string | null>(null);
  const [files, setFiles] = React.useState<ComposerAttachment[]>([]);
  const finishLine = useFinishLineSample('#12 to #15 are done with their tests recorded, and pushed. #16 is delayed with what it waits for.');
  const list = React.useRef<MessageListHandle>(null);
  const send = () => {
    const id = String(Date.now());
    setMessages((ms) => [...ms, {
      id, kind: 'user', authorName: 'Murillo', authorId: 'me', text: draft.trim(), createdAt: new Date().toISOString(), delivery: 'sending',
      quotes: quotes.map((q) => ({ id: q.localId, quotedText: q.quotedText, sourceMessageId: q.sourceMessageId, sourceAuthor: q.sourceAuthor, note: q.note || undefined })),
      attachments: files.map((a) => ({ name: a.file.name, size: a.file.size, caption: a.caption })),
    }]);
    setDraft(''); setFiles([]); setQuotes([]);
    setTimeout(() => setMessages((ms) => ms.map((m) => (m.id === id ? { ...m, delivery: 'sent' } : m))), 900);
  };
  return (
    <>
      <Section title="Conversation" layer="chat">
        <p className="text-sm text-muted-foreground">Select words in a message to annotate them; point at the rail on the right to see the whole thread.</p>
        <ChoiceRow size="sm" aria-label="Thread" value={messages.length > 500 ? 'long' : 'short'} onValueChange={(v) => setMessages(v === 'long' ? LONG : START)} className="mb-3">
          <ChoiceRowItem value="short" count={START.length}>A day's thread</ChoiceRowItem>
          <ChoiceRowItem value="long" count={LONG.length}>A long thread</ChoiceRowItem>
        </ChoiceRow>
        <div className="grid h-[38rem] grid-cols-[minmax(0,1fr)] grid-rows-[1fr_auto] overflow-hidden rounded-xl border bg-background">
          <MessageList ref={list} quotes={quotes} onQuotesChange={setQuotes} litQuote={litQuote} label="Chat with the agent" messages={messages} me="me" myHandle="murillo"
            botMark={<Bot size={18} aria-hidden="true" />}
            renderActions={(m) => (m.kind === 'status' ? null : <MessageActions mode="toolbar" actions={actionsFor(m, setDraft)} />)}
            onRetry={(m) => setMessages((ms) => ms.map((x) => (x.id === m.id ? { ...x, delivery: 'sent' } : x)))}
            onDiscard={(m) => setMessages((ms) => ms.filter((x) => x.id !== m.id))} />
          <div className="p-3 pt-0">
            <MarkdownComposer value={draft} onValueChange={setDraft} onSend={send} placeholder="Message the agent" attachments={files} onAttachmentsChange={setFiles}
              tray={<QuoteTray quotes={quotes} onRemove={(id) => setQuotes(quotes.filter((q) => q.localId !== id))} onClear={() => setQuotes([])}
                onEdit={(id, note) => setQuotes(quotes.map((q) => (q.localId === id ? { ...q, note } : q)))} onPoint={setLitQuote} onShow={(id) => list.current?.showQuote(id)} />}
              later={{ onQueue: send, picks: [{ label: 'In 1 hour', onPick: send }, { label: 'Tomorrow 9:00', onPick: send }], onSchedule: send }} tools={TOOLS} suggest={SUGGEST} finishLine={finishLine} />
          </div>
        </div>
      </Section>
    </>
  );
}
