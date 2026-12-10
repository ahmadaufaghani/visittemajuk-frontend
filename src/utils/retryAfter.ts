// Retry-After parsing (RFC 9110 §10.2.3).
//
// HTTP-date accepts all three formats required by RFC 9110 §5.6.7, all in UTC:
//   IMF-fixdate   Sun, 06 Nov 1994 08:49:37 GMT
//   rfc850-date   Sunday, 06-Nov-94 08:49:37 GMT
//   asctime-date  Sun Nov  6 08:49:37 1994
// Date.parse is avoided on purpose: it accepts non-RFC formats and reads
// asctime-date as local time.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_PATTERN = `(${MONTHS.join('|')})`;
const TIME = '(\\d{2}):(\\d{2}):(\\d{2})';

const IMF_FIXDATE = new RegExp(`^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun), (\\d{2}) ${MONTH_PATTERN} (\\d{4}) ${TIME} GMT$`);
const RFC850_DATE = new RegExp(
  `^(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), (\\d{2})-${MONTH_PATTERN}-(\\d{2}) ${TIME} GMT$`,
);
const ASCTIME_DATE = new RegExp(`^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) ${MONTH_PATTERN} (\\d{2}| \\d) ${TIME} (\\d{4})$`);

interface DateParts {
  year: number;
  monthIndex: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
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

function toEpochMs({ year, monthIndex, day, hour, minute, second }: DateParts): number | null {
  if (day < 1 || day > daysInMonth(year, monthIndex) || hour > 23 || minute > 59 || second > 60) {
    return null;
  }

  // setUTCFullYear keeps years below 100 literal, unlike Date.UTC.
  const date = new Date(0);
  date.setUTCFullYear(year, monthIndex, day);
  date.setUTCHours(hour, minute, second, 0);
  return date.getTime();
}

function toParts(year: number, month: string, day: string, hour: string, minute: string, second: string): DateParts {
  return {
    year,
    monthIndex: MONTHS.indexOf(month),
    day: Number(day),
    hour: Number(hour),
    minute: Number(minute),
    second: Number(second),
  };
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
    return toEpochMs(toParts(Number(year), month, day, hour, minute, second));
  }

  match = RFC850_DATE.exec(value);
  if (match) {
    const [, day, month, year, hour, minute, second] = match;
    return toEpochMs(toParts(expandTwoDigitYear(Number(year), nowMs), month, day, hour, minute, second));
  }

  match = ASCTIME_DATE.exec(value);
  if (match) {
    const [, month, day, hour, minute, second, year] = match;
    return toEpochMs(toParts(Number(year), month, day, hour, minute, second));
  }

  return null;
}

/**
 * Returns the whole seconds to wait from `nowMs` for a Retry-After value
 * (delay-seconds or HTTP-date), or null when there is nothing to wait for:
 * missing, malformed, zero, or a date that has already passed.
 */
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
