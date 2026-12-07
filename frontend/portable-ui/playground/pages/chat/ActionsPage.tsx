// Message actions: what can be done to a message: a bar over the row on hover, a sheet on a phone.
import * as React from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '../../../src/base/button';
import { MessageActions } from '../../../src/chat/message-actions';
import { Row, Section } from '../../parts';
import { RECENT, actionsFor } from './fixtures';

export function ActionsPage() {
  const [sheet, setSheet] = React.useState(false);
  const m = RECENT[3];
  return (
    <Section title="Message actions" layer="chat">
      <Row label="Toolbar"><MessageActions mode="toolbar" actions={actionsFor(m)} /></Row>
      <Row label="With delete"><MessageActions mode="toolbar" actions={[...actionsFor(m), { id: 'del', label: 'Delete', icon: Trash2, destructive: true, onSelect: () => undefined }]} /></Row>
      <Row label="Sheet"><Button size="sm" variant="outline" onClick={() => setSheet(true)}>Open on a phone</Button></Row>
      <MessageActions mode="sheet" open={sheet} onOpenChange={setSheet} author="Agent" preview={m.text} actions={[...actionsFor(m), { id: 'del', label: 'Delete', icon: Trash2, destructive: true, onSelect: () => undefined }]} />
    </Section>
  );
}
