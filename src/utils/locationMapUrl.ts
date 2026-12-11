import { toSafeHttpUrl } from './safeHttpUrl.ts';

// Location map contract shared with the backend: Destinasi stores a link opened in a
// new tab, Spot Foto, Kuliner and Akomodasi store the `src` of a Google Maps embed.
// The embed checks mirror app/Rules/GoogleMapsEmbedUrl.php so the form and the API
// accept the same values.

export const LOCATION_MAP_MAX_LENGTH = 512;

export const GOOGLE_MAPS_EMBED_EXAMPLE =
  'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3989...';

const LENGTH_ERROR = `Tautan peta tidak boleh lebih dari ${LOCATION_MAP_MAX_LENGTH} karakter.`;
const LINK_ERROR = 'Tautan peta harus berupa URL lengkap yang diawali http:// atau https://.';
const EMBED_ERROR =
  'Tautan peta harus berupa URL src dari kode sematan Google Maps, bukan tautan berbagi atau kode iframe.';

// URL parsers drop or rewrite ASCII whitespace, control characters, backslashes and
// fragments silently, so they are rejected on the raw string.
const hasForbiddenCharacter = (value: string): boolean => {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x20 || code === 0x7f || value[i] === '\\' || value[i] === '#') {
      return true;
    }
  }
  return false;
};

const EMBED_PREFIX = /^https:\/\/www\.google\.com\/maps\/embed\?/i;
const STRAY_PERCENT = /%(?![0-9A-Fa-f]{2})/;

// Counts code points, like the backend's `max` rule.
const exceedsMaxLength = (value: string) => [...value].length > LOCATION_MAP_MAX_LENGTH;

const hasSinglePbParameter = (query: string): boolean => {
  const pairs = query.split('&');
  if (pairs.length !== 1 || !pairs[0].startsWith('pb=')) {
    return false;
  }

  const encoded = pairs[0].slice('pb='.length);
  if (STRAY_PERCENT.test(encoded)) {
    return false;
  }

  try {
    return decodeURIComponent(encoded.replace(/\+/g, ' ')).trim() !== '';
  } catch {
    return false;
  }
};

/**
 * Returns the normalized embed URL when `value` is the `src` of a Google Maps embed
 * (https://www.google.com/maps/embed with exactly one non-blank `pb` parameter), or
 * `null` otherwise. Use it before putting a stored map in an iframe `src`.
 */
export const toGoogleMapsEmbedUrl = (value: string | null | undefined): string | null => {
  const trimmed = (value ?? '').trim();
  if (
    trimmed === '' ||
    exceedsMaxLength(trimmed) ||
    hasForbiddenCharacter(trimmed) ||
    !EMBED_PREFIX.test(trimmed)
  ) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (
    parsed.protocol !== 'https:' ||
    parsed.username !== '' ||
    parsed.password !== '' ||
    parsed.port !== '' ||
    parsed.hostname !== 'www.google.com' ||
    parsed.pathname !== '/maps/embed' ||
    parsed.hash !== ''
  ) {
    return null;
  }

  const query = trimmed.slice(trimmed.indexOf('?') + 1);
  return hasSinglePbParameter(query) ? parsed.href : null;
};

/**
 * Returns the normalized link when `value` is an absolute http(s) URL within the
 * length limit, or `null` otherwise. Use it before putting a stored map in `href`.
 */
export const toLocationMapLink = (value: string | null | undefined): string | null => {
  const trimmed = (value ?? '').trim();
  if (trimmed === '' || exceedsMaxLength(trimmed)) {
    return null;
  }

  return toSafeHttpUrl(trimmed);
};

/** Form error for a Destinasi map link, or `null` when the value may be saved. */
export const locationMapLinkError = (value: string): string | null => {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  if (exceedsMaxLength(trimmed)) return LENGTH_ERROR;
  return toSafeHttpUrl(trimmed) ? null : LINK_ERROR;
};

/** Form error for a Google Maps embed `src`, or `null` when the value may be saved. */
export const locationMapEmbedError = (value: string): string | null => {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  if (exceedsMaxLength(trimmed)) return LENGTH_ERROR;
  return toGoogleMapsEmbedUrl(trimmed) ? null : EMBED_ERROR;
};
