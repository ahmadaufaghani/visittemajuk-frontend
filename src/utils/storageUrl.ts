import { storageBaseUrl } from '../lib/apiUrls';
import { resolveStorageUrl } from './resolveStorageUrl';

/**
 * Resolves an image value from the API to a URL the browser can load.
 * See `resolveStorageUrl` for the rules.
 *
 * A `File` resolves to the fallback image. Callers that preview a `File`
 * create the object URL themselves and revoke it when the preview goes away.
 */
export function storageUrl(path: string | File | null | undefined): string {
  return resolveStorageUrl(path, storageBaseUrl);
}
