// The playground: every base component and every derived one, live, on pages (PAGES, listed beside
// the page; a select over it on a phone) to try one by one (hover, focus, keyboard, menus, dialogs,
// toasts). A page's own file is in pages/ once it outgrows this one. The sidebar and the panes together are a
// fixture (src/derived/screen.fixture.tsx, src/derived/panes/Workspace.fixture.tsx). The bar at
// the top switches theme and frame size, and opens the Debug dialog (Debug.tsx). The theme and the
// page are in the URL (route.ts), the theme saved as well, so a link opens on what it was copied from.
import * as React from 'react';
import { setNotificationRoutes } from '../src/derived/notify';
import { applyTheme } from '../src/base/theme';
import { ThemeIcon } from '../src/base/theme-icon';
import { Maximize, Monitor, Smartphone, Tablet } from 'lucide-react';
import { Button } from '../src/base/button';
import { prefetch } from './later';
// Each page's code is fetched when it is first opened, and the rest in the background once a page has shown (PAGE_CODE, in the order
// of the list beside the page), so the next one opened draws at once.
const PAGE_CODE: (() => Promise<unknown>)[] = [];
const lazyPage = <K extends string>(load: () => Promise<Record<K, React.ComponentType>>, name: K) => {
  PAGE_CODE.push(load);
  return React.lazy(() => load().then((m) => ({ default: m[name] })));
};
const ColoursPage = lazyPage(() => import('./pages/ColoursPage'), 'ColoursPage');
const StatusPage = lazyPage(() => import('./pages/StatusPage'), 'StatusPage');
const InputsPage = lazyPage(() => import('./pages/InputsPage'), 'InputsPage');
const LayoutPage = lazyPage(() => import('./pages/LayoutPage'), 'LayoutPage');
const ContentPage = lazyPage(() => import('./pages/ContentPage'), 'ContentPage');
// The component pages (pages/ComponentPages.tsx), fetched when one is first opened.
const MotionPage = lazyPage(() => import('./pages/ComponentPages'), 'MotionPage');
const ButtonsPage = lazyPage(() => import('./pages/ComponentPages'), 'ButtonsPage');
const FieldsPage = lazyPage(() => import('./pages/ComponentPages'), 'FieldsPage');
const ChoicesPage = lazyPage(() => import('./pages/ComponentPages'), 'ChoicesPage');
const TabsPage = lazyPage(() => import('./pages/ComponentPages'), 'TabsPage');
const OverlaysPage = lazyPage(() => import('./pages/ComponentPages'), 'OverlaysPage');
const TablesPage = lazyPage(() => import('./pages/ComponentPages'), 'TablesPage');
const SkeletonPage = lazyPage(() => import('./pages/ComponentPages'), 'SkeletonPage');
const FormsPage = lazyPage(() => import('./pages/ComponentPages'), 'FormsPage');
const ChoiceRowPage = lazyPage(() => import('./pages/ComponentPages'), 'ChoiceRowPage');
const CodePage = lazyPage(() => import('./pages/ContentPage'), 'CodePage');
const NotificationsPage = lazyPage(() => import('./pages/ComponentPages'), 'NotificationsPage');
const AlertsPage = lazyPage(() => import('./pages/ComponentPages'), 'AlertsPage');
const MarksPage = lazyPage(() => import('./pages/ComponentPages'), 'MarksPage');
const CardsPage = lazyPage(() => import('./pages/ComponentPages'), 'CardsPage');
const LoadingPage = lazyPage(() => import('./pages/ComponentPages'), 'LoadingPage');
const LessonsPage = lazyPage(() => import('./pages/ComponentPages'), 'LessonsPage');
const ConversationPage = lazyPage(() => import('./pages/chat/ConversationPage'), 'ConversationPage');
const RailPage = lazyPage(() => import('./pages/chat/RailPage'), 'RailPage');
const AnnotationsPage = lazyPage(() => import('./pages/chat/AnnotationsPage'), 'AnnotationsPage');
const ComposerPage = lazyPage(() => import('./pages/chat/ComposerPage'), 'ComposerPage');
const AttachmentsPage = lazyPage(() => import('./pages/chat/AttachmentsPage'), 'AttachmentsPage');
const QuestionPage = lazyPage(() => import('./pages/chat/QuestionPage'), 'QuestionPage');
const ActionsPage = lazyPage(() => import('./pages/chat/ActionsPage'), 'ActionsPage');
import { PageLoading, Pages, type PageEntry } from './Pages';
const loadStates = () => import('./StatesView');
PAGE_CODE.push(loadStates);
const StatesView = React.lazy(() => loadStates().then((m) => ({ default: m.StatesView })));
import { Notifications } from '../src/derived/notifications';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../src/base/tooltip';
import { DebugButton, LayoutShifts } from './Debug';
import { useDebugSettings } from './debug-settings';
import { navigate, parseRoute, routeSearch, savedTheme, SIZE_HEIGHT, SIZE_WIDTH, SIZES, store, useRoute, type Size, type Theme } from './route';

