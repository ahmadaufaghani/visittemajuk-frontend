import { useLayoutEffect, useState } from 'react';
import { objectUrlForSource, type ObjectUrlEntry } from '../utils/objectUrl';

/**
 * A blob URL for `file` that stays the same across renders until `file`
 * changes. Returns null when `file` is null.
 *
 * The URL is created in an effect and revoked by that effect's cleanup, so it
 * is revoked when the file is replaced or cleared and when the component
 * unmounts. Under StrictMode the mount, cleanup, mount cycle creates a fresh
 * URL instead of reusing a revoked one. The render right after `file` changes
 * returns null (never the old, soon-revoked URL); the effect replaces it with
 * the new URL before the browser paints.
 */
export function useObjectUrl(file: File | null): string | null {
  const [entry, setEntry] = useState<ObjectUrlEntry<File> | null>(null);

  // A layout effect swaps the URL in before paint, so the fallback never flashes.
  useLayoutEffect(() => {
    if (!file) {
      setEntry(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setEntry({ source: file, url });
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  return objectUrlForSource(entry, file);
}
