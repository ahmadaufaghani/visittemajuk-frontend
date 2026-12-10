import { resolveStorageUrl } from './resolveStorageUrl';

function apiOrigin(): string {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim();

  if (configured) {
    return configured.replace(/\/api\/?$/, '');
  }

  if (import.meta.env.DEV) {
    return `${window.location.protocol}//${window.location.hostname}:8000`;
  }

  return '';
}

/**
 * Resolves an image value from the API to a URL the browser can load.
 * See `resolveStorageUrl` for the rules.
 *
 * A `File` resolves to the fallback image. Callers that preview a `File`
 * create the object URL themselves and revoke it when the preview goes away.
 */
export function storageUrl(path: string | File | null | undefined): string {
  return resolveStorageUrl(path, apiOrigin());
}