export function App() {
  const route = useRoute();
  // the URL's theme wins; without it, what was saved (then the system's)
  const [chosenTheme, setChosenTheme] = React.useState<Theme>(savedTheme);
  const theme = route.theme ?? chosenTheme;
  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    // The page changes at once, no transition (base/theme.ts); React draws the button after.
    applyTheme(next);
    React.startTransition(() => setChosenTheme(next));
    store('pg/theme', next);
    if (route.theme) navigate({ ...route, theme: next }, 'replace');
  };
  const debug = useDebugSettings();
  React.useEffect(() => { applyTheme(theme); }, [theme]);
  // the other pages' code, while the browser has nothing else to do (later.tsx)
  React.useEffect(() => { prefetch([...new Set(PAGE_CODE)]); }, []);
  // Where clicking a notification goes, by its type (in the app: the job, the lesson, the inbox).
  React.useEffect(() => {
    setNotificationRoutes({
      error: () => { requestAnimationFrame(() => document.getElementById('alerts')?.scrollIntoView({ behavior: 'smooth', block: 'center' })); },
    });
  }, []);
  const content = route.view === 'states'
    ? <React.Suspense fallback={<PageLoading />}><StatesView page={route.page} /></React.Suspense>
    : <Pages pages={PAGES} groups={['Foundations', 'Base', 'Derived', 'Chat']} about={ABOUT} page={route.page} label="Pages" withSections />;
  // A window no wider than the chosen size (a real phone) draws the page itself: a frame would not fit.
  const roomy = useWider(route.size ? SIZE_WIDTH[route.size] + 32 : 0);
  // Inside the size frame: the page alone, at the frame's width (its own media queries apply).
  if (route.embed) {
    return (
      <TooltipProvider delayDuration={0}>
        <div className="flex h-dvh flex-col"><div className="min-h-0 flex-1">{content}</div><Notifications /></div>
      </TooltipProvider>
    );
  }
  return (
    <TooltipProvider delayDuration={0}>
      <div className="flex h-dvh flex-col">
        <header className="flex min-h-12 shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-b px-3 py-1.5 sm:flex-nowrap sm:px-4">
          <span aria-hidden className="size-6 rounded-md bg-foreground" />
          <strong className="hidden text-sm sm:block">Portable UI</strong>
          <Version />
          <ViewSwitch view={route.view} />
          <div className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
            <SizeSwitch size={route.size} />
            <DebugButton />
            <Button variant="ghost" size="icon-sm" aria-label={theme === 'light' ? 'Dark theme' : 'Light theme'} onClick={toggleTheme}>
              <ThemeIcon />
            </Button>
          </div>
        </header>
        <div className="min-h-0 flex-1">
          {route.size && roomy ? <SizeFrame size={route.size} theme={theme} /> : content}
        </div>
        <Notifications />
        {debug.layoutShifts && <LayoutShifts />}
      </div>
    </TooltipProvider>
  );
}

/** Whether the window is wider than `px` (always, for 0). */
function useWider(px: number) {
  const query = `(min-width: ${px}px)`;
  const [wider, setWider] = React.useState(() => !px || !!window.matchMedia?.(query).matches);
  React.useEffect(() => {
    const list = px ? window.matchMedia?.(query) : undefined;
    if (!list) { setWider(true); return; }
    const change = () => setWider(list.matches);
    change();
    list.addEventListener('change', change);
    return () => list.removeEventListener('change', change);
  }, [px, query]);
  return wider;
}

