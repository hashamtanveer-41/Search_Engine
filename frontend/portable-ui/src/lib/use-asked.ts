// A form a view opens because its page's address asked for it (the classic app's /form/<name> addresses, sent on to the new
// pages with ?open=…): `asked` is what was asked ('new', an item's id…), opened once `ready(asked)` says the view can draw it (an item
// to edit is in the list), and only once for each value, so a list that reloads does not open it again after it was closed.
import * as React from 'react';

export function useAsked(asked: string | null | undefined, ready: (asked: string) => boolean, open: (asked: string) => void): void {
  const done = React.useRef<string | null>(null);
  const can = !!asked && ready(asked);
  const openRef = React.useRef(open);
  openRef.current = open;
  React.useEffect(() => {
    if (!asked || !can || done.current === asked) return;
    done.current = asked;
    openRef.current(asked);
  }, [asked, can]);
}
