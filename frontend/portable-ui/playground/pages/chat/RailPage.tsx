// Rail: the thread's side rail, carried over from the app as designed: a tick per message in
// its author's tone, a band for what is on screen, and on hover the pane of messages with the dock.
import * as React from 'react';
import { MessageList } from '../../../src/chat/message-list';
import { MessageRail } from '../../../src/chat/message-rail/message-rail';
import { Row, Section } from '../../parts';
import { RECENT, history, railOf } from './fixtures';

export function RailPage() {
  const [jumped, setJumped] = React.useState<string | null>(null);
  return (
    <>
      <Section title="In a thread" layer="chat">
        <p className="text-sm text-muted-foreground">The band follows the scroll; point at the rail to open its pane, press a row to jump there. The pane marks a new day, and an hour's gap within one, between its rows.</p>
        <div className="h-96 overflow-hidden rounded-xl border bg-background">
          <MessageList label="Thread with a rail" messages={[...history(60), ...RECENT]} me="me" myHandle="murillo" />
        </div>
      </Section>
      <Section title="On its own" layer="chat">
        {[8, 24, 80].map((n) => (
          <Row key={n} label={`${n} messages`}>
            <div className="relative h-56 w-24 rounded-md border bg-background">
              <MessageRail messages={railOf(history(n))} activeId={jumped} currentUserId="me" currentUsername="murillo" onJump={setJumped} />
            </div>
          </Row>
        ))}
        <Row label="Fewer than 8"><span className="text-sm text-muted-foreground">Nothing is drawn: the thread fits without one.</span></Row>
      </Section>
    </>
  );
}
