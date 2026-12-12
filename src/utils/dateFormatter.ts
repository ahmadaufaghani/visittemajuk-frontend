const UNAVAILABLE = 'Tanggal tidak tersedia';

const formatTanggal = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
});

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
// Date, time with optional seconds and fraction, optional offset.
const DATE_TIME = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::(\d{2})(?:\.(\d+))?)?(Z|[+-]\d{2}:?\d{2})?$/i;

// Rewrites a datetime into the ECMAScript Date Time String Format, which
// every engine must parse the same way: `T` separator, exactly three fraction
// digits, and an explicit offset. The backend stores UTC, so a datetime
// without an offset is read as UTC. A date without a time is already parsed
// as UTC by spec. Any other string returns null: engines parse free-form text
// differently, often in the device time zone.
function normalize(value: string): string | null {
    if (DATE_ONLY.test(value)) {
        return value;
    }

    const match = DATE_TIME.exec(value);
    if (!match) {
        return null;
    }

    const [, day, hourMinute, seconds = '00', fraction = '', offset = 'Z'] = match;
    const millis = fraction.slice(0, 3).padEnd(3, '0');
    const zone = offset.toUpperCase() === 'Z'
        ? 'Z'
        : `${offset.slice(0, 3)}:${offset.slice(-2)}`;

    return `${day}T${hourMinute}:${seconds}.${millis}${zone}`;
}

export default function dateFormatter(date: string | null | undefined): string {
    const normalized = normalize(date?.trim() ?? '');
    if (normalized === null) {
        return UNAVAILABLE;
    }

    const dateConversion = new Date(normalized);
    if (Number.isNaN(dateConversion.getTime())) {
        return UNAVAILABLE;
    }

    return formatTanggal.format(dateConversion);
}
