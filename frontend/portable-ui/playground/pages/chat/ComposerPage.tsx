// Composer: where a message to the agent is written. The Markdown composer (a format bar, and a
// formatted view that can be written in), and the plain one it is built on, in each state.
import * as React from 'react';
import { Composer, type ComposerAttachment } from '../../../src/chat/composer';
import { MarkdownComposer } from '../../../src/chat/markdown-composer';
import { Row, Section } from '../../parts';
import { TOOLS, SUGGEST, useFinishLineSample } from './fixtures';

export function ComposerPage() {
  const [md, setMd] = React.useState('Ship the **archive**, then:\n- [ ] record the video\n- [ ] open the MR');
  const [plain, setPlain] = React.useState('');
  const [files, setFiles] = React.useState<ComposerAttachment[]>([]);
  const finishLine = useFinishLineSample('The archive ships with its tests recorded and a video in the chat.');
  const plainLine = useFinishLineSample();
  const [mdFiles, setMdFiles] = React.useState<ComposerAttachment[]>([]);
  const noop = () => undefined;
  const later = { onQueue: () => undefined, picks: [{ label: 'In 1 hour', onPick: () => undefined }, { label: 'Tomorrow 9:00', onPick: () => undefined }], onSchedule: () => undefined };
  return (
    <>
      <Section title="Markdown composer" layer="chat">
        <p className="text-sm text-muted-foreground">Formatted shows the message as it will be read, and can be written in; the bar and its shortcuts work in both views.</p>
        <MarkdownComposer value={md} onValueChange={setMd} onSend={() => setMd('')} placeholder="Message the agent" later={later} attachments={mdFiles} onAttachmentsChange={setMdFiles} tools={TOOLS} suggest={SUGGEST} finishLine={finishLine} />
      </Section>
      <Section title="Composer" layer="chat">
        <Row label="Plain"><Composer className="w-full" value={plain} onValueChange={setPlain} onSend={() => setPlain('')} placeholder="Message the agent" attachments={files} onAttachmentsChange={setFiles} tools={TOOLS} suggest={SUGGEST} finishLine={plainLine} /></Row>
        <Row label="Send later"><Composer className="w-full" value="Run the e2e suite" onValueChange={() => undefined} onSend={() => undefined} later={later} onAttachmentsChange={noop} tools={TOOLS} /></Row>
        <Row label="Sending"><Composer className="w-full" value="Deploying now" onValueChange={() => undefined} onSend={() => undefined} sending onAttachmentsChange={noop} tools={TOOLS} /></Row>
        <Row label="Disabled"><Composer className="w-full" value="" onValueChange={() => undefined} onSend={() => undefined} disabledReason="The agent is offline: start the workspace to write." onAttachmentsChange={noop} tools={TOOLS} /></Row>
      </Section>
    </>
  );
}
