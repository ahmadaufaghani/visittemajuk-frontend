import type { PhotoSpot } from '../types/photoSpot';

export type PhotoSpotLoadState =
  | { status: 'loading' }
  | { status: 'loaded'; photoSpot: PhotoSpot }
  | { status: 'not-found' }
  | { status: 'failed' };

// Matched by name rather than `instanceof ApiError` so this module stays free of
// `lib/api`, which reads `import.meta.env` at load time.
function isApiNotFound(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.name === 'ApiError' &&
    (error as Error & { status?: unknown }).status === 404
  );
}

/** A 404 means the spot does not exist; every other error is a failed load worth retrying. */
export function photoSpotLoadFromError(error: unknown): PhotoSpotLoadState {
  return isApiNotFound(error) ? { status: 'not-found' } : { status: 'failed' };
}

function arrayOrEmpty<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

/**
 * Anything other than a plain object (an array from the index endpoint, null, a string) is a
 * failed load, and the list fields the pages iterate over are normalized to arrays.
 */
export function photoSpotLoadFromData(data: unknown): PhotoSpotLoadState {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return { status: 'failed' };
  }

  const photoSpot = data as PhotoSpot;

  return {
    status: 'loaded',
    photoSpot: {
      ...photoSpot,
      photo_spot_galleries: arrayOrEmpty(photoSpot.photo_spot_galleries),
      tips: arrayOrEmpty(photoSpot.tips),
      nearestAttraction: arrayOrEmpty(photoSpot.nearestAttraction),
    },
  };
}
