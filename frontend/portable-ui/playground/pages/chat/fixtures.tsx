// What the app pages and their States show: a thread with the agent (long enough for the rail), a
// question, marks on a picture, and the files and pictures waiting in a composer.
import * as React from 'react';
import { AtSign, Copy, Link2, Reply, SquareSlash } from 'lucide-react';
import { ComposerTool } from '../../../src/chat/composer';
import type { ComposerSuggest } from '../../../src/chat/composer-suggest';
import type { ComposerFinishLine } from '../../../src/chat/finish-line';
import type { ChatMessage } from '../../../src/chat/message-list';
import type { MessageAction } from '../../../src/chat/message-actions';
import type { ChatQuestionData } from '../../../src/chat/chat-question';
import { readAgentMessage } from '../../../src/chat/agent-message';
import type { ImageLayer } from '../../../src/chat/image-editor/image-layers';
import type { RailMessage } from '../../../src/chat/message-rail/types';
import type { LightboxItem } from '../../../src/derived/lightbox';
import { SAMPLE_SHOT } from './sample-shot';

export { SAMPLE_SHOT };

export const PICTURE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="#f4f4f5"/><rect x="24" y="24" width="272" height="28" rx="6" fill="#2563eb"/><rect x="24" y="68" width="180" height="12" rx="4" fill="#a1a1aa"/><rect x="24" y="90" width="220" height="12" rx="4" fill="#d4d4d8"/></svg>')}`;

export const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();

export const QUESTION: ChatQuestionData = { status: 'pending', questions: [{ question: 'Which database?', options: ['Postgres', 'MySQL'] }], answers: {}, answeredBy: null, answeredAt: null };
export const TWO_QUESTIONS: ChatQuestionData = {
  status: 'pending', questions: [{ question: 'Deploy now?', options: ['Yes', 'No'] }, { question: 'Which region?', options: ['eu-west-1', 'us-east-1'] }], answers: {}, answeredBy: null, answeredAt: null,
};

// Earlier in the thread: enough messages for the rail to show.
const LINES = ['Can the runs keep their history?', 'Yes: I will archive them instead of deleting.', 'Where does the archive live?', 'In the same bucket, under archive/.', 'Good. Keep the logs too.', 'Logs are kept with each run.', '@murillo should old runs be compressed?', 'Yes, gzip them.', 'Done: 812 runs compressed, 4.1 GB saved.', 'Nice.'];
/** What the app posts in both chats when one agent messages another's (backend agentmessages.py `deliver`). */
export const PEER_SENT = '📨 **To the agent of "Planner"** (straight through):\n\nA correction to my point 2, now that I have checked it: you are right, and I was wrong. A one-doc build emits no shared chunks, so each page carries the runtime in its own script.\n\nRevisits are fast only because of the browser cache.';
export const PEER_FROM = '📨 **From the agent of "Planner"** (straight through):\n\nThanks for checking. That matches what we see. I have filed splitting the runtime out as a follow-up on our board.';
/** Minutes between a message and the one before it: mostly a few, now and then an hour or more, so the pane's separators (a new day, an hour's gap) show. */
const GAP_MIN = [14, 6, 52, 9, 75, 4, 18, 240, 11, 33, 7, 128, 5, 21, 60, 3];
export const history = (n: number): ChatMessage[] => {
  // Counted back from the newest of them, 27 hours ago: about two days for sixty messages.
  const at: number[] = [];
  let t = Date.now() - 27 * 3600_000;
  for (let i = n - 1; i >= 0; i--) {
    at[i] = t;
    t -= GAP_MIN[i % GAP_MIN.length] * 60_000;
  }
  return Array.from({ length: n }, (_, i) => {
    // Now and then a message between this project's agent and another's, as the app posts it: drawn as its card, sky on the rail.
    if (i % 12 === 7 || i % 12 === 10) {
      const sent = i % 12 === 7;
      return { id: `h${i}`, kind: 'agent', authorName: sent ? 'Agent' : 'Planner · agent', authorId: sent ? 'agent' : 'planner', text: sent ? PEER_SENT : PEER_FROM, createdAt: new Date(at[i]).toISOString() };
    }
    const agent = i % 3 !== 0;
    return {
      id: `h${i}`, kind: agent ? 'agent' : 'user', authorName: agent ? 'Agent' : i % 2 ? 'Sara' : 'Murillo', authorId: agent ? 'agent' : i % 2 ? 'sara' : 'me',
      text: LINES[i % LINES.length], createdAt: new Date(at[i]).toISOString(),
      mentions: LINES[i % LINES.length].includes('@murillo') ? [{ handle: 'murillo', kind: 'user' }] : undefined,
    };
  });
};

