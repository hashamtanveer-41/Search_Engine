# portable-ui

A React component library, and a playground that shows it. It is shadcn/ui components restyled (Inter, black and white with semantic
colour, marks), plus panes, a sidebar, charts, a board, a chat kit (a conversation with agents) and the small pieces they are built from. It ships as TypeScript and CSS
source, so the app that uses it builds it, and it has no ties to any one app.

## Use it

Copy this folder into the project (say `vendor/portable-ui`) and depend on it:

```json
"dependencies": { "portable-ui": "file:vendor/portable-ui" }
```

The app needs:

- `react` and `react-dom` 19 (peers);
- Tailwind CSS v4 (with Vite, `@tailwindcss/vite`), and `@import 'portable-ui/styles.css';` once in its CSS;
- with Vite, `resolve: { dedupe: ['react', 'react-dom'] }`, so a second React never gets in through this folder's own `node_modules`.

Import from `portable-ui/base` (the single controls), `portable-ui/derived` (everything composed from them) and `portable-ui/chat` (the chat kit, built from both).

## Playground

```sh
npm run dev:playground      # installs once, then http://127.0.0.1:5174
npm run build:playground    # a static build in dist/playground
```

The playground shows every component, to try hover, focus, keyboard, menus, dialogs and toasts. The bar at the top switches light/dark and the frame size (phone, tablet, desktop), and between its two views:

- **Components** (the default): a page per set, live, grouped Foundations, Base, Derived and Chat (`playground/App.tsx`, the pages in `playground/pages/` and `playground/pages/chat/`).
- **States** (`?view=states`): a table per widget, each variant across by every state it can be in (rest, hover, pressed, focus, selected, disabled, loading, failed…), held still so they can be compared (`playground/States.tsx` for Base and Derived, `playground/chat-states.tsx` for Chat, `playground/states/foundations.tsx`; tables drawn by `playground/matrix.tsx`). It loads only when opened (`StatesView.tsx`).

`?page=<id>` opens one page or table in either view.

