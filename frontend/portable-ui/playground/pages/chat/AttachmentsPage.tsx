// Attachments: files waiting in the composer, and the image editor a picture's pencil opens.
// A picture takes a caption and marks (layers kept beside it, never burned in); any file can be taken off.
import * as React from 'react';
import { Button } from '../../../src/base/button';
import { Composer, attachmentOf, type ComposerAttachment } from '../../../src/chat/composer';
import { AttachmentTile } from '../../../src/chat/attachment-tile';
import { ImageEditor } from '../../../src/chat/image-editor/image-editor';
import type { ImageLayer } from '../../../src/chat/image-editor/image-layers';
import { Row, Section } from '../../parts';
import { AttachmentGallery } from '../../../src/derived/lightbox';
import { DRAWN, SAMPLE_SHOT, SHOT_SIZE, sampleFile, sampleFiles } from './fixtures';

export function AttachmentsPage() {
  const [files, setFiles] = React.useState<ComposerAttachment[]>([]);
  const [draft, setDraft] = React.useState('Here is the board, see the marks');
  const [open, setOpen] = React.useState(false);
  const [layers, setLayers] = React.useState<readonly ImageLayer[]>(DRAWN);
  React.useEffect(() => {
    let live = true;
    sampleFile().then((shot) => {
      if (!live) return;
      setFiles([
        { ...attachmentOf(shot), caption: 'The board after the archive', layers: DRAWN, natural: SHOT_SIZE },
        attachmentOf(new File(['# Notes\n'], 'release-notes.md', { type: 'text/markdown' })),
        attachmentOf(new File([new Uint8Array(48_000)], 'runs-export.csv', { type: 'text/csv' })),
      ]);
    }, () => undefined);
    return () => { live = false; };
  }, []);
  return (
    <>
      <Section title="In the composer" layer="chat">
        <p className="text-sm text-muted-foreground">Point at a picture for its pencil (mark up) and caption; × takes any file off. Drop or paste more.</p>
        <Composer value={draft} onValueChange={setDraft} onSend={() => { setDraft(''); setFiles([]); }} placeholder="Message the agent" attachments={files} onAttachmentsChange={setFiles} />
      </Section>
      <Section title="Tiles" layer="chat">
        <Row label="Picture">
          <ul className="flex flex-wrap gap-4 pt-2">
            <AttachmentTile name="board.png" size={240_000} previewUrl={SAMPLE_SHOT} onCaptionChange={() => undefined} onDraw={() => undefined} onRemove={() => undefined} />
            <AttachmentTile name="board.png" size={240_000} previewUrl={SAMPLE_SHOT} caption="After the archive" layers={DRAWN} natural={SHOT_SIZE} onCaptionChange={() => undefined} onDraw={() => undefined} onRemove={() => undefined} />
            <AttachmentTile name="board.png" size={240_000} previewUrl={SAMPLE_SHOT} upload={{ status: 'uploading', progress: 40 }} onRemove={() => undefined} />
            <AttachmentTile name="board.png" size={240_000} previewUrl={SAMPLE_SHOT} upload={{ status: 'error', progress: 60, error: 'The connection dropped' }} onRetry={() => undefined} onRemove={() => undefined} />
          </ul>
        </Row>
        <Row label="File">
          <ul className="flex flex-wrap gap-4 pt-2">
            <AttachmentTile name="release-notes.md" size={1_200} onRemove={() => undefined} />
            <AttachmentTile name="runs-export.csv" size={48_000} upload={{ status: 'uploading', progress: 72 }} onRemove={() => undefined} />
            <AttachmentTile name="backup.tar.gz" size={81_000_000} upload={{ status: 'error', progress: 10, error: 'Too large' }} onRetry={() => undefined} onRemove={() => undefined} />
          </ul>
        </Row>
      </Section>
      <Section title="Sent with a message" layer="chat">
        <p className="text-sm text-muted-foreground">Press a file to view it: a picture, Markdown formatted with its pictures (or its source), a CSV as a table, JSON laid out, code and a log with line numbers; anything else to download.</p>
        <AttachmentGallery items={sampleFiles()} />
      </Section>
      <Section title="Image editor" layer="chat">
        <p className="text-sm text-muted-foreground">Tools down the rail (V selects, P pen, A arrow, B box, C circle, T text, N annotation; 1–6 colours); the layers on the right.</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" data-open-editor="" onClick={() => setOpen(true)}>Mark up a picture</Button>
          <span className="text-sm text-muted-foreground">{layers.length} marks</span>
        </div>
        <ImageEditor open={open} src={SAMPLE_SHOT} name="run-board.png" layers={layers} onClose={() => setOpen(false)} onSave={(l) => { setLayers(l); setOpen(false); }} />
      </Section>
    </>
  );
}
