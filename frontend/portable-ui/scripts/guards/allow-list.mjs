// What may differ from the kit's guards (rules.mjs), each with its reason. An entry covers one rule in one file (or every file under a
// folder, `file` ending in `/`); with `max`, at most that many findings there, so the file takes no new ones.
//
// Add an entry only when the thing truly must differ, and say why in `reason` (what it is, and why the base widget does not fit). Work
// that is coming (another task converting it) is `TODO(#task): …`. An entry that no longer covers anything fails the suite: remove it.
const TODO_BUTTONS = 'TODO: plain buttons are being turned into the kit\'s Button; remove the entry when the file is done';

export const ALLOW_LIST = [
  // Overlays and layers that are deliberately not a base overlay (the overlay audit, 3 Dec 2026)
  { rule: 'create-portal', file: 'src/derived/split.tsx', reason: 'the drag ghost and drop zone while a pane is dragged: drawn over everything during the drag, not an overlay with an open and a close' },
  { rule: 'fixed-overlay', file: 'src/derived/views/frame.tsx', reason: 'a widget\'s full screen: the inline widget itself expanded into the top layer with its own scrim spring, not a modal over the page' },
  { rule: 'create-portal', file: 'src/derived/views/question.tsx', reason: 'a question\'s answer bar moved into the frame\'s bar slot (frame.bar): the same bar in another place, not an overlay' },
  { rule: 'create-portal', file: 'src/chat/annotations/annotations.tsx', reason: 'the floating Add to chat at a text selection (the kit\'s Button): it acts on press start, as a click would collapse the selection; a Popover would take focus and the selection with it' },

  // Sticky parts (3 Dec 2026: "no header is sticky on pages normally, some exceptions may exist for very limited cases").
  // The few that stay: what sticks inside its own scroll box (a table's axes, a list's group label), a bar at the foot of a
  // dialog or of what it edits (a composer), and a column beside the content on a wide screen only (lg, @3xl, @4xl: never on a
  // phone). Never a page's or a section's header: the page frame and every page let theirs scroll away.
  { rule: 'sticky', file: 'src/derived/file-view.tsx', reason: 'a CSV/table file\'s header row and row numbers stay while its rows scroll inside the table\'s own box: a data table\'s axes, not a page header' },
  { rule: 'sticky', file: 'src/derived/views/frame.css', reason: 'a doc table\'s header row (.ui-table th) stays while the table scrolls inside its own box: a data table\'s axis, not a page header' },

  // Screens that are not pages of the app's frame, so their h1 is their own

  // A data-slot given to the kit's Button (lost: Button marks itself data-slot="button"); the hook moves to its own data attribute

  // Plain <button>s that stay (3 Dec 2026): rows, cards and tiles pressed whole, covers stretched over a card, calendar cells,
  // swatches and radio rows, fields drawn as inputs, fold header rows. The TODO ones are in files other agents were working in.
  { rule: 'raw-button', file: 'src/derived/calendar.tsx', max: 1, reason: 'a month tile of the year view (its events listed inside)' },
  { rule: 'raw-button', file: 'src/derived/card.tsx', max: 1, reason: 'the card\'s title as its press target: ItemCard\'s own onPress' },
  { rule: 'raw-button', file: 'src/derived/date-picker.tsx', max: 1, reason: 'the date field, drawn as an input (like a SelectTrigger)' },
  { rule: 'raw-button', file: 'src/derived/entry.tsx', max: 1, reason: 'the entry\'s title as its fold trigger, stretched over the whole entry (after:inset-0)' },
  { rule: 'raw-button', file: 'src/derived/file-tile.tsx', max: 1, reason: 'the file tile\'s picture, its whole face' },
  { rule: 'raw-button', file: 'src/derived/lightbox.tsx', max: 1, reason: 'a picture tile of the gallery' },
  { rule: 'raw-button', file: 'src/derived/month-grid.tsx', max: 1, reason: 'a day cell of the month grid (roving focus across the grid)' },
  { rule: 'raw-button', file: 'src/derived/navigation.tsx', max: 1, reason: 'a breadcrumb pressed instead of followed, drawn as its link siblings' },
  { rule: 'raw-button', file: 'src/derived/notifications.tsx', max: 3, reason: 'a notification\'s control strip (parts of one bar), its count badge on the icon, and its whole-area cover' },
  { rule: 'raw-button', file: 'src/derived/panes/Workspace.tsx', max: 6, reason: `${TODO_BUTTONS} (the pane chrome (tabs with role=tab and drag, the strip's faces and open button, the phone's bar and open-pages cards); another agent's file)` },
  { rule: 'raw-button', file: 'src/derived/section.tsx', max: 1, reason: 'a section heading\'s own title as its fold toggle: it keeps the heading\'s type (a Button is text-sm medium)' },
  { rule: 'raw-button', file: 'src/derived/shortcuts/guide.tsx', max: 1, reason: 'a row of the shortcuts list (keys and what they do, on a subgrid)' },
  { rule: 'raw-button', file: 'src/derived/sidebar.tsx', max: 2, reason: 'a chapter\'s progress ring pressed as itself in a row that already lights on hover; the chapter\'s title row in its flyout, above its topic rows' },
  { rule: 'raw-button', file: 'src/derived/spaces.tsx', max: 6, reason: 'space tiles (a map of each space\'s panes), the lone space\'s name beside its tile (hidden, a second hit area), rows of the phone\'s spaces sheet, the card\'s whole-area cover and the New space tile' },
  { rule: 'raw-button', file: 'src/derived/step-rail.tsx', max: 1, reason: 'a segment of the step rail\'s bar' },
  { rule: 'raw-button', file: 'src/derived/timeline.tsx', max: 2, reason: 'the timeline\'s floating Today pill and edge markers on the track (11 px type, smaller than the smallest Button)' },
  { rule: 'raw-button', file: 'src/derived/views/question.tsx', max: 2, reason: 'an answer option row (OptionRow) and a card in the order list\'s pool' },
  { rule: 'raw-button', file: 'src/derived/wizard.tsx', max: 1, reason: 'a done step of the wizard\'s step line, drawn as the step (its mark and words)' },
  { rule: 'raw-button', file: 'src/chat/agent-message.tsx', max: 1, reason: 'the agent\'s avatar, pressed as itself to open its menu' },
  { rule: 'raw-button', file: 'src/chat/annotations/annotations.tsx', max: 5, reason: 'an annotation\'s numbered pin on the passage; the annotations bar\'s two parts (its "N to send" strip and its ×, one bar); a quoted passage block; an annotation row in the list' },
  { rule: 'raw-button', file: 'src/chat/chat-question.tsx', max: 1, reason: 'a radio option row of a question in the chat' },
  { rule: 'raw-button', file: 'src/chat/day-lanes.tsx', max: 1, reason: 'a lane\'s name cell, the grid\'s first column' },
  { rule: 'raw-button', file: 'src/chat/failed-mark.tsx', max: 1, reason: 'the failed mark itself: a status tile sized by its caller, its fill changing with its state' },
  { rule: 'raw-button', file: 'src/chat/finish-line.tsx', max: 1, reason: 'the finish line\'s own text, pressed to show it all (truncates across the row)' },
  { rule: 'raw-button', file: 'src/chat/image-editor/image-editor.tsx', max: 2, reason: 'a colour swatch and a stroke-width dot (radios of the editor\'s toolbar)' },
  { rule: 'raw-button', file: 'src/chat/markdown-composer.tsx', max: 1, reason: 'a 16 px toggle in the editor\'s margin beside a table: the smallest Button (24 px) does not fit there' },
  { rule: 'raw-button', file: 'src/chat/message-actions.tsx', max: 1, reason: 'a row of the phone\'s message action sheet' },
  { rule: 'raw-button', file: 'src/chat/message-list.tsx', max: 1, reason: 'the quoted message a reply is to, a quote block above it' },
  { rule: 'raw-button', file: 'src/chat/message-rail/rail-pane.tsx', max: 2, reason: 'rows of the message rail (a message, and the edge row that loads more), with the rail\'s roving focus' },
];