/** The latest of the thread: a reply, a status line, a picture, a failed send. */
export const RECENT: ChatMessage[] = [
  { id: '1', kind: 'user', authorName: 'Murillo', authorId: 'me', text: 'Can the runs keep their history?', createdAt: new Date(Date.now() - 26 * 3600_000).toISOString(), toAgent: 'delivered' },
  { id: '2', kind: 'agent', authorName: 'Agent', authorId: 'claude', text: 'Yes: I will archive them instead of deleting.', createdAt: new Date(Date.now() - 26 * 3600_000 + 60_000).toISOString() },
  { id: '3', kind: 'status', authorName: 'The app', authorId: null, text: 'Deploy **#214** finished: web and api are up.', createdAt: ago(42) },
  { id: '4', kind: 'agent', authorName: 'Agent', authorId: 'claude', text: 'The archive is in. Runs keep `30` days by default; here is the board:', createdAt: ago(12), attachments: [{ name: 'run-board.svg', kind: 'image', url: PICTURE, size: 2_400 }] },
  { id: '5', kind: 'agent', authorName: 'Agent', authorId: 'claude', text: 'Tests: **24 pass**.', createdAt: ago(11) },
  { id: '6', kind: 'user', authorName: 'Murillo', authorId: 'me', text: 'Make it 90 days for the paid plan.', createdAt: ago(4), toAgent: 'queued', replyTo: { id: '4', authorName: 'Agent', text: 'The archive is in. Runs keep 30 days by default' } },
  { id: '7', kind: 'user', authorName: 'Murillo', authorId: 'me', text: 'And show it on the settings page', createdAt: ago(3), delivery: 'failed' },
];

/** Two grouped workspaces' chats (GroupView): each has its own messages, and the messages between their agents, each copy in both
 *  chats with the same link. One exchange is early, so in a short window its other half is off screen. */
/** The app's line for a message between agents, in the sender's chat (`to`) or the receiver's. */
export const agentLine = (to: boolean, peer: string, how: string, body: string) => `📨 **${to ? 'To' : 'From'} the agent of "${peer}"** (${how}):\n\n${body}`;
/** What the second workspace's agent wants to send the first's, waiting on a person (GroupView's approval card). */
export const GROUP_WAITING = 'The split runtime is live on the docs preview. Could you load three lessons on a throttled phone and send me the timings for the first open and a revisit?';

