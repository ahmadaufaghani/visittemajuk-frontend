const PHONE_SEPARATOR_PATTERN = /[\s\-().]/g;
const VALID_TEL_PATTERN = /^\+?\d+$/;
const VALID_EMAIL_PATTERN = /^[^\s@:?#<>]+@[^\s@:?#<>.]+(?:\.[^\s@:?#<>.]+)+$/;

/**
 * Strips common phone formatting characters (spaces, hyphens, dots, and
 * parentheses) and returns a `tel:` href when the remaining value matches
 * `/^\+?\d+$/`, or `null` otherwise.
 */
export function toTelHref(phone: string): string | null {
  const normalized = phone.replace(PHONE_SEPARATOR_PATTERN, '');
  if (!VALID_TEL_PATTERN.test(normalized)) {
    return null;
  }
  return `tel:${normalized}`;
}

/**
 * Returns a `mailto:` href when the trimmed value is a valid email address
 * without whitespace or URI delimiters, or `null` otherwise.
 */
export function toMailtoHref(email: string): string | null {
  const trimmed = email.trim();
  if (!VALID_EMAIL_PATTERN.test(trimmed)) {
    return null;
  }
  return `mailto:${trimmed}`;
}
