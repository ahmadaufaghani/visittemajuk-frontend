export const FALLBACK_IMAGE = '/images/batu-nenek-aluwi.jpg';

// URLs the browser can load directly: absolute http(s), protocol-relative,
// blob: and data:. Schemes are case-insensitive.
const DIRECT_URL = /^(?:https?:\/\/|\/\/|blob:|data:)/i;

// Frontend assets served from the app origin, including FALLBACK_IMAGE and
// Vite build output.
const LOCAL_ASSET = /^\/(?:images|assets)\//;

/**
 * Resolves an image value to a URL the browser can load, given the API origin
 * (`''` when storage is served from the app origin). Pure, so Node tests can
 * import it.
 *
 * - Empty or blank strings, a bare storage prefix, and non-string values
 *   (`null`, `undefined`, `File`) resolve to `FALLBACK_IMAGE`. A `File` never
 *   gets an object URL here.
 * - http(s), protocol-relative, `blob:` and `data:` URLs and frontend assets
 *   under `/images/` or `/assets/` are returned as they are.
 * - Any other path gets exactly one `<origin>/storage/` prefix, after an
 *   existing `/storage/` or `storage/` prefix is removed.
 *
 * Resolving a result again returns the same value.
 */
export function resolveStorageUrl(
  path: string | File | null | undefined,
  origin: string,
): string {
  if (typeof path !== 'string') {
    return FALLBACK_IMAGE;
  }

  const value = path.trim();
  if (value === '') {
    return FALLBACK_IMAGE;
  }

  if (DIRECT_URL.test(value) || LOCAL_ASSET.test(value)) {
    return value;
  }

  const normalized = value.replace(/^\/+/, '').replace(/^storage(?:\/+|$)/, '');
  if (normalized === '') {
    return FALLBACK_IMAGE;
  }

  return `${origin}/storage/${normalized}`;
}
