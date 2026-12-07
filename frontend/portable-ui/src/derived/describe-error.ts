// describeError: whatever was caught (an Error, a fetch that never reached the server, a response's
// status, a plain string) in words a person can act on: a title from what was being done ("Couldn't
// load the chat"), why, what to do, the technical line for Details, and whether trying again can
// help. ErrorBanner draws it; an app with its own error type passes its own `describe`.

export type ErrorKind = 'offline' | 'signed_out' | 'forbidden' | 'not_found' | 'conflict' | 'invalid' | 'rate_limited' | 'unavailable' | 'server' | 'unknown';

export interface DescribedError {
  kind: ErrorKind;
  title: string;
  reason: string;
  hint: string;
  /** The technical line: "HTTP 404 · GET /workspaces/12/chat/", or the exception's message. */
  code: string;
  retryable: boolean;
}

/** What an error from a server may carry: a status, a message, a method and a URL, a code of its own. */
interface Answered { status?: number; message?: string; method?: string; url?: string; code?: string }

const KINDS: Record<ErrorKind, { reason: string; hint: string; retryable: boolean }> = {
  offline: { reason: 'There is no connection to the server.', hint: 'Check the connection; it tries again when you are back.', retryable: true },
  signed_out: { reason: 'You are signed out.', hint: 'Sign in again to carry on.', retryable: false },
  forbidden: { reason: 'You don’t have access to this.', hint: 'Ask an owner for access.', retryable: false },
  not_found: { reason: 'It isn’t there any more, or the link is wrong.', hint: '', retryable: false },
  conflict: { reason: 'Somebody changed it meanwhile.', hint: 'Reload to see their change, then try again.', retryable: true },
  invalid: { reason: 'The server refused what was sent.', hint: '', retryable: false },
  rate_limited: { reason: 'Too many requests in a short time.', hint: 'Wait a moment, then try again.', retryable: true },
  unavailable: { reason: 'The server isn’t answering right now.', hint: 'Try again in a moment.', retryable: true },
  server: { reason: 'Something went wrong on the server.', hint: 'Try again; if it keeps failing, tell the team.', retryable: true },
  unknown: { reason: 'Something went wrong.', hint: '', retryable: true },
};

function kindOf(status: number | undefined, offline: boolean): ErrorKind {
  if (offline) return 'offline';
  if (status === undefined) return 'unknown';
  if (status === 401) return 'signed_out';
  if (status === 403) return 'forbidden';
  if (status === 404 || status === 410) return 'not_found';
  if (status === 409 || status === 412) return 'conflict';
  if (status === 400 || status === 422) return 'invalid';
  if (status === 429) return 'rate_limited';
  if (status === 502 || status === 503 || status === 504) return 'unavailable';
  if (status >= 500) return 'server';
  return 'unknown';
}

/** Whatever was caught, in words. `action` is what was being done, as a verb phrase: "load the chat". */
export function describeError(error: unknown, action?: string): DescribedError {
  const title = action ? `Couldn’t ${action}` : 'Something went wrong';
  if (typeof error === 'string') {
    // A plain message already written for people: it is the title, unless an action words it.
    return action ? { kind: 'unknown', title, reason: error, hint: '', code: '', retryable: true } : { kind: 'unknown', title: error, reason: '', hint: '', code: '', retryable: true };
  }
  const e = (error ?? {}) as Answered;
  // A fetch that never reached a server throws a TypeError; so does a browser that knows it is offline.
  const offline = (typeof navigator !== 'undefined' && navigator.onLine === false) || (error instanceof TypeError && /fetch|network/i.test(error.message));
  const kind = kindOf(typeof e.status === 'number' ? e.status : undefined, offline);
  const k = KINDS[kind];
  const code = typeof e.status === 'number'
    ? [`HTTP ${e.status}`, e.method && e.url ? `${e.method} ${e.url}` : e.url, e.code].filter(Boolean).join(' · ')
    : (typeof e.message === 'string' ? e.message : '');
  // A server's own message for a refused request (a field that is wrong) says more than ours.
  const reason = kind === 'invalid' && e.message ? e.message : k.reason;
  return { kind, title, reason, hint: k.hint, code, retryable: k.retryable };
}