export function groupThreads(a: string, b: string): [ChatMessage[], ChatMessage[]] {
  const line = agentLine;
  const own = (ws: string, n: number, from: number): ChatMessage[] => Array.from({ length: n }, (_, i) => {
    const agent = i % 2 === 1;
    return { id: `${ws}-o${from + i}`, kind: agent ? 'agent' : 'user', authorName: agent ? 'Claude' : 'Murillo', authorId: agent ? 'agent' : 'me', text: LINES[(from + i) % LINES.length], createdAt: ago(300 - (from + i) * 7) };
  });
  const pair = (link: string, fromA: boolean, minAgo: number, body: string, how = 'straight through'): [ChatMessage, ChatMessage] => {
    const sent = (ws: string, peer: string): ChatMessage => ({ id: `${ws}-${link}`, kind: 'agent', authorName: 'Claude', authorId: 'agent', text: line(true, peer, how, body), createdAt: ago(minAgo), peerLink: link });
    const got = (ws: string, peer: string): ChatMessage => ({ id: `${ws}-${link}`, kind: 'agent', authorName: `${peer} · agent`, authorId: `peer-${peer}`, text: line(false, peer, how, body), createdAt: ago(minAgo), peerLink: link });
    return fromA ? [sent('a', b), got('b', a)] : [got('a', b), sent('b', a)];
  };
  const p1 = pair('x1', false, 250, 'A correction to my point 2, now that I have checked it: you are right, and I was wrong. A one-doc build emits no shared chunks, so each page carries the runtime in its own script.\n\nRevisits are fast only because of the browser cache.');
  const p2 = pair('x2', true, 120, 'Thanks for checking. That matches what we see. I have filed splitting the runtime out as a follow-up on our board (not started).', 'approved by Murillo');
  const p3 = pair('x3', false, 20, 'Splitting the runtime out is in: each page now loads **8–9 KB** of its own script and shares the rest. Worth a look on your lessons.');
  const at = (ms: ChatMessage[]) => ms.sort((x, y) => Date.parse(x.createdAt) - Date.parse(y.createdAt));
  return [
    at([...own('a', 6, 0), p1[0], ...own('a', 10, 6), p2[0], ...own('a', 4, 16), p3[0]]),
    at([...own('b', 3, 2), p1[1], ...own('b', 2, 9), p2[1], ...own('b', 12, 11), p3[1], ...own('b', 2, 30)]),
  ];
}

export const railOf = (ms: readonly ChatMessage[]): RailMessage[] => ms.map((m) => ({ id: m.id, author: m.authorName, authorId: m.authorId, text: m.text, kind: m.kind, mentions: m.mentions, createdAt: m.createdAt, peer: readAgentMessage(m.text, m.kind !== 'user') }));

export const actionsFor = (m: ChatMessage, onReply: (text: string) => void = () => undefined): MessageAction[] => [
  { id: 'reply', label: 'Reply', icon: Reply, onSelect: () => onReply(`> ${m.text.split('\n')[0]}\n\n`) },
  { id: 'copy', label: 'Copy text', icon: Copy, onSelect: () => void navigator.clipboard?.writeText(m.text) },
  { id: 'link', label: 'Copy link', icon: Link2, onSelect: () => undefined },
];

/** Marks on SAMPLE_SHOT: a circle, an arrow, a text, and an annotation (hidden). */
export const DRAWN: ImageLayer[] = [
  { id: 's1', type: 'ellipse', color: '#ef4444', width: 0.006, points: [[0.455, 0.12], [0.73, 0.35]] },
  { id: 's2', type: 'arrow', color: '#f59e0b', width: 0.006, points: [[0.62, 0.62], [0.8, 0.4]] },
  { id: 's3', type: 'text', color: '#f59e0b', size: 0.03, text: 'fails since Tuesday', points: [[0.5, 0.64]] },
  { id: 's4', type: 'text', color: '#3b82f6', size: 0.03, text: 'check the audit log first', points: [[0.2, 0.9]], annotation: true, opacity: 0 },
];
export const SHOT_SIZE = { width: 1280, height: 800 };

/** SAMPLE_SHOT as a PNG file, as if picked from a disk (the editor marks up PNG, JPEG, WebP, GIF and AVIF). */
export async function sampleFile(name = 'run-board.png'): Promise<File> {
  const img = new Image();
  img.src = SAMPLE_SHOT;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = SHOT_SIZE.width;
  canvas.height = SHOT_SIZE.height;
  canvas.getContext('2d')!.drawImage(img, 0, 0);
  const blob = await new Promise<Blob>((done) => canvas.toBlob((b) => done(b!), 'image/png'));
  return new File([blob], name, { type: 'image/png' });
}

/** The send row's tools in the playground: @ and / put at the caret, as the app's mention and command pickers would start. */
export const TOOLS = (insert: (text: string) => void) => (
  <>
    <ComposerTool label="Mention" shortcut="@" onClick={() => insert('@')}><AtSign /></ComposerTool>
    <ComposerTool label="Commands" shortcut="/" onClick={() => insert('/')}><SquareSlash /></ComposerTool>
  </>
);