/** Components (every widget, live, on its own page) or States (each widget's variants by its states). */
function ViewSwitch({ view }: { view: 'states' | null }) {
  return (
    <nav aria-label="View" className="flex items-center rounded-lg border bg-muted p-0.5">
      {([[null, 'Components'], ['states', 'States']] as const).map(([v, name]) => (
        <a key={name} href={routeSearch({ ...parseRoute(location.search), view: v, page: null })} aria-current={view === v ? 'page' : undefined}
          onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); navigate({ view: v, page: null }); }}
          className="rounded-md px-2 py-1 text-xs font-medium text-muted-foreground outline-none hover:text-foreground aria-[current=page]:bg-selected aria-[current=page]:text-foreground aria-[current=page]:shadow-xs ui-focus">
          {name}
        </a>
      ))}
    </nav>
  );
}

const SIZE_LABEL: Record<Size, string> = { phone: 'Phone', tablet: 'Tablet', desktop: 'Desktop' };

/** Fit (the whole window) or a device width: the playground is then drawn in a frame that wide. */
function SizeSwitch({ size }: { size: Size | null }) {
  return (
    <div role="group" aria-label="Width" className="hidden items-center rounded-lg border bg-muted p-0.5 sm:flex">
      {([null, ...SIZES] as (Size | null)[]).map((s) => (
        <Button key={s ?? 'fit'} type="button" variant="ghost" size="xs" aria-pressed={size === s} title={s ? `${SIZE_LABEL[s]} · ${SIZE_WIDTH[s]}px wide` : 'The whole window'}
          onClick={() => navigate({ ...parseRoute(location.search), size: s }, 'replace')}
          className="text-muted-foreground hover:text-foreground aria-pressed:bg-selected aria-pressed:text-foreground aria-pressed:shadow-xs aria-pressed:hover:bg-selected">
          {s === 'phone' ? <Smartphone aria-hidden className="size-3.5" /> : s === 'tablet' ? <Tablet aria-hidden className="size-3.5" /> : s === 'desktop' ? <Monitor aria-hidden className="size-3.5" /> : <Maximize aria-hidden className="size-3.5" />}
          <span className="hidden lg:inline">{s ? SIZE_LABEL[s] : 'Fit'}</span>
        </Button>
      ))}
    </div>
  );
}

/** The playground at a device's size: itself, in a frame that wide (and, for a phone or a tablet, that
 *  tall), so the components' own phone and tablet layouts (their media queries) apply, as they would
 *  on that device. A phone or a tablet is a touch screen: a mouse in the frame is a finger (touch.ts). */
function SizeFrame({ size, theme }: { size: Size; theme: Theme }) {
  const here = parseRoute(location.search);
  const touch = size !== 'desktop';
  const src = `${location.pathname}${routeSearch({ ...here, theme, size: null, embed: touch ? 'touch' : '1' })}`;
  const tall = SIZE_HEIGHT[size];
  return (
    <div className="flex h-full justify-center overflow-auto bg-muted p-4">
      <div className="flex h-full shrink-0 flex-col gap-1.5" style={{ width: SIZE_WIDTH[size], maxHeight: tall ? tall + 24 : undefined }}>
        <span className="text-center font-mono text-[11px] text-muted-foreground">
          {SIZE_LABEL[size]} · {tall ? `${SIZE_WIDTH[size]} × ${tall}` : `${SIZE_WIDTH[size]}px`}{touch && ' · touch: the mouse is a finger'}
        </span>
        <iframe key={theme} title={`The playground at ${SIZE_WIDTH[size]}px`} src={src} className="min-h-0 flex-1 rounded-xl border bg-background shadow-sm" />
      </div>
    </div>
  );
}

/** Which build this is: the package version, and the commit and time it was built from. */
function Version() {
  const built = new Date(__PG_BUILT__);
  const when = built.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} data-testid="version" className="rounded-md border px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/35">
          v{__PG_VERSION__}{__PG_COMMIT__ ? <span className="hidden sm:inline"> · {__PG_COMMIT__}</span> : null}
        </span>
      </TooltipTrigger>
      <TooltipContent side="bottom">portable-ui {__PG_VERSION__}{__PG_COMMIT__ ? ` · commit ${__PG_COMMIT__}` : ''} · built {when}</TooltipContent>
    </Tooltip>
  );
}

