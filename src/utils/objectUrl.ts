// DOM-free helpers behind useObjectUrl and the gallery previews.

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

/**
 * Splits `items` into the element at `index` and the remaining elements,
 * without mutating the input. An out-of-range index removes nothing.
 */
export function splitAt<T>(items: readonly T[], index: number): { removed: T | undefined; rest: T[] } {
  if (index < 0 || index >= items.length) {
    return { removed: undefined, rest: [...items] };
  }
  return {
    removed: items[index],
    rest: items.filter((_, i) => i !== index),
  };
}
