import * as React from 'react';

/** The value while `live`, and the last live one once it is not. A dialog opened by a nullable value is closed by setting it to null,
 *  but it is still drawn while it closes: drawn from the held value, its words stay to the end instead of going blank or saying
 *  "undefined". `live` is "the value is set" unless given (the Dialog holds its content while `open` is false). */
export function useHeld<T>(value: T, live: boolean = value != null): T {
  const held = React.useRef(value);
  React.useLayoutEffect(() => { if (live) held.current = value; });
  return live ? value : held.current;
}

/** A key for a form opened by a value: it changes each time the value is set from nothing (the form starts afresh, its last draft
 *  gone) and holds while it is cleared, so the form keeps its words as its dialog closes. */
export function useOpenKey(value: unknown): number {
  const [was, setWas] = React.useState(value != null);
  const [count, setCount] = React.useState(value != null ? 1 : 0);
  const now = value != null;
  if (now !== was) {
    setWas(now);
    if (now) setCount(count + 1);
  }
  return now && !was ? count + 1 : count;
}
