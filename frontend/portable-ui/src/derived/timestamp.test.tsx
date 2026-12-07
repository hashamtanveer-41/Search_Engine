// A time's words: the formatters are made once per locale and form, and what they write is unchanged.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatTime, relativeTime } from './timestamp';

afterEach(() => vi.restoreAllMocks());

const AT = Date.UTC(2026, 11, 4, 9, 30);

describe('Timestamp formatters', () => {
  it('a date written many times makes its formatter once', () => {
    const made = vi.spyOn(Intl, 'DateTimeFormat');
    const words = Array.from({ length: 5 }, () => formatTime(AT, 'date', 'en-GB'));
    expect(new Set(words)).toEqual(new Set(['4 Dec 2026']));
    expect(made).toHaveBeenCalledTimes(1);
    formatTime(AT, 'time', 'en-GB');
    expect(made).toHaveBeenCalledTimes(2);
  });

  it('a relative time written many times makes its formatter once, and still says the same', () => {
    const rtf = new Intl.RelativeTimeFormat('en-GB', { numeric: 'auto', style: 'short' });
    const made = vi.spyOn(Intl, 'RelativeTimeFormat');
    expect(relativeTime(AT - 3 * 3_600_000, AT, 'en-GB')).toBe(rtf.format(-3, 'hour'));
    expect(relativeTime(AT - 2 * 86_400_000, AT, 'en-GB')).toBe(rtf.format(-2, 'day'));
    expect(relativeTime(AT - 10_000, AT, 'en-GB')).toBe('just now');
    expect(made).toHaveBeenCalledTimes(1);
  });
});
