// The rail's pane drawn open and held still, for the States view: what a thread's rail shows once a row is pointed at, without the pointer.
import { RailPane } from '../../../src/chat/message-rail/rail-pane';
import { RAIL_PITCH, railKind, railMentionKind } from '../../../src/chat/message-rail/rail-math';
import { railTimeMarks } from '../../../src/chat/message-rail/rail-time';
import type { RailMessage } from '../../../src/chat/message-rail/types';

const LANE_H = 288;
const PANE_W = 260;
const read = (m: RailMessage) => ({ kind: railKind(m, { id: 'me', username: 'murillo' }), mention: railMentionKind(m.mentions, 'murillo'), relay: false });
const noop = () => undefined;

/**
 * The row to open on: one after a change of day with a long gap within a few rows of it, so the pane shows both separators; else the first row after a change of
 * day; else the middle.
 */
export function railDayAnchor(messages: readonly RailMessage[]): number {
  const marks = railTimeMarks(messages, Date.now());
  let firstDay = -1;
  for (let i = 1; i < messages.length; i++) {
    if (marks[i]?.kind !== 'day') continue;
    if (firstDay < 0) firstDay = i;
    for (let k = Math.max(0, i - 4); k <= Math.min(messages.length - 1, i + 4); k++) if (k !== i && marks[k]?.kind === 'gap') return i;
  }
  return firstDay < 0 ? Math.floor(messages.length / 2) : firstDay;
}

/** A rail's pane open on `anchor` (the row the pointer is on), held still. */
export function OpenRailPane({ messages, anchor }: { messages: readonly RailMessage[]; anchor: number }) {
  return (
    <div className="relative" style={{ width: PANE_W, height: LANE_H }}>
      <RailPane
        messages={messages} anchor={anchor} anchorY={LANE_H / 2} pointerY={null} mode="touch" pitch={RAIL_PITCH} lane={{ w: PANE_W, h: LANE_H }}
        insetRight={4} width={PANE_W} read={read} currentUsername="murillo" current={null} hoveredId={null} earlier={null} later={null}
        onJump={noop} onFocusLeft={noop} closing={false} windowAt={0} onClosed={noop} railId="" bandId="" reduced={false} still
      />
    </div>
  );
}
