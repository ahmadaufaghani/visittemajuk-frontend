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

// Port of Laravel's Str::isUrl() with the http and https protocols, the check behind
// the backend's `url:http,https` rule on `locationMap`. The browser's URL parser
// silently encodes characters such as spaces, `|` or `{` that this pattern rejects,
// so a Destinasi link must pass both checks. PCRE possessive quantifiers became
// plain ones; they cannot change the result here because the next token never
// matches a character the quantified class accepts.
const IPV6 = '(?:(?:(?:(?:(?:(?:(?:[0-9a-f]{1,4})):){6})(?:(?:(?:(?:(?:[0-9a-f]{1,4})):(?:(?:[0-9a-f]{1,4})))|(?:(?:(?:(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9]))\\.){3}(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9])))))))|(?:(?:::(?:(?:(?:[0-9a-f]{1,4})):){5})(?:(?:(?:(?:(?:[0-9a-f]{1,4})):(?:(?:[0-9a-f]{1,4})))|(?:(?:(?:(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9]))\\.){3}(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9])))))))|(?:(?:(?:(?:(?:[0-9a-f]{1,4})))?::(?:(?:(?:[0-9a-f]{1,4})):){4})(?:(?:(?:(?:(?:[0-9a-f]{1,4})):(?:(?:[0-9a-f]{1,4})))|(?:(?:(?:(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9]))\\.){3}(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9])))))))|(?:(?:(?:(?:(?:(?:[0-9a-f]{1,4})):){0,1}(?:(?:[0-9a-f]{1,4})))?::(?:(?:(?:[0-9a-f]{1,4})):){3})(?:(?:(?:(?:(?:[0-9a-f]{1,4})):(?:(?:[0-9a-f]{1,4})))|(?:(?:(?:(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9]))\\.){3}(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9])))))))|(?:(?:(?:(?:(?:(?:[0-9a-f]{1,4})):){0,2}(?:(?:[0-9a-f]{1,4})))?::(?:(?:(?:[0-9a-f]{1,4})):){2})(?:(?:(?:(?:(?:[0-9a-f]{1,4})):(?:(?:[0-9a-f]{1,4})))|(?:(?:(?:(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9]))\\.){3}(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9])))))))|(?:(?:(?:(?:(?:(?:[0-9a-f]{1,4})):){0,3}(?:(?:[0-9a-f]{1,4})))?::(?:(?:[0-9a-f]{1,4})):)(?:(?:(?:(?:(?:[0-9a-f]{1,4})):(?:(?:[0-9a-f]{1,4})))|(?:(?:(?:(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9]))\\.){3}(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9])))))))|(?:(?:(?:(?:(?:(?:[0-9a-f]{1,4})):){0,4}(?:(?:[0-9a-f]{1,4})))?::)(?:(?:(?:(?:(?:[0-9a-f]{1,4})):(?:(?:[0-9a-f]{1,4})))|(?:(?:(?:(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9]))\\.){3}(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9])))))))|(?:(?:(?:(?:(?:(?:[0-9a-f]{1,4})):){0,5}(?:(?:[0-9a-f]{1,4})))?::)(?:(?:[0-9a-f]{1,4})))|(?:(?:(?:(?:(?:(?:[0-9a-f]{1,4})):){0,6}(?:(?:[0-9a-f]{1,4})))?::))))';
const URL_CHAR = "[\\p{L}\\p{N}\\-._~!$&'()*+,;=:@]|%[0-9A-Fa-f]{2}";
const LARAVEL_HTTP_URL = new RegExp(
  '^(?:https?)://' +
    "(?:(?:(?:[_.\\p{L}\\p{N}-]|%[0-9A-Fa-f]{2})+:)?(?:(?:[_.\\p{L}\\p{N}-]|%[0-9A-Fa-f]{2})+)@)?" +
    '(?:' +
    '(?:(?:(?:[\\p{L}\\p{N}\\p{S}\\p{M}\\-_]+\\.)+(?:(?:xn--[a-z0-9-]+)|(?:[\\p{L}\\p{N}\\p{M}]+)))|[a-z0-9\\-_]+)\\.?' +
    '|\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}' +
    `|\\[${IPV6}\\]` +
    ')' +
    '(?::[0-9]+)?' +
    `(?:/(?:${URL_CHAR})*)*` +
    `(?:\\?(?:${URL_CHAR}|[\\[\\]/?])*)?` +
    `(?:#(?:${URL_CHAR}|[/?])*)?$`,
  'iu',
);

/**
 * Returns the normalized link when `value` is an absolute http(s) URL within the
 * length limit, or `null` otherwise. Use it before putting a stored map in `href`.
 */
export const toLocationMapLink = (value: string | null | undefined): string | null => {
  const trimmed = (value ?? '').trim();
  if (trimmed === '' || exceedsMaxLength(trimmed) || !LARAVEL_HTTP_URL.test(trimmed)) {
    return null;
  }

  return toSafeHttpUrl(trimmed);
};

/** Form error for a Destinasi map link, or `null` when the value may be saved. */
export const locationMapLinkError = (value: string): string | null => {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  if (exceedsMaxLength(trimmed)) return LENGTH_ERROR;
  return toLocationMapLink(trimmed) ? null : LINK_ERROR;
};

/** Form error for a Google Maps embed `src`, or `null` when the value may be saved. */
export const locationMapEmbedError = (value: string): string | null => {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  if (exceedsMaxLength(trimmed)) return LENGTH_ERROR;
  return toGoogleMapsEmbedUrl(trimmed) ? null : EMBED_ERROR;
};

/**
 * Field message for the map from a 422 body's `errors`, read from the request's own
 * key (`locationMap` for Destinasi, `location_map` elsewhere), or `null` when the
 * API reported nothing usable on that key.
 */
export const locationMapApiError = (
  errors: Record<string, string[]> | undefined,
  key: 'locationMap' | 'location_map',
): string | null => {
  const messages = errors?.[key];
  if (!Array.isArray(messages)) return null;

  const text = messages
    .filter((message): message is string => typeof message === 'string')
    .map((message) => message.trim())
    .filter((message) => message !== '')
    .join(' ');
  return text === '' ? null : text;
};
