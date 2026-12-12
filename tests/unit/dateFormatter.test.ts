import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import dateFormatter from '../../src/utils/dateFormatter.ts';

const UNAVAILABLE = 'Tanggal tidak tersedia';

describe('dateFormatter: missing or invalid values', () => {
  for (const value of [null, undefined, '', '   ', 'not-a-date', 'abc 2026', 'July 31, 2026', '2026-13-45 99:99:99', '2026-02-30', '2026-02-29 10:00:00', '2026-04-31T10:00:00Z']) {
    it(`returns the fallback text for ${JSON.stringify(value)}`, () => {
      assert.equal(dateFormatter(value), UNAVAILABLE);
    });
  }
});

describe('dateFormatter: dates are shown in Asia/Jakarta', () => {
  for (const [value, expected] of [
    ['2026-07-31T20:00:00.000000Z', '1 Agustus 2026'],
    ['2026-07-31T16:59:59.999999Z', '31 Juli 2026'],
    ['2026-07-31T17:00:00Z', '1 Agustus 2026'],
    ['2026-07-31T20:00:00.5Z', '1 Agustus 2026'],
    ['2026-07-31T20:00:00+07:00', '31 Juli 2026'],
  ] as const) {
    it(`formats ${value} as ${expected}`, () => {
      assert.equal(dateFormatter(value), expected);
    });
  }
});

describe('dateFormatter: datetimes without an offset are read as UTC', () => {
  for (const [value, expected] of [
    ['2026-07-31 12:00:00', '31 Juli 2026'],
    ['2026-07-31 20:00:00', '1 Agustus 2026'],
    ['2026-07-31', '31 Juli 2026'],
  ] as const) {
    it(`formats ${value} as ${expected}`, () => {
      assert.equal(dateFormatter(value), expected);
    });
  }
});

describe('dateFormatter: the device time zone does not change the result', () => {
  const originalTz = process.env.TZ;
  before(() => {
    process.env.TZ = 'Asia/Tokyo';
  });
  after(() => {
    if (originalTz === undefined) delete process.env.TZ;
    else process.env.TZ = originalTz;
  });

  for (const [value, expected] of [
    ['2026-07-31 12:00:00', '31 Juli 2026'],
    ['2026-07-31 20:00:00', '1 Agustus 2026'],
    ['2026-07-31 16:59:59.999999', '31 Juli 2026'],
    ['2026-07-31', '31 Juli 2026'],
  ] as const) {
    it(`formats ${value} as ${expected} under Asia/Tokyo`, () => {
      assert.equal(dateFormatter(value), expected);
    });
  }
});