How it is drawn is a link (`playground/route.ts`): `?theme=dark` wins over the saved theme (then the saved one, then the system's; the fixture view does the same), and `?size=phone` draws it in a frame that wide. A saved choice is used only while it is still valid.

`?fixture=<component>[&case=<name>][&bare]` shows one fixture set or case alone (`?fixtures` lists them, and any problem in the fixture files, such as one id defined twice: the first is kept). A component or case that isn't there says **Not found**. `npm run shot` screenshots and records cases from it, and `npm run shot -- --app "theme=dark"` the playground itself at a link; it exits 2 when what it was asked for didn't draw.

The bug button in the bar opens **Debug** (`playground/Debug.tsx`, saved per browser as `pg/debug`): stop skipping off-screen frames, reduce motion or slow every animation 5×, outline layout shifts with a running score, turn the page helpers off (on reload), and forget the playground's storage. The playground's side of these is `playground/debug-settings.ts`; the app never sets it.

## Layout

| Folder | What is in it |
| --- | --- |
| `src/base/` | The fewest single controls, each standing alone: [shadcn/ui](https://ui.shadcn.com)'s (new-york-v4), copied in with their Radix behaviour and restyled: button, input, textarea, label, select, checkbox, radio group, switch, slider, toggle, toggle group, accordion, collapsible, tooltip, popover, dropdown menu, dialog, sheet, progress, skeleton, kbd, avatar, separator, scroll area, table; plus the kit's own singles: `card.tsx`, `chip.tsx`, `count.tsx`, `choice-row.tsx` (the segmented row Tabs is built on), `code-block.tsx`, `diff.tsx`, `fold.tsx`, `color-icon.tsx`, `scroll-arrows.tsx`, and behaviours every control shares (`press.ts`, `scrub.ts`, `truncation.ts`, `scroll-fades.ts`, `theme.ts`, `syntax.ts`). Base never imports derived (`base/layers.test.ts` holds it to that): anything that needs another widget is derived. |
| `src/derived/` | Everything composed from base (composition first). Pages and layout: `page.tsx` (every page is a `Page`), `page-header.tsx`, `section.tsx`, `split.tsx`, `panes/`, `sidebar.tsx`, `nav-sidebar.tsx`, `navigation.tsx`, `list.tsx`, `entry.tsx`, `card.tsx`. Forms and inputs: `field.tsx`, `search-input.tsx`, `combobox.tsx`, `multi-select.tsx`, `number-field.tsx`, `password-field.tsx`, `date-picker.tsx`, `time-picker.tsx`, `file-input.tsx`, `copy-field.tsx`, `inline-field.tsx`, `key-value-editor.tsx`, `tabs.tsx`, `filter-chips.tsx`, `wizard.tsx`. Status: `notify.ts` + `notifications.tsx`, `alert.tsx`, `banner.tsx`, `error-banner.tsx`, `status-dot.tsx`, `state-badge.tsx`, `mark.tsx`, `spinner.tsx`, `loading.tsx`, `empty.tsx`. Data and content: `board.tsx`, `charts.tsx`, `mini-charts.tsx`, `stat.tsx`, `stat-tile.tsx`, `timeline.tsx`, `calendar.tsx`, `month-grid.tsx`, `markdown.tsx`, `code.tsx`, `diff-view.tsx`, `log-viewer.tsx`, `file-tile.tsx`, `lightbox.tsx`; `widgets/` (callout, question, lesson blocks), `views/` and `shortcuts/`. |
| `src/chat/` | The chat kit: a conversation with agents, built from base and derived. `message-list.tsx` (the thread), `agent-message.tsx`, `failed-mark.tsx`, `message-actions.tsx`, `chat-question.tsx` (the question card), `message-rail/` (the side rail), `annotations/`, `composer.tsx`, `markdown-composer.tsx`, `composer-suggest.tsx` (@ and /), `attachment-tile.tsx`, `image-editor/`, `finish-line.tsx`, `run-transcript.tsx` + `tool-views.ts` (an agent's run, step by step), `day-lanes.tsx`, `state-word.tsx`, `tab-glyph.tsx`, `workspace-name.tsx` (takes the app's own agent mark), `about-popover.tsx`; Markdown helpers `markdown-format.ts`, `markdown-marks.ts`, `dom-markdown.ts`. |
| `src/lib/`, `src/keys/` | Motion springs, the colour standard (`palette.ts`), tones, states and kinds, held state for closing overlays; keyboard combos and the `Keys` hint. |
| `src/styles.css` | The Tailwind v4 theme: tokens for light and dark, the semantic colours, motion, toasts. |
| `playground/` | The Vite app behind `npm run dev:playground`: the Components and States views, the fixture view (`?fixture=`), Debug. |
| `scripts/` | `shot.mjs` (screenshots of fixtures and pages), `measure-panes.mjs`, `check-dropdown-motion.mjs`, and `guards/`: the kit's rules for code that uses it (`npm run check:guards`; one file: `npm run guard -- <file>`; exceptions with their reason in `guards/allow-list.mjs`). |

## Design rules

- **Font:** Inter, and Geist Mono for numbers, counts and keys.
- **Black and white, with semantic colour** only where it means something: green right/done, amber caution/draft/due, red wrong/failed, blue information/running/"you are here". In lessons: blue definitions, violet theorems, teal intuition/examples, amber "watch out", green takeaways.
- **Shape (0.13):** layered surfaces, a grey canvas under white tiles (cards, panes, fields), lifted greys in the dark; 4px corners on controls, 6 to 8 on tiles; controls flat (no drop shadow) and 32px tall with semibold labels; only what floats (menus, popovers, dialogs, toasts) casts a soft two-part shadow. An app's rail (`NavSidebar` collapsed) shows each place as its icon over its name, the current one blue with a bar on the rail's edge.
- **Fields:** filled, with a bottom edge darker than the rest. Focused, a 2px bar grows along that edge from where the text cursor landed, across (the centre for a field with no cursor); it is the field's focus, so the outline stays as it is and no ring is drawn. Invalid: the outline stays too, and only the bottom edge and its bar are red.
- **Pop-ups grow out of their trigger, in place:** a menu, select, popover or list starts as its trigger's box (a select's list, laid over the trigger, grows round the chosen row) or as a line along the trigger's edge, and its edges travel out to its own; what is in it never moves, and nothing slides or fades. Closing, it goes back into the trigger; a select closed on a choice slides the chosen row onto the trigger as it closes in on it, so the trigger's new text is what it ends as. Tooltips only fade, 4px off their side. Dialogs rise 14px into place as they fade in.
- **Press:** a button's label (text and icons) sinks a little and a 2px edge is drawn inside it, its own fill darkened (an outline button's border thickens inward, in its label's colour), at once on the way down; the button keeps its size and fill. Ghost buttons take a fill; links dim.
- **Switch:** an outlined pill when off, a filled one when on, with a small round knob that slides and never changes shape. Its fill, outline and knob colour follow where the knob is, so one held or turned round half way is half way; held down, the knob grows.
- **Tabs:** a row of labels with a bar under the current one (the current label semibold); the bar slides between tabs and stretches toward a press. The pill on a grey track is `variant="pill"`, as the segmented control's.
- **Marks, not badges:** an icon on a tinted rounded-square tile, never text inside; the words are in a tooltip that opens at once on hover and on keyboard focus. Counts sit on the corner. Every state has its own icon, so marks read without colour.
- **Motion is snappy (0.13):** the springs come to rest in 210 to 270ms, most of the move in the first 100ms, with at most a 1.4% overshoot; a state change (colour, hover, tick) takes 140ms; menus and popovers open in 120ms and close in 80ms, and one closing takes no clicks, so what is under it answers at once. Nothing waits on an animation. Every motion can still be stopped or turned round mid-way from where it is, at the speed it had, and the states between are real (a switch's knob held half way, the tab pill between two tabs). Checkbox ticks draw themselves, radio dots spring in, the tab pill slides between tabs, accordion panels rise in; all of it stands still under reduced motion.
- **Waiting** (29 Nov 2026): base `Skeleton` holds the place of what loads (`<Skeleton loading={!student} className="h-5 w-40">{student?.name}</Skeleton>`): a pulsing block, or a `placeholder` (any JSX), while loading, then its children in the same box. In development it is an error when what loads takes another size or spills out of the box; `allowResize` makes it a warning. A list from a server is the plain widget composed with derived `Loading` (one row a `--row-height` high saying what it waits for, any JSX, shimmering; only while nothing is there yet) and `LoadingStrip` (a thin bar sweeping along the top of the box while items already there are updated; the combobox's `busy`). `useServerList` asks when the list opens; `cache` (default) keeps the last answer on show while it asks again. A dropdown's `SelectPlaceholder` is its first row while nothing is chosen, so it opens on the trigger and stays until a value is chosen. Base widgets take any JSX, not only text (an option, a trigger, a button, a tab).
- **Notifications** (`notify()` in `derived/notify.ts`, shown by `<Notifications />`): top right, one stack per type (errors first, then warnings, success, info). A stack collapses under its newest notification, with up to two peeking out and a +N pill for the rest, and opens under the pointer or keyboard, showing its top 5 (+N for the rest; click for all). Only the notifications on show count down (the front one collapsed, every listed one opened), so none expires unseen; the one under the pointer stops (not its whole stack). A notification presses like a button (what is in it sinks and its outline darkens, held for as long as it is held, dragging too) and can be dragged sideways: past 90px or with a flick it leaves, otherwise it springs back. Clicking a notification runs its `onClick`, else its type's route (`setNotificationRoutes`). An identical notification (type, title, description, action) is counted on the open one instead: a count on its icon's top-right corner (in the icon's place when it has none), and it comes to the front with its time started over; clicking the badge splits it back into one notification per arrival, each with its own time. Dragged away, a notification leaves the way it was dragged. An opened stack of two or more can be cleared at once. Each notification says when it arrived ("just now", "4 min ago", "yesterday 14:05"; the full date on hover).
- **Press feedback** (`installPressFeedback()` in `base/press.ts`, call once): every button, as under Press above, and where each field's focus bar grows from. All ease back on release. Nothing re-lays out and nothing moves.
- **Focus** (all but fields): a 3px ring at 35% of the ring colour (red for invalid and destructive, a mark's own colour for marks); bordered elements also darken their border. Inset where the element fills a row or sits in something that clips (accordion rows, sidebar lessons, pane tabs); menu items keep their highlight instead.
- **Motion rules:** one curve family (`--ease-settle`, and `--ease-pop` for small things appearing); almost everything is a transition, so a click mid-way redirects it from where it is (tab indicator, accordion, sidebar chapters, solution spoilers, panes, toasts). Keyframes only for one-offs (press feedback, a toast's time bar).
- **Tabs (macOS-style):** the indicator moves on press; dragged, it follows the pointer freely and can sit between two tabs, then settles on the one nearest the pointer (the end tab when let go beyond the list). The line variant stretches toward the press, leading edge first. Tabs have no focus ring: the indicator shows focus.
- **Panes sit flush:** one hairline between them; the pane you are in has a blue line on its tab.
- **Scrub** (`useScrub()` in `base/scrub.ts`): press anywhere along a row of stops and the nearest is chosen; hold and drag, the indicator follows the pointer freely; let go, it settles on the nearest (the end one past either end). Tabs and a code listing's current line use it.
- **Scroll fades:** every scrolling surface fades at an edge it can scroll past, growing over the first 28px; both axes, corners blended; a sticky table header stays sharp (styles.css, CSS scroll timelines; `data-no-scroll-fade` opts out).
- **Cut-off text** (`installTruncationTips()` in `base/truncation.ts`, call once): anything ending in an ellipsis or clamped shows its full text in a tooltip on hover or focus.
- **View lock** (`derived/views/view-lock.tsx`): graphs, plots, maps and 3D views do not zoom, pan or turn until unlocked; a try shakes the lock and lights the widget for a second. Scrolling containers have no lock.
- **Questions:** as tall as their content; the bar says what to do, then how it went (tinted), with the next thing to press; hint and solution are header tools; a set goes one question at a time with progress segments and never resizes.
- **Widgets while loading** hold their size (the height they last rendered at, else a typical one for their kind). About and Details open as a sheet over the page.

## Checks

```sh
npm test              # vitest (jsdom): every widget's rules, the chat kit, the playground's pages and tables
npm run typecheck
npm run check:guards  # the kit's rules for code built on it: overlays from base, Button for every press, pages with Page, no sticky…
```

## 0.14.0

- The chat kit (`src/chat`, `portable-ui/chat`): the thread, its rail and annotations, the composers, attachments and the image editor, the question card, message actions, a run's transcript.
- Many new derived widgets (pages, inputs, status, data and content: see Layout); Tabs is derived, on base `ChoiceRow` (which replaces Segmented).
- Inter replaces Figtree.
- The playground has two views: Components and States.
- Guards (`scripts/guards`) check code built on the kit.

Third-party code and licences: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
