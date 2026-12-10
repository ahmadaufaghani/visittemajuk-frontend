// Requires an explicit "http://" or "https://" prefix not followed by another
// slash, so forms the WHATWG parser would still resolve ("http:example.com",
// "https:///example.com") are rejected.
const EXPLICIT_HTTP_PREFIX = /^https?:\/\/(?!\/)/i;

/**
 * Returns the normalized URL when `url` is an absolute http(s) URL with a
 * hostname, or `null` otherwise. Use it before putting untrusted URLs in `href`.
 */
export const toSafeHttpUrl = (url: string): string | null => {
  const trimmed = url.trim();
  if (!EXPLICIT_HTTP_PREFIX.test(trimmed)) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }
  if (!parsed.hostname) {
    return null;
  }

  return parsed.href;
};