// ------------------------------------------------------------------ components

/** The spring core (lib/motion) on its own: drag the puck and flick it. Where it lands is where the
 *  flick would carry it, and it gets there at the speed it was let go with. Grab it mid-flight. */
export const PAGES: PageEntry[] = [
  { id: 'colours', title: 'Colours', group: 'Foundations', Page: ColoursPage },
  { id: 'motion', title: 'Motion', group: 'Foundations', Page: MotionPage },
  { id: 'buttons', title: 'Buttons', group: 'Base', Page: ButtonsPage },
  { id: 'fields', title: 'Fields', group: 'Base', Page: FieldsPage },
  { id: 'choices', title: 'Choices', group: 'Base', Page: ChoicesPage },
  { id: 'choice-row', title: 'Choice row, accordion', group: 'Base', Page: ChoiceRowPage },
  { id: 'code', title: 'Code, diff', group: 'Base', Page: CodePage },
  { id: 'overlays', title: 'Overlays', group: 'Base', Page: OverlaysPage },
  { id: 'tables', title: 'Tables', group: 'Base', Page: TablesPage },
  { id: 'skeleton', title: 'Skeleton', group: 'Base', Page: SkeletonPage },
  { id: 'forms', title: 'Forms', group: 'Derived', Page: FormsPage },
  { id: 'inputs', title: 'Inputs: number, date, files…', group: 'Derived', Page: InputsPage },
  { id: 'tabs', title: 'Tabs, filter chips', group: 'Derived', Page: TabsPage },
  { id: 'notifications', title: 'Notifications', group: 'Derived', Page: NotificationsPage },
  { id: 'alerts', title: 'Alerts', group: 'Derived', Page: AlertsPage },
  { id: 'marks', title: 'Marks', group: 'Derived', Page: MarksPage },
  { id: 'cards', title: 'Cards, stats', group: 'Derived', Page: CardsPage },
  { id: 'loading', title: 'Loading', group: 'Derived', Page: LoadingPage },
  { id: 'layout', title: 'Layout, lists, text', group: 'Derived', Page: LayoutPage },
  { id: 'status', title: 'Status, errors', group: 'Derived', Page: StatusPage },
  { id: 'content', title: 'Content, media', group: 'Derived', Page: ContentPage },
  { id: 'conversation', about: 'The thread with the agent as it is used: rows, the rail, annotations, message actions and the Markdown composer together.', title: 'Conversation', group: 'Chat', Page: ConversationPage },
  { id: 'rail', about: "The thread's side rail: a tick per message in its author's tone, a band for what is on screen, and a pane of messages on hover.", title: 'Rail', group: 'Chat', Page: RailPage },
  { id: 'annotations', about: 'Passages of messages marked and commented on, sent with the next message: pins beside the line, the chip in the composer, and the card on the sent message.', title: 'Annotations', group: 'Chat', Page: AnnotationsPage },
  { id: 'composer', about: 'Where a message to the agent is written: the Markdown composer with its format bar and editable formatted view, and the plain composer it is built on.', title: 'Composer', group: 'Chat', Page: ComposerPage },
  { id: 'attachments', about: "Files waiting in the composer (a picture takes a caption and marks), and the image editor a picture's pencil opens.", title: 'Attachments, image editor', group: 'Chat', Page: AttachmentsPage },
  { id: 'question', about: 'What an agent asks the team: one question per page, answered with a tap, with a note on the last.', title: 'Question card', group: 'Chat', Page: QuestionPage },
  { id: 'actions', about: 'What can be done to a message: a bar over the row on hover, a sheet on a phone.', title: 'Message actions', group: 'Chat', Page: ActionsPage },
  { id: 'lessons', title: 'Lesson widgets', group: 'Derived', Page: LessonsPage },
];
const ABOUT: Record<string, string> = {
  Foundations: 'The tokens and the motion every component is drawn with.',
  Base: 'The fewest single controls (shadcn/ui’s, with their Radix behaviour, restyled), each alone.',
  Derived: 'Everything composed from base components and from each other.',
  Chat: 'The chat kit, a page per set: the conversation, its rail and annotations, the composer, attachments and image editor, question cards and message actions.',
};
