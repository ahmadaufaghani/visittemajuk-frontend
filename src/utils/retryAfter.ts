// Parses a Retry-After header value (RFC 9110 §10.2.3) into the number of
// whole seconds to wait from `nowMs`, or null when there is nothing to wait for
// (missing, malformed, zero, or a date that has already passed).
//
// HTTP-date accepts all three formats required by RFC 9110 §5.6.7, all in UTC:
//   IMF-fixdate   Sun, 06 Nov 1994 08:49:37 GMT
//   rfc850-date   Sunday, 06-Nov-94 08:49:37 GMT
//   asctime-date  Sun Nov  6 08:49:37 1994
// Date.parse is avoided on purpose: it accepts non-RFC formats and reads
// asctime-date as local time.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH = `(${MONTHS.join('|')})`;
const TIME = '(\\d{2}):(\\d{2}):(\\d{2})';

const IMF_FIXDATE = new RegExp(`^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun), (\\d{2}) ${MONTH} (\\d{4}) ${TIME} GMT$`);
const RFC850_DATE = new RegExp(
  `^(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), (\\d{2})-${MONTH}-(\\d{2}) ${TIME} GMT$`,
);
const ASCTIME_DATE = new RegExp(`^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) ${MONTH} (\\d{2}| \\d) ${TIME} (\\d{4})$`);

interface DateParts {
  year: number;
  month: string;
  day: string;
  hour: string;
  minute: string;
  second: string;
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, monthIndex: number): number {
  if (monthIndex === 1) {
    return isLeapYear(year) ? 29 : 28;
  }
  return [3, 5, 8, 10].includes(monthIndex) ? 30 : 31;
}

function toEpochMs({ year, month, day, hour, minute, second }: DateParts): number | null {
  const monthIndex = MONTHS.indexOf(month);
  const d = Number(day);
  const h = Number(hour);
  const m = Number(minute);
  const s = Number(second);

  if (d < 1 || d > daysInMonth(year, monthIndex) || h > 23 || m > 59 || s > 60) {
    return null;
  }

  // setUTCFullYear keeps years below 100 literal, unlike Date.UTC.
  const date = new Date(0);
  date.setUTCFullYear(year, monthIndex, d);
  date.setUTCHours(h, m, s, 0);
  return date.getTime();
}

function expandTwoDigitYear(twoDigits: number, nowMs: number): number {
  const nowYear = new Date(nowMs).getUTCFullYear();
  const year = nowYear - (nowYear % 100) + twoDigits;
  return year - nowYear > 50 ? year - 100 : year;
}

function parseHttpDate(value: string, nowMs: number): number | null {
  let match = IMF_FIXDATE.exec(value);
  if (match) {
    const [, day, month, year, hour, minute, second] = match;
    return toEpochMs({ year: Number(year), month, day, hour, minute, second });
  }

  match = RFC850_DATE.exec(value);
  if (match) {
    const [, day, month, year, hour, minute, second] = match;
    return toEpochMs({ year: expandTwoDigitYear(Number(year), nowMs), month, day, hour, minute, second });
  }

  match = ASCTIME_DATE.exec(value);
  if (match) {
    const [, month, day, hour, minute, second, year] = match;
    return toEpochMs({ year: Number(year), month, day: day.trim(), hour, minute, second });
  }

  return null;
}

export function parseRetryAfter(value: string | null | undefined, nowMs: number): number | null {
  const trimmed = value?.trim();
  if (!trimmed) {
    return null;
  }

  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return seconds > 0 && Number.isSafeInteger(seconds) ? seconds : null;
  }

  const dateMs = parseHttpDate(trimmed, nowMs);
  if (dateMs === null) {
    return null;
  }

  const seconds = Math.ceil((dateMs - nowMs) / 1000);
  return seconds > 0 ? seconds : null;
}
