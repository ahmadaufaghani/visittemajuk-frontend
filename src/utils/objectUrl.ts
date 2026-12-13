// DOM-free helper behind useObjectUrl.

export interface ObjectUrlEntry<T> {
  source: T;
  url: string;
}

/**
 * The object URL to render for `source`, or null when the stored entry was
 * created for a different source. A stale entry's URL is about to be revoked,
 * so it must never reach the DOM.
 */
export function objectUrlForSource<T>(entry: ObjectUrlEntry<T> | null, source: T | null): string | null {
  if (source === null || entry === null || entry.source !== source) {
    return null;
  }
  return entry.url;
}