/** Who can be mentioned and the chat's commands, for the composer's autocomplete in the playground. */
export const SUGGEST: ComposerSuggest = {
  mentions: [
    { value: 'agent', label: 'The agent', hint: 'Whichever agent this workspace runs', kind: 'agent' },
    { value: 'claude', label: 'Claude', hint: 'Agent', kind: 'agent' },
    { value: 'murillo', label: 'Murillo', hint: 'Owner', kind: 'person' },
    { value: 'sara', label: 'Sara', hint: 'Member', kind: 'person' },
    { value: 'devmustafa4', label: 'Mustafa', hint: 'Owner', kind: 'person' },
  ],
  commands: [
    { value: 'addtask', label: 'Add a task', hint: 'To the task board', kind: 'command' },
    { value: 'goal', label: 'Finish line', hint: 'What must be true when the work is done', kind: 'command' },
    { value: 'deploy', label: 'Deploy', hint: 'A preview of this branch', kind: 'command' },
    { value: 'video', label: 'Record a video', hint: 'Of the feature working', kind: 'command' },
    { value: 'compact', label: 'Compact', hint: 'The agent’s context', kind: 'command' },
  ],
};

/** A finish line that lives in the page: set, changed and stopped for real. */
export function useFinishLineSample(initial: string | null = null): ComposerFinishLine {
  const [text, setText] = React.useState<string | null>(initial);
  const [at, setAt] = React.useState(() => Date.now());
  const mins = Math.round((Date.now() - at) / 60000);
  return {
    text, status: `Set by Murillo ${mins < 1 ? 'just now' : `${mins} min ago`}. The agent keeps working until this is true, then reports in the chat.`,
    onSet: (t) => { setText(t); setAt(Date.now()); }, onStop: () => setText(null),
  };
}

/** A sample file: the Blob (read as it is, no fetch) and an address for Download. */
const blobOf = (text: string, type: string) => { const file = new Blob([text], { type }); return { url: URL.createObjectURL(file), file }; };
let made: LightboxItem[] | null = null;
/** One file of each kind the viewer draws, as a message would carry them (made once, as object URLs). */
export function sampleFiles(): LightboxItem[] {
  if (made) return made;
  const md = `# Release notes\n\nRuns now keep **90 days** of history on the paid plan.\n\n![The run board](${PICTURE})\n\n- Archive instead of delete\n- [x] Tests recorded\n\n| Plan | Days |\n| --- | --- |\n| Free | 30 |\n| Paid | 90 |\n`;
  const csv = ['job,status,runs,duration (s)', ...['nightly-backup,passed', 'site-audit,failed', 'deploy-preview,passed', 'archive-runs,passed', '"sync-docs, eu",passed', 'e2e,failed']
    .map((r, i) => `${r},${12 + i * 7},${(41.5 + i * 13.25).toFixed(2)}`)].join('\n');
  const json = JSON.stringify({ plan: 'paid', retention: { days: 90, archive: true }, jobs: ['nightly-backup', 'site-audit'] });
  const code = "export function retention(plan: 'free' | 'paid'): number {\n  // Paid keeps three times as long.\n  return plan === 'paid' ? 90 : 30;\n}\n";
  const log = Array.from({ length: 40 }, (_, i) => `2026-11-29T10:${String(i).padStart(2, '0')}:00Z  run ${1200 + i}  ${i % 9 === 4 ? 'FAILED  site-audit: timeout' : 'ok'}`).join('\n');
  made = [
    { name: 'run-board.svg', kind: 'image', url: PICTURE, size: 2_400 },
    { name: 'release-notes.md', ...blobOf(md, 'text/markdown'), size: md.length, caption: 'What ships today' },
    { name: 'runs-export.csv', ...blobOf(csv, 'text/csv'), size: csv.length },
    { name: 'retention.json', ...blobOf(json, 'application/json'), size: json.length },
    { name: 'retention.ts', ...blobOf(code, 'text/plain'), size: code.length },
    { name: 'runs.log', ...blobOf(log, 'text/plain'), size: log.length },
    { name: 'backup.tar.gz', ...blobOf('x', 'application/gzip'), size: 81_000_000 },
  ];
  return made;
}
