// The States view, in its own file: every widget's tables (and the chat kit's they draw) are fetched
// only when the view is opened, not with the first page.
import { Pages } from './Pages';
import { STATES, STATES_ABOUT } from './States';

export function StatesView({ page }: { page: string | null }) {
  return <Pages pages={STATES} groups={['Base', 'Derived', 'Chat']} about={STATES_ABOUT} page={page} label="Widgets" />;
}
