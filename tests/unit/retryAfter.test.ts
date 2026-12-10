import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseRetryAfter } from '../../src/utils/retryAfter.ts';

// 2026-11-06 08:48:07 UTC, 90 seconds before 08:49:37.
const NOW = Date.UTC(2026, 10, 6, 8, 48, 7);

describe('parseRetryAfter: delay-seconds', () => {
  for (const [value, expected] of [
    ['120', 120],
    ['007', 7],
    [' 30 ', 30],
    ['1', 1],
  ] as const) {
    it(`reads ${JSON.stringify(value)} as ${expected}`, () => {
      assert.equal(parseRetryAfter(value, NOW), expected);
    });
  }

  for (const value of ['0', '000', '-1', '+5', '1.5', '10s', '', '   ', '1 2', '9007199254740993', null, undefined]) {
    it(`rejects ${JSON.stringify(value)}`, () => {
      assert.equal(parseRetryAfter(value, NOW), null);
    });
  }
});

describe('parseRetryAfter: IMF-fixdate', () => {
  it('returns the seconds until a future date', () => {
    assert.equal(parseRetryAfter('Fri, 06 Nov 2026 08:49:37 GMT', NOW), 90);
  });

  it('rounds a partial second up', () => {
    assert.equal(parseRetryAfter('Fri, 06 Nov 2026 08:49:37 GMT', Date.UTC(2026, 10, 6, 8, 49, 35, 500)), 2);
  });

  it('returns null for a date equal to now', () => {
    assert.equal(parseRetryAfter('Fri, 06 Nov 2026 08:49:37 GMT', Date.UTC(2026, 10, 6, 8, 49, 37)), null);
  });

  it('returns null for a past date', () => {
    assert.equal(parseRetryAfter('Fri, 06 Nov 2026 08:47:00 GMT', NOW), null);
  });

  it('ignores surrounding whitespace', () => {
    assert.equal(parseRetryAfter('  Fri, 06 Nov 2026 08:49:37 GMT  ', NOW), 90);
  });

  it('accepts 29 Feb in a leap year and a leap second', () => {
    const now = Date.UTC(2028, 1, 29, 23, 59, 0);
    assert.equal(parseRetryAfter('Tue, 29 Feb 2028 23:59:30 GMT', now), 30);
    assert.equal(parseRetryAfter('Tue, 29 Feb 2028 23:59:60 GMT', now), 60);
  });
});

describe('parseRetryAfter: obsolete HTTP-date formats', () => {
  it('reads rfc850-date like the IMF-fixdate for the same time', () => {
    assert.equal(parseRetryAfter('Friday, 06-Nov-26 08:49:37 GMT', NOW), 90);
  });

  it('reads asctime-date with a space-padded single-digit day', () => {
    assert.equal(parseRetryAfter('Fri Nov  6 08:49:37 2026', NOW), 90);
  });

  it('reads asctime-date with a two-digit day', () => {
    const now = Date.UTC(2026, 10, 16, 8, 48, 7);
    assert.equal(parseRetryAfter('Mon Nov 16 08:49:37 2026', now), 90);
  });
});

describe('parseRetryAfter: rfc850 two-digit years', () => {
  it('reads 94 as 1994 when now is in 2026', () => {
    assert.equal(parseRetryAfter('Sunday, 06-Nov-94 08:49:37 GMT', NOW), null);
    // The same value parses when now is just before it in 1994.
    assert.equal(parseRetryAfter('Sunday, 06-Nov-94 08:49:37 GMT', Date.UTC(1994, 10, 6, 8, 48, 7)), 90);
  });

  it('reads 30 as 2030 when now is in 2026', () => {
    const expected = (Date.UTC(2030, 10, 6, 8, 49, 37) - NOW) / 1000;
    assert.equal(parseRetryAfter('Wednesday, 06-Nov-30 08:49:37 GMT', NOW), expected);
  });

  it('keeps a year exactly 50 years ahead and moves 51 years ahead into the past', () => {
    const expected = (Date.UTC(2076, 10, 6, 8, 49, 37) - NOW) / 1000;
    assert.equal(parseRetryAfter('Friday, 06-Nov-76 08:49:37 GMT', NOW), expected);
    assert.equal(parseRetryAfter('Saturday, 06-Nov-77 08:49:37 GMT', NOW), null);
  });
});

describe('parseRetryAfter: invalid dates', () => {
  for (const value of [
    'Fri, 06 Nov 2026 08:49:37 gmt',
    'fri, 06 Nov 2026 08:49:37 GMT',
    'Fri, 06 nov 2026 08:49:37 GMT',
    'Fri, 06 Foo 2026 08:49:37 GMT',
    'Fri, 30 Feb 2026 08:49:37 GMT',
    'Sun, 29 Feb 2026 08:49:37 GMT',
    'Fri, 32 Jan 2026 08:49:37 GMT',
    'Fri, 00 Nov 2026 08:49:37 GMT',
    'Fri, 06 Nov 2026 24:00:00 GMT',
    'Fri, 06 Nov 2026 08:60:00 GMT',
    'Fri, 06 Nov 2026 08:49:61 GMT',
    'Fri, 06 Nov 2026 08:49:37 UTC',
    'Fri, 06 Nov 2026 08:49:37 +0000',
    'Fri, 6 Nov 2026 08:49:37 GMT',
    'Fri, 06 Nov 26 08:49:37 GMT',
    'Fri,  06 Nov 2026 08:49:37 GMT',
    'Fri, 06-Nov-26 08:49:37 GMT',
    'Friday, 06-Nov-2026 08:49:37 GMT',
    'Friday, 31-Nov-26 08:49:37 GMT',
    'Fri Nov 6 08:49:37 2026',
    'Fri Nov  6 08:49:37 2026 GMT',
    '2026-11-06T08:49:37Z',
    '2026-11-06 08:49:37',
    'Fri Nov 06 2026 08:49:37 GMT+0000',
    'tomorrow',
  ]) {
    it(`rejects ${JSON.stringify(value)}`, () => {
      assert.equal(parseRetryAfter(value, NOW), null);
    });
  }
});
