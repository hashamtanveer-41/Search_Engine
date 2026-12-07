// Asking a server for a list's items when the list opens (a hook: what shows meanwhile is <Loading>).
// Every opening asks again, nothing before the first. With `cache` (the default) the last answer stays
// on show while the next is asked for; without, each opening starts from nothing. An answer to an
// older question is dropped; one that fails says so in `error`.
import * as React from 'react';

type ServerList<T> = { items: T[] | undefined; loading: boolean; error: unknown };

function useServerList<T>(open: boolean, load: () => Promise<T[]>, { cache = true }: { cache?: boolean } = {}): ServerList<T> {
  const loadRef = React.useRef(load);
  loadRef.current = load;
  // Which opening this is (counted as it renders, so the very render that opens it is already a wait).
  const opening = React.useRef(0);
  const wasOpen = React.useRef(false);
  if (open && !wasOpen.current) opening.current++;
  wasOpen.current = open;
  const [answer, setAnswer] = React.useState<{ items?: T[]; error?: unknown; opening: number }>({ opening: 0 });
  React.useEffect(() => {
    if (!open) return;
    const asked = opening.current;
    loadRef.current().then(
      (items) => { if (asked === opening.current) setAnswer({ items, opening: asked }); },
      (error) => { if (asked === opening.current) setAnswer((a) => ({ items: a.items, error, opening: asked })); },
    );
  }, [open]);
  const answered = answer.opening === opening.current;
  return {
    items: answered || cache ? answer.items : undefined,
    loading: open && !answered,
    error: answered ? answer.error : undefined,
  };
}

export { useServerList };
export type { ServerList };
